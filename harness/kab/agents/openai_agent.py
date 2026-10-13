"""OpenAI GPT 에이전트.

OpenAI Messages API를 사용하여 브라우저를 조작하는 에이전트.
Claude 에이전트와 동일한 패턴으로 구현한다.
"""
from __future__ import annotations

import asyncio
import base64
import json
import os
import re
from typing import Any

import structlog

from kab.agents.action import Action, StopAction, parse_action, SUPPORTED_ACTION_TYPES
from kab.agents.base import BaseAgent
from kab.agents.observation import Observation
from kab.config import AgentConfig

__all__ = ["OpenAIAgent"]

log = structlog.get_logger(__name__)


def _resolve_api_key(base_url: str | None, explicit_api_key: str) -> str:
    """Resolve auth credentials for OpenAI-compatible providers."""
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

_SYSTEM_PROMPT = """당신은 웹 브라우저를 조작하는 에이전트입니다. 한국어로 된 웹사이트에서 주어진 작업을 수행하세요.

매 스텝마다 현재 화면 상태를 관찰하고, 다음 액션을 JSON 형식으로 반환하세요.
태스크를 완료했거나 완료할 수 없다고 판단하면 stop 액션을 사용하세요.

지원 액션 형식 (type 값은 아래 7가지만 허용):
- 클릭:        {"type": "click", "bid": "요소식별자"} 또는 {"type": "click", "coord": [x, y]}
             또는 {"type": "click", "selector": "CSS셀렉터"}
- 텍스트 입력:  {"type": "type", "bid": "요소식별자", "text": "입력할 텍스트"}
- 드롭다운 선택: {"type": "select", "bid": "요소식별자", "value": "선택할 값"}
- 스크롤:       {"type": "scroll", "coord": [x, y], "delta_y": 300}
- 키 입력:      {"type": "key", "key": "Enter"}
- URL 이동:     {"type": "goto", "url": "https://..."}
- 완료:         {"type": "stop", "answer": "최종 답변"}

bid(요소식별자) 우선순위:
1. HTML id 속성값 (예: id="deptFilter" → bid: "deptFilter")
2. aria-label 속성값 (예: aria-label="운영체제 담기" → bid: "운영체제 담기")
3. HTML name 속성값
4. 접근성 트리 ref (예: [ref=e42] → bid: "e42")
- id가 있으면 반드시 id를 사용하세요.
- id가 없고 aria-label이 있으면 aria-label 전체 값을 bid로 사용하세요.

selector 사용 (여러 요소가 동일한 bid를 가질 때):
- 테이블 행 기준 클릭: {"type": "click", "selector": "tr:has-text('교수명') button[aria-label*='담기']"}
- bid로 요소를 구분할 수 없을 때 CSS selector를 사용하세요.

규칙:
- 반드시 JSON만 반환하세요. 설명 없이 JSON 객체만 출력하세요.
- <select> 드롭다운은 반드시 "select" 액션을 사용하세요. "click"으로 선택하지 마세요.
- type은 위 7가지 중 하나여야 합니다. 다른 값은 오류를 발생시킵니다."""

