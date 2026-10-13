"""OpenAI-compatible 엔드포인트 범용 에이전트.

httpx를 사용하여 OpenAI API 호환 엔드포인트에 요청한다.
Ollama, vLLM, LM Studio 등 로컬 LLM 서버와 호환된다.
"""
from __future__ import annotations

import base64
import json
import os
import re
from typing import Any

import httpx
import structlog

from kab.agents.action import Action, StopAction, parse_action, SUPPORTED_ACTION_TYPES
from kab.agents.base import BaseAgent
from kab.agents.observation import Observation
from kab.config import AgentConfig

__all__ = ["GenericAgent"]

log = structlog.get_logger(__name__)


def _resolve_api_key(base_url: str, explicit_api_key: str) -> str:
    """Resolve an auth token for OpenAI-compatible endpoints.

    Hugging Face Inference Endpoints/TGI expose an OpenAI-compatible
    `/v1/chat/completions` API, but users often store credentials in
    `HF_TOKEN` rather than `KAB_AGENT_API_KEY`. When the target URL looks
    like a Hugging Face endpoint, fall back to HF token env vars.
    """
    if explicit_api_key:
        return explicit_api_key

    base = (base_url or "").lower()
    if "api.friendli.ai" in base:
        return (
            os.environ.get("FRIENDLI_TOKEN", "")
            or os.environ.get("FRIENDLI_API_KEY", "")
        )

    if (
        "huggingface.cloud" in base
        or "router.huggingface.co" in base
        or "hf.space" in base
    ):
        return (
            os.environ.get("HF_TOKEN", "")
            or os.environ.get("HUGGINGFACEHUB_API_TOKEN", "")
        )

    return ""


def _raise_if_aborted(finish_reason: str | None) -> None:
    """vLLM 이 요청을 중단(서버 종료 등)했으면 예외로 바꾼다.

    중단된 응답은 생각 도중에 잘린 텍스트라, 그대로 두면 JSON 파싱 실패 →
    StopAction(answer=잘린 텍스트) 로 채점·저장된다. 예외로 올리면 act() 가
    'API 오류' 로 바꾸고, 하네스는 저장하지 않아 재개 때 다시 돌린다.
    """
    if finish_reason == "abort":
        raise RuntimeError("서버가 응답을 중단함(finish_reason=abort)")


def _image_data_url(image: bytes) -> str:
    """Encode common benchmark image formats as an OpenAI data URL."""
    if image.startswith(b"\xff\xd8\xff"):
        media_type = "image/jpeg"
    elif image.startswith(b"RIFF") and image[8:12] == b"WEBP":
        media_type = "image/webp"
    else:
        media_type = "image/png"
    encoded = base64.standard_b64encode(image).decode("ascii")
    return f"data:{media_type};base64,{encoded}"

def _extract_json(text: str) -> dict | None:
    """LLM 응답에서 JSON 액션을 추출한다.

    Qwen 등 thinking 모델의 <think>...</think> 블록을 먼저 제거한 뒤
    JSON 객체를 파싱한다.
    """
    # reasoning 블록 제거. 두 가지 포맷 지원:
    #   1) <think>...</think> 형식 (Qwen3, DeepSeek-R1 등)
    #   2) </think>만 emit하는 형식 (EXAONE 4.5: 열림 태그를 chat_template에서
    #      assistant prefix로 박아넣어 출력에는 닫힘 태그만 나타남)
    # 통합 처리: 응답에 </think> 가 있으면 그 앞까지 모두 strip
    text = re.sub(r"^.*?</think>\s*", "", text, flags=re.DOTALL).strip()
    # 코드 블록 제거
    text = re.sub(r"```(?:json)?\s*", "", text)
    text = re.sub(r"```", "", text).strip()
    # JSON 객체 추출
    decoder = json.JSONDecoder()
    candidates: list[dict[str, Any]] = []
    for match in re.finditer(r"\{", text):
        try:
            obj, _ = decoder.raw_decode(text[match.start() :])
        except json.JSONDecodeError:
            continue
        if isinstance(obj, dict):
            candidates.append(obj)

    for obj in reversed(candidates):
        if obj.get("type") in SUPPORTED_ACTION_TYPES:
            return obj
    if candidates:
        return candidates[-1]
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return None


