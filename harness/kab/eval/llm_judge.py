"""LLM judge evaluator."""
from __future__ import annotations

import json
import os
import re
from typing import Any

import httpx
import structlog
from tenacity import (
    retry,
    retry_if_exception_type,
    stop_after_attempt,
    wait_exponential,
)

__all__ = ["evaluate_llm_judge"]

log = structlog.get_logger(__name__)

_SYSTEM_PROMPT = """당신은 웹 에이전트 벤치마크 평가자입니다.
주어진 테스트 의도(intent), 에이전트 응답, 평가 기준을 바탕으로 에이전트가 테스트를 성공적으로 수행했는지 판단하세요.

다음 JSON 형식으로만 응답하세요:
{
  "passed": true 또는 false,
  "score": 0~5 사이 정수,
  "reasoning": "판단 이유"
}

score >= 3 이면 passed=true 로 판단하세요."""

_USER_TEMPLATE = """테스트 의도: {intent}

평가 기준: {criteria}

에이전트 최종 응답: {agent_answer}

궤적 요약: {trajectory_summary}

위 정보를 바탕으로 에이전트가 테스트를 성공적으로 수행했는지 평가하세요."""


def _build_judge_prompt(
    intent: str,
    agent_answer: str,
    criteria: str,
    trajectory_summary: str,
) -> str:
    return _USER_TEMPLATE.format(
        intent=intent,
        criteria=criteria,
        agent_answer=agent_answer or "(응답 없음)",
        trajectory_summary=trajectory_summary or "(궤적 없음)",
    )


def _normalize_score(score: Any, passed: bool | None = None) -> int:
    try:
        value = int(float(score))
    except (TypeError, ValueError):
        value = 5 if passed else 0
    return max(0, min(value, 5))


def _extract_reasoning(cleaned: str) -> str:
    match = re.search(
        r'(?:reasoning|reason|analysis)(?:["\s:]*)[:=]?\s*(.+)',
        cleaned,
        re.IGNORECASE | re.DOTALL,
    )
    if not match:
        return cleaned[:500]
    return match.group(1).strip().strip('"').strip("'")


def _coerce_judge_payload(payload: dict[str, Any]) -> dict[str, Any]:
    passed_raw = payload.get("passed")
    score_raw = payload.get("score")
    reasoning = str(payload.get("reasoning") or payload.get("reason") or payload.get("analysis") or "").strip()

    passed: bool | None = None
    if isinstance(passed_raw, bool):
        passed = passed_raw
    elif isinstance(passed_raw, str):
        lowered = passed_raw.strip().lower()
        if lowered in {"true", "yes", "pass", "passed", "success", "successful"}:
            passed = True
        elif lowered in {"false", "no", "fail", "failed", "unsuccessful"}:
            passed = False

    score = _normalize_score(score_raw, passed)
    if passed is None:
        passed = score >= 3

    return {
        "passed": passed,
        "score": score,
        "reasoning": reasoning or "(parsed response)",
    }


def _parse_judge_response(text: str) -> dict[str, Any]:
    """Parse judge output robustly, even when the model misses strict JSON."""
    cleaned = re.sub(r"```(?:json)?\s*", "", text).replace("```", "").strip()

    for candidate in (cleaned,):
        try:
            parsed = json.loads(candidate)
            if isinstance(parsed, dict):
                return _coerce_judge_payload(parsed)
        except json.JSONDecodeError:
            pass

    brace_match = re.search(r"\{.*\}", cleaned, re.DOTALL)
    if brace_match:
        candidate = brace_match.group()
        try:
            parsed = json.loads(candidate)
            if isinstance(parsed, dict):
                return _coerce_judge_payload(parsed)
        except json.JSONDecodeError:
            fixed = re.sub(
                r'"reasoning"\s*:\s*"(.*?)"(\s*[,}])',
                lambda m: '"reasoning": ' + json.dumps(m.group(1), ensure_ascii=False) + m.group(2),
                candidate,
                flags=re.DOTALL,
            )
            try:
                parsed = json.loads(fixed)
                if isinstance(parsed, dict):
                    return _coerce_judge_payload(parsed)
            except json.JSONDecodeError:
                pass

    lowered = cleaned.lower()
    passed_match = re.search(
        r'(?:^|[\s"{,])passed(?:["\s:]*)[:=]?\s*(true|false|yes|no|pass|fail|passed|failed|successful|unsuccessful)',
        lowered,
        re.IGNORECASE,
    )
    score_match = re.search(
        r'(?:^|[\s"{,])score(?:["\s:]*)[:=]?\s*([0-9]+(?:\.[0-9]+)?)(?:\s*/\s*5)?',
        lowered,
        re.IGNORECASE,
    )

    if passed_match or score_match:
        passed_raw = passed_match.group(1).lower() if passed_match else None
        passed = None
        if passed_raw in {"true", "yes", "pass", "passed", "successful"}:
            passed = True
        elif passed_raw in {"false", "no", "fail", "failed", "unsuccessful"}:
            passed = False
        score = _normalize_score(score_match.group(1) if score_match else None, passed)
        if passed is None:
            passed = score >= 3
        reasoning = _extract_reasoning(cleaned)
        log.warning("LLM judge partial parse", passed=passed, score=score)
        return {"passed": passed, "score": score, "reasoning": reasoning}

    heuristic_passed = any(token in lowered for token in ["passed", "pass", "success", "successful"])
    heuristic_failed = any(token in lowered for token in ["failed", "fail", "unsuccessful"])
    if heuristic_passed or heuristic_failed:
        passed = heuristic_passed and not heuristic_failed
        score = 3 if passed else 0
        reasoning = _extract_reasoning(cleaned)
        log.warning("LLM judge heuristic parse", passed=passed, score=score)
        return {"passed": passed, "score": score, "reasoning": reasoning}

    log.warning("LLM judge response parse failed", response_preview=text[:200])
    return {"passed": False, "score": 0, "reasoning": "parse failed"}