# 모델별 입력 토큰 단가 (USD per 1M tokens)
_INPUT_COST: dict[str, float] = {
    # OpenAI
    "gpt-4o": 2.5,
    "gpt-4o-mini": 0.15,
    "gpt-4-turbo": 10.0,
    "o1": 15.0,
    "o3-mini": 1.1,
    # DeepSeek
    "deepseek-chat": 0.27,
    "deepseek-reasoner": 0.55,
    # Llama — Together AI 기준
    "meta-llama/llama-3.3-70b-instruct-turbo": 0.88,
    "meta-llama/llama-3.1-70b-instruct-turbo": 0.88,
    "meta-llama/llama-3.2-11b-vision-instruct-turbo": 0.18,
    "meta-llama/llama-3.2-90b-vision-instruct-turbo": 1.2,
    # Llama — SambaNova / 기타 서비스 공통 모델명
    "Meta-Llama-3.3-70B-Instruct": 0.60,
    "Meta-Llama-3.1-70B-Instruct": 0.60,
    "Meta-Llama-3.1-405B-Instruct": 2.0,
    # Llama — Groq 모델명
    "llama-3.3-70b-versatile": 0.59,
    "llama-3.1-70b-versatile": 0.59,
    "llama-3.1-8b-instant": 0.05,
    "llama-3.2-11b-vision-preview": 0.18,
    "llama-3.2-90b-vision-preview": 0.90,
    # Qwen — Together AI 기준
    "Qwen/Qwen2.5-72B-Instruct-Turbo": 1.2,
    "Qwen/Qwen2.5-VL-72B-Instruct": 1.2,
    "Qwen/Qwen2.5-VL-7B-Instruct": 0.3,
    # Gemini — Google AI Studio 기준
    "gemini-2.0-flash": 0.10,
    "gemini-1.5-flash": 0.075,
    "gemini-1.5-pro": 1.25,
    # FriendliAI Serverless
    "LGAI-EXAONE/K-EXAONE-236B-A23B": 0.20,
    # Upstage Solar Pro 3
    "upstage/solar-pro-3": 0.15,
    "upstage/solar-pro-3:free": 0.0,
}
_OUTPUT_COST: dict[str, float] = {
    # OpenAI
    "gpt-4o": 10.0,
    "gpt-4o-mini": 0.6,
    "gpt-4-turbo": 30.0,
    "o1": 60.0,
    "o3-mini": 4.4,
    # DeepSeek
    "deepseek-chat": 1.10,
    "deepseek-reasoner": 2.19,
    # Llama — Together AI 기준
    "meta-llama/llama-3.3-70b-instruct-turbo": 0.88,
    "meta-llama/llama-3.1-70b-instruct-turbo": 0.88,
    "meta-llama/llama-3.2-11b-vision-instruct-turbo": 0.18,
    "meta-llama/llama-3.2-90b-vision-instruct-turbo": 1.2,
    # Llama — SambaNova / 기타 서비스 공통 모델명
    "Meta-Llama-3.3-70B-Instruct": 0.60,
    "Meta-Llama-3.1-70B-Instruct": 0.60,
    "Meta-Llama-3.1-405B-Instruct": 8.0,
    # Llama — Groq 모델명
    "llama-3.3-70b-versatile": 0.79,
    "llama-3.1-70b-versatile": 0.79,
    "llama-3.1-8b-instant": 0.08,
    "llama-3.2-11b-vision-preview": 0.18,
    "llama-3.2-90b-vision-preview": 0.90,
    # Qwen — Together AI 기준
    "Qwen/Qwen2.5-72B-Instruct-Turbo": 1.2,
    "Qwen/Qwen2.5-VL-72B-Instruct": 1.2,
    "Qwen/Qwen2.5-VL-7B-Instruct": 0.3,
    # Gemini — Google AI Studio 기준
    "gemini-2.0-flash": 0.40,
    "gemini-1.5-flash": 0.30,
    "gemini-1.5-pro": 5.0,
    # FriendliAI Serverless
    "LGAI-EXAONE/K-EXAONE-236B-A23B": 0.80,
    # Upstage Solar Pro 3
    "upstage/solar-pro-3": 0.60,
    "upstage/solar-pro-3:free": 0.0,
}