_SYSTEM_PROMPT = """당신은 웹 브라우저를 조작하는 에이전트입니다. 한국어 웹사이트에서 주어진 작업을 수행하세요.
다음 7가지 액션 중 하나를 JSON으로만 반환하세요:
{"type": "click", "bid": "ID"} |
{"type": "type", "bid": "ID", "text": "..."} |
{"type": "select", "bid": "ID", "value": "선택값"} |
{"type": "scroll", "delta_y": 300} |
{"type": "key", "key": "Enter"} |
{"type": "goto", "url": "..."} |
{"type": "stop", "answer": "..."}
<select> 드롭다운은 반드시 "select" 액션을 사용하세요."""
_SYSTEM_PROMPT = """You are a browser-control agent for Korean web benchmark tasks.
Think as needed, but the final assistant message must contain exactly one JSON action object.
Do not include explanations before or after the JSON object.

Allowed actions:
{"type": "click", "bid": "ID"}
{"type": "type", "bid": "ID", "text": "..."}
{"type": "select", "bid": "ID", "value": "..."}
{"type": "scroll", "delta_y": 300}
{"type": "key", "key": "Enter"}
{"type": "goto", "url": "..."}
{"type": "stop", "answer": "..."}

Use "select" for HTML select/dropdown controls."""