def _get_vertexai_request_parts(model: str) -> tuple[str, dict[str, str], dict[str, Any]]:
    import google.auth
    import google.auth.transport.requests

    vertex_api_key = os.environ.get("VERTEXAI_API_KEY", "")
    project = os.environ.get("GOOGLE_CLOUD_PROJECT", "")
    location = os.environ.get("GOOGLE_CLOUD_LOCATION", "us-central1")

    headers: dict[str, str] = {
        "Content-Type": "application/json",
    }
    query: dict[str, Any] = {}

    if vertex_api_key:
        query["key"] = vertex_api_key
    else:
        credentials, project_id = google.auth.default(
            scopes=["https://www.googleapis.com/auth/cloud-platform"]
        )
        credentials.refresh(google.auth.transport.requests.Request())
        access_token = credentials.token
        project = project or project_id or ""
        headers["Authorization"] = f"Bearer {access_token}"

    if not project:
        raise ValueError(
            "Vertex AI project id is missing. Set GOOGLE_CLOUD_PROJECT or configure ADC with a project."
        )

    url = (
        f"https://{location}-aiplatform.googleapis.com/v1beta1/projects/{project}"
        f"/locations/{location}/endpoints/openapi/chat/completions"
    )
    return url, headers, query


async def evaluate_llm_judge(
    intent: str,
    agent_answer: str,
    criteria: str,
    trajectory_summary: str = "",
    model: str = "claude-sonnet-4-20250514",
) -> tuple[bool, dict]:
    detail: dict[str, Any] = {
        "model": model,
        "intent": intent,
        "criteria": criteria,
        "agent_answer": agent_answer,
        "passed": False,
    }

    user_prompt = _build_judge_prompt(intent, agent_answer, criteria, trajectory_summary)
    use_vertexai = model.startswith("google/")

    if use_vertexai:
        @retry(
            retry=retry_if_exception_type((httpx.HTTPError, ValueError)),
            stop=stop_after_attempt(3),
            wait=wait_exponential(multiplier=1, min=2, max=10),
            reraise=True,
        )
        async def _call_vertexai() -> str:
            url, headers, query = _get_vertexai_request_parts(model)
            payload = {
                "model": model,
                "max_tokens": 512,
                "messages": [
                    {"role": "system", "content": _SYSTEM_PROMPT},
                    {"role": "user", "content": user_prompt},
                ],
            }
            async with httpx.AsyncClient(timeout=60.0) as client:
                response = await client.post(url, headers=headers, params=query, json=payload)
                response.raise_for_status()
                data = response.json()

            try:
                return data["choices"][0]["message"]["content"] or ""
            except (KeyError, IndexError, TypeError) as exc:
                raise ValueError(f"Unexpected Vertex AI judge response shape: {data}") from exc

        try:
            response_text = await _call_vertexai()
        except Exception as exc:
            log.error("Vertex AI LLM judge API failed", error=str(exc))
            detail["error"] = str(exc)
            return False, detail

    else:
        import anthropic

        @retry(
            retry=retry_if_exception_type((anthropic.APIError, anthropic.APIConnectionError)),
            stop=stop_after_attempt(3),
            wait=wait_exponential(multiplier=1, min=2, max=10),
            reraise=True,
        )
        async def _call_anthropic() -> anthropic.Message:
            client = anthropic.AsyncAnthropic()
            return await client.messages.create(
                model=model,
                max_tokens=512,
                system=_SYSTEM_PROMPT,
                messages=[{"role": "user", "content": user_prompt}],
            )

        try:
            response = await _call_anthropic()
            response_text = response.content[0].text if response.content else ""
        except Exception as exc:
            log.error("LLM judge API failed", error=str(exc))
            detail["error"] = str(exc)
            return False, detail

    parsed = _parse_judge_response(response_text)
    score = int(parsed.get("score", 0))
    passed = bool(parsed.get("passed", score >= 3))

    detail.update(
        {
            "score": score,
            "reasoning": parsed.get("reasoning", ""),
            "raw_response": response_text,
            "passed": passed,
        }
    )

    return passed, detail