def _build_messages(
    observation: Observation,
    intent: str,
    history: list[dict[str, Any]],
    task_image: bytes | None = None,
) -> list[dict[str, Any]]:
    """OpenAI 메시지 목록을 구성한다."""
    if history:
        # 이후 스텝: 관찰 결과를 user 메시지로 추가
        content: list[dict[str, Any]] = [
            {"type": "text", "text": f"현재 URL: {observation.url}\n"},
        ]
    else:
        content = [
            {"type": "text", "text": f"태스크: {intent}\n현재 URL: {observation.url}\n"},
        ]

    if observation.screenshot:
        b64 = base64.standard_b64encode(observation.screenshot).decode()
        content.append(
            {
                "type": "image_url",
                "image_url": {"url": f"data:image/png;base64,{b64}", "detail": "high"},
            }
        )

    if observation.axtree:
        content.append(
            {"type": "text", "text": f"=== 접근성 트리 ===\n{observation.axtree[:15000]}"}
        )

    if task_image and not history:
        b64 = base64.standard_b64encode(task_image).decode()
        content.append({"type": "text", "text": "=== 참고 이미지 ==="})
        content.append(
            {
                "type": "image_url",
                "image_url": {"url": f"data:image/png;base64,{b64}", "detail": "high"},
            }
        )

    # 관찰 오류
    if observation.error:
        content.append({"type": "text", "text": f"⚠️ 관찰 오류: {observation.error}"})

    # 직전 액션 실패 피드백
    if observation.action_error:
        hint = (
            f"⚠️ 직전 액션 실패: {observation.action_error}\n"
            "해결 방법:\n"
            "1. 동일한 aria-label이 여러 개면 selector를 사용하세요:\n"
            '   {"type": "click", "selector": "tr:has-text(\'교수명\') button[aria-label*=\'담기\']"}\n'
            "2. id 속성이 있으면 bid에 id값을 사용하세요.\n"
            "3. 다른 액션 방식(goto, scroll 후 재시도 등)을 고려하세요."
        )
        content.append({"type": "text", "text": hint})

    content.append({"type": "text", "text": "다음 액션을 JSON으로 반환하세요:"})

    messages = [{"role": "system", "content": _SYSTEM_PROMPT}]
    messages.extend(history)
    messages.append({"role": "user", "content": content})
    return messages


def _strip_inline_reasoning(text: str) -> str:
    """content 안에 섞여 온 추론(<think>...</think>)을 걷어낸다.

    Friendli 는 추론을 별도 필드로 돌려줘 content 에 답만 있었다. vLLM 을 추론
    파서 없이 띄우면 추론이 content 앞에 붙어 오고, _extract_action_json 이 추론
    속 첫 JSON 을 액션으로 집어 버린다. 닫는 태그가 있을 때만 그 뒤를 쓴다.
    """
    if "</think>" in text:
        return text.rsplit("</think>", 1)[1].strip()
    return text


def _extract_action_json(text: str) -> dict[str, Any]:
    """LLM 응답 텍스트에서 JSON 액션을 추출한다."""
    text = re.sub(r"```(?:json)?\s*", "", text)
    text = re.sub(r"```", "", text).strip()

    json_match = re.search(r"\{[^{}]*(?:\{[^{}]*\}[^{}]*)?\}", text, re.DOTALL)
    if json_match:
        try:
            return json.loads(json_match.group())
        except json.JSONDecodeError:
            pass

    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return {"type": "stop", "answer": text}