class GenericAgent(BaseAgent):
    """OpenAI-compatible 엔드포인트 범용 에이전트.

    Args:
        config: AgentConfig 인스턴스 (base_url 필드 사용).
    """

    def __init__(self, config: AgentConfig) -> None:
        self._config = config
        self._base_url = config.base_url or "http://localhost:11434/v1"
        self._api_key = _resolve_api_key(self._base_url, config.api_key)
        self._history: list[dict[str, Any]] = []
        self._total_tokens = 0

    @property
    def agent_id(self) -> str:
        return f"generic:{self._config.model}"

    @property
    def total_tokens(self) -> int:
        return self._total_tokens

    @property
    def total_cost(self) -> float:
        return 0.0  # 로컬 모델은 비용 없음

    async def reset(self) -> None:
        self._history = []
        self._total_tokens = 0

    async def _chat_completion(
        self,
        messages: list[dict[str, Any]],
        headers: dict[str, str],
    ) -> tuple[str, dict[str, Any]]:
        payload: dict[str, Any] = {
            "model": self._config.model,
            "messages": messages,
            "max_tokens": self._config.max_tokens,
            "temperature": self._config.temperature,
        }
        if self._config.top_p is not None:
            payload["top_p"] = self._config.top_p
        if self._config.top_k is not None:
            payload["top_k"] = self._config.top_k
        if self._config.extra_body:
            payload.update(self._config.extra_body)

        async with httpx.AsyncClient(timeout=600.0) as client:
            if not self._config.stream:
                resp = await client.post(
                    f"{self._base_url}/chat/completions",
                    json=payload,
                    headers=headers,
                )
                resp.raise_for_status()
                data = resp.json()
                choice0 = (data.get("choices") or [{}])[0]
                response_text = (choice0.get("message") or {}).get("content", "")
                usage0 = data.get("usage") or {}
                # finish_reason='length' 는 max_tokens 소진(= 응답 절단)을 뜻한다.
                # HyperCLOVAX 재실험에서 thinking 절단 여부를 판정하는 유일한
                # 직접 증거이므로 반드시 남긴다.
                log.info(
                    "토큰 사용량",
                    finish_reason=choice0.get("finish_reason"),
                    input=usage0.get("prompt_tokens"),
                    output=usage0.get("completion_tokens"),
                    total=usage0.get("total_tokens"),
                )
                _raise_if_aborted(choice0.get("finish_reason"))
                return response_text or "", usage0

            payload["stream"] = True
            payload["stream_options"] = {"include_usage": True}
            chunks: list[str] = []
            usage: dict[str, Any] = {}
            finish_reason: str | None = None
            async with client.stream(
                "POST",
                f"{self._base_url}/chat/completions",
                json=payload,
                headers=headers,
            ) as resp:
                # Buffer streaming error responses while the stream is still open.
                # This lets the caller safely inspect exc.response.text.
                if resp.is_error:
                    await resp.aread()
                resp.raise_for_status()
                async for line in resp.aiter_lines():
                    if not line:
                        continue
                    if line.startswith("data:"):
                        line = line[5:].strip()
                    if not line or line == "[DONE]":
                        continue
                    try:
                        event = json.loads(line)
                    except json.JSONDecodeError:
                        log.debug("Generic streaming chunk parse skip", chunk=line[:200])
                        continue

                    if event.get("usage"):
                        usage = event["usage"]
                    for choice in event.get("choices", []):
                        if choice.get("finish_reason"):
                            finish_reason = choice["finish_reason"]
                        delta = choice.get("delta") or {}
                        content = delta.get("content")
                        if content:
                            chunks.append(content)

            log.info(
                "토큰 사용량",
                finish_reason=finish_reason,
                input=usage.get("prompt_tokens"),
                output=usage.get("completion_tokens"),
                total=usage.get("total_tokens"),
            )
            _raise_if_aborted(finish_reason)
            return "".join(chunks), usage

    async def act(
        self,
        observation: Observation,
        intent: str,
        task_image: bytes | None = None,
    ) -> Action:
        """관찰 결과를 바탕으로 다음 액션을 결정한다."""
        if observation.axtree:
            obs_text = f"URL: {observation.url}\nAccessibility tree:\n{observation.axtree[:5000]}\n"
        elif observation.dom:
            obs_text = f"URL: {observation.url}\nDOM:\n{observation.dom[:3000]}\n"
        else:
            obs_text = f"URL: {observation.url}\n"

        if observation.action_error:
            obs_text += f"Previous action error: {observation.action_error}\n"

        prompt_text = f"Task: {intent}\n\n{obs_text}"
        if observation.screenshot or task_image:
            user_content: Any = []
            if observation.screenshot:
                user_content.extend(
                    [
                        {
                            "type": "image_url",
                            "image_url": {"url": _image_data_url(observation.screenshot)},
                        },
                    ]
                )
            if task_image:
                user_content.extend(
                    [
                        {
                            "type": "image_url",
                            "image_url": {"url": _image_data_url(task_image)},
                        },
                    ]
                )
            user_content.append(
                {
                    "type": "text",
                    "text": f"{prompt_text}\nReturn the next action as JSON:",
                }
            )
        else:
            user_content = f"{prompt_text}\nReturn the next action as JSON:"

        messages = [
            {"role": "system", "content": _SYSTEM_PROMPT},
            *self._history,
            {"role": "user", "content": user_content},
        ]

        headers = {"Content-Type": "application/json"}
        if self._api_key:
            headers["Authorization"] = f"Bearer {self._api_key}"

        try:
            response_text, usage = await self._chat_completion(messages, headers)
        except httpx.HTTPStatusError as exc:
            log.error(
                "Generic API 호출 실패",
                error=f"{type(exc).__name__}: {exc}",
                response_body=exc.response.text[:1000],
            )
            return StopAction(answer=f"API 오류: {exc} | body={exc.response.text[:500]}")
        except Exception as exc:
            log.error("Generic API 호출 실패", error=f"{type(exc).__name__}: {exc}")
            return StopAction(answer=f"API 오류: {exc}")

        self._total_tokens += usage.get("total_tokens", 0)

        action_dict = _extract_json(response_text)
        if action_dict is None:
            log.warning("JSON 파싱 실패", response_preview=response_text[:2000])
            return StopAction(answer=response_text)

        # Keep only compact actions in history. Replaying full accessibility trees
        # and hidden reasoning quickly exceeds self-hosted models' context limits.
        self._history.append({"role": "user", "content": "Choose the next browser action."})
        self._history.append(
            {
                "role": "assistant",
                "content": json.dumps(action_dict, ensure_ascii=False),
            }
        )
        self._history = self._history[-24:]

        try:
            return parse_action(action_dict)
        except ValueError as exc:
            log.warning("액션 파싱 실패 — 재시도", error=str(exc))
            return await self._retry_with_error_feedback(str(exc))

    async def _retry_with_error_feedback(self, error_msg: str) -> Action:
        """액션 파싱 실패 시 오류 피드백을 주고 한 번 더 요청한다."""
        supported = ", ".join(SUPPORTED_ACTION_TYPES)
        feedback_text = (
            f"오류: {error_msg}\n"
            f"허용 액션 타입: {supported}\n"
            "올바른 JSON 액션을 다시 반환하세요:"
        )
        feedback_text = (
            f"Error: {error_msg}\n"
            f"Allowed action types: {supported}\n"
            "Return exactly one valid JSON action object and no other text."
        )
        self._history.append({"role": "user", "content": feedback_text})

        messages = [
            {"role": "system", "content": _SYSTEM_PROMPT},
            *self._history,
        ]

        headers = {"Content-Type": "application/json"}
        if self._api_key:
            headers["Authorization"] = f"Bearer {self._api_key}"

        try:
            retry_text, usage = await self._chat_completion(messages, headers)
        except Exception as exc:
            log.error("재시도 API 호출 실패", error=f"{type(exc).__name__}: {exc}")
            return StopAction(answer=f"API 오류(재시도): {exc}")

        self._total_tokens += usage.get("total_tokens", 0)
        retry_dict = _extract_json(retry_text)
        if retry_dict is None:
            log.warning("재시도 파싱도 실패 — StopAction 반환", error="JSON 없음")
            return StopAction(answer=retry_text)
        self._history.append(
            {
                "role": "assistant",
                "content": json.dumps(retry_dict, ensure_ascii=False),
            }
        )
        self._history = self._history[-24:]
        try:
            return parse_action(retry_dict)
        except ValueError as exc2:
            log.warning("재시도 파싱도 실패 — StopAction 반환", error=str(exc2))
            return StopAction(answer=retry_text)