class OpenAIAgent(BaseAgent):
    """OpenAI GPT 기반 웹 에이전트.

    Args:
        config: AgentConfig 인스턴스.
    """

    def __init__(self, config: AgentConfig, base_url: str | None = None) -> None:
        import openai

        self._config = config
        # base_url: 직접 전달 > config.base_url > 기본값(None → OpenAI 공식 엔드포인트)
        effective_base_url = base_url or config.base_url or None
        effective_api_key = _resolve_api_key(effective_base_url, config.api_key)
        # base_url=None 이면 OpenAI 클라이언트가 기본값을 사용
        # SDK 기본값(600초 x 재시도 2회)이면 응답 없는 호출 하나가 최대 30분 동안 갈래를
        # 붙잡는다. 늦은 호출은 'API 오류'로 끝나 저장되지 않고 재개 때 다시 돌므로,
        # 이 값은 채점 결과가 아니라 처리량에만 영향을 준다.
        self._client = openai.AsyncOpenAI(
            api_key=effective_api_key or None,
            base_url=effective_base_url or None,
            timeout=float(os.environ.get("KAB_OPENAI_TIMEOUT", "600")),
        )
        self._history: list[dict[str, Any]] = []
        self._total_input_tokens = 0
        self._total_output_tokens = 0
        self._base_url = effective_base_url
        # 모델이 max_completion_tokens를 요구하는지 캐싱 (첫 호출 시 자동 감지)
        self._use_completion_tokens: bool = False

    @property
    def agent_id(self) -> str:
        if self._base_url and "generativelanguage" in self._base_url:
            prefix = "gemini"
        elif self._base_url and ("localhost" in self._base_url or "11434" in self._base_url):
            prefix = "gemma"
        elif self._base_url and "aiplatform.googleapis.com" in self._base_url:
            prefix = "vertexai"
        elif self._base_url and "openrouter.ai" in self._base_url:
            prefix = "openrouter"
        elif self._base_url and "api.friendli.ai" in self._base_url:
            prefix = "friendli"
        else:
            prefix = "openai"
        return f"{prefix}:{self._config.model}"

    @property
    def total_tokens(self) -> int:
        return self._total_input_tokens + self._total_output_tokens

    @property
    def total_cost(self) -> float:
        model = self._config.model
        input_rate = _INPUT_COST.get(model, 2.5) / 1_000_000
        output_rate = _OUTPUT_COST.get(model, 10.0) / 1_000_000
        return (
            self._total_input_tokens * input_rate + self._total_output_tokens * output_rate
        )

    async def reset(self) -> None:
        self._history = []
        self._total_input_tokens = 0
        self._total_output_tokens = 0

    async def _chat(self, messages: list[dict]) -> Any:
        """chat.completions.create를 호출한다.

        max_tokens를 지원하지 않는 모델(o1/o3/gpt-5 계열)은
        max_completion_tokens로 자동 전환한다.
        """
        kwargs: dict[str, Any] = {
            "model": self._config.model,
            "messages": messages,
            "temperature": self._config.temperature,
        }
        if self._config.top_p is not None:
            kwargs["top_p"] = self._config.top_p
        token_key = "max_completion_tokens" if self._use_completion_tokens else "max_tokens"
        kwargs[token_key] = self._config.max_tokens

        try:
            return await self._create_with_deadline(kwargs)
        except Exception as exc:
            err = str(exc)
            if not self._use_completion_tokens and "max_completion_tokens" in err:
                # 이 모델은 max_completion_tokens를 써야 함 — 한 번만 전환
                log.info("max_completion_tokens 모드로 전환", model=self._config.model)
                self._use_completion_tokens = True
                kwargs.pop("max_tokens", None)
                kwargs["max_completion_tokens"] = self._config.max_tokens
                return await self._create_with_deadline(kwargs)
            raise

    async def _create_with_deadline(self, kwargs: dict[str, Any]) -> Any:
        """요청 하나에 전체 마감 시간을 건다 (KAB_OPENAI_DEADLINE 초, 미설정 시 무제한).

        OpenRouter 는 처리 중 연결 유지용 공백을 보내서 httpx 의 읽기 타임아웃이
        걸리지 않는다. 그래서 응답 없는 호출이 갈래를 무한정 붙잡을 수 있다.
        마감을 넘기면 예외가 나고 act() 가 'API 오류' 로 바꿔, 결과는 저장되지
        않고 재개 때 다시 돈다.
        """
        deadline = os.environ.get("KAB_OPENAI_DEADLINE")
        call = self._client.chat.completions.create(**kwargs)
        if not deadline:
            return await call
        try:
            return await asyncio.wait_for(call, timeout=float(deadline))
        except asyncio.TimeoutError as exc:
            raise RuntimeError(f"요청 마감 {deadline}초 초과") from exc

    async def _retry_with_error_feedback(self, error_msg: str, messages: list[dict]) -> Action:
        """액션 파싱 실패 시 오류 피드백을 주고 LLM에게 한 번 더 요청한다."""
        supported = ", ".join(SUPPORTED_ACTION_TYPES)
        feedback_text = (
            f"오류: {error_msg}\n"
            f"허용 액션 타입: {supported}\n"
            "올바른 JSON 액션을 다시 반환하세요:"
        )
        retry_messages = messages + [{"role": "user", "content": feedback_text}]

        try:
            retry_response = await self._chat(retry_messages)
        except Exception as exc:
            log.error("재시도 API 호출 실패", error=str(exc))
            return StopAction(answer=f"API 오류(재시도): {exc}")

        if retry_response.usage:
            self._total_input_tokens += retry_response.usage.prompt_tokens
            self._total_output_tokens += retry_response.usage.completion_tokens
            log.info(
                "토큰 사용량(재시도)",
                input=retry_response.usage.prompt_tokens,
                output=retry_response.usage.completion_tokens,
                finish_reason=retry_response.choices[0].finish_reason,
            )

        if retry_response.choices[0].finish_reason == "abort":
            return StopAction(answer="API 오류(재시도): 서버가 응답을 중단함(finish_reason=abort)")
        retry_text = _strip_inline_reasoning(retry_response.choices[0].message.content or "")
        # 재시도 결과도 히스토리에 반영
        self._history.append({"role": "user", "content": feedback_text})
        self._history.append({"role": "assistant", "content": retry_text})

        retry_dict = _extract_action_json(retry_text)
        try:
            return parse_action(retry_dict)
        except ValueError as exc2:
            log.warning("재시도 파싱도 실패 — StopAction 반환", error=str(exc2))
            return StopAction(answer=retry_text)

    async def act(
        self,
        observation: Observation,
        intent: str,
        task_image: bytes | None = None,
    ) -> Action:
        """관찰 결과를 바탕으로 다음 액션을 결정한다."""
        messages = _build_messages(observation, intent, self._history, task_image)

        try:
            response = await self._chat(messages)
        except Exception as exc:
            log.error("OpenAI API 호출 실패", error=str(exc))
            return StopAction(answer=f"API 오류: {exc}")

        if response.usage:
            self._total_input_tokens += response.usage.prompt_tokens
            self._total_output_tokens += response.usage.completion_tokens
            model = self._config.model
            known = model in _INPUT_COST
            input_rate = _INPUT_COST.get(model, 2.5) / 1_000_000
            output_rate = _OUTPUT_COST.get(model, 10.0) / 1_000_000
            step_cost = (
                response.usage.prompt_tokens * input_rate
                + response.usage.completion_tokens * output_rate
            )
            log.info(
                "토큰 사용량",
                input=response.usage.prompt_tokens,
                output=response.usage.completion_tokens,
                total_input=self._total_input_tokens,
                total_output=self._total_output_tokens,
                step_cost=f"${step_cost:.6f}",
                total_cost=f"${self.total_cost:.6f}",
                rate_known=known,
                # finish_reason='length' 는 max_tokens 소진(= 응답 절단)을 뜻한다.
                # HyperCLOVAX 재실험에서 thinking 절단 여부를 판정하는 핵심 신호.
                finish_reason=response.choices[0].finish_reason,
            )

        # 자체 서빙(vLLM)이 서버 종료 등으로 요청을 끊으면 finish_reason='abort' 로
        # 잘린 텍스트가 온다. 그대로 두면 정답처럼 채점·저장되므로 인프라 오류로 돌린다.
        if response.choices[0].finish_reason == "abort":
            log.error("OpenAI API 호출 실패", error="서버가 응답을 중단함(finish_reason=abort)")
            return StopAction(answer="API 오류: 서버가 응답을 중단함(finish_reason=abort)")

        response_text = _strip_inline_reasoning(response.choices[0].message.content or "")

        # 히스토리 업데이트 (시스템 메시지 제외)
        user_msg = messages[-1]
        self._history.append(user_msg)
        self._history.append({"role": "assistant", "content": response_text})

        action_dict = _extract_action_json(response_text)
        log.info("에이전트 액션", action=action_dict)
        try:
            return parse_action(action_dict)
        except ValueError as exc:
            log.warning("액션 파싱 실패 — 재시도", error=str(exc))
            return await self._retry_with_error_feedback(str(exc), messages)
