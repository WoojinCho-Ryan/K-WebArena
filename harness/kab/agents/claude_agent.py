"""Anthropic Claude 에이전트.

Anthropic Messages API를 사용하여 브라우저를 조작하는 에이전트.
스크린샷과 접근성 트리를 content block으로 변환하여 입력한다.
"""
from __future__ import annotations

import base64
import json
import re
from typing import Any

import structlog

from kab.agents.action import Action, StopAction, parse_action, SUPPORTED_ACTION_TYPES
from kab.agents.base import BaseAgent
from kab.agents.observation import Observation
from kab.config import AgentConfig

__all__ = ["ClaudeAgent"]

log = structlog.get_logger(__name__)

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

# Anthropic 모델별 입력 토큰 단가 (USD per 1M tokens)
_INPUT_COST: dict[str, float] = {
    "claude-opus-4-6": 15.0,
    "claude-opus-4-20250514": 15.0,
    "claude-sonnet-4-6": 3.0,
    "claude-sonnet-4-20250514": 3.0,
    "claude-haiku-4-5": 0.8,
    "claude-haiku-4-5-20251001": 0.8,
}
_OUTPUT_COST: dict[str, float] = {
    "claude-opus-4-6": 75.0,
    "claude-opus-4-20250514": 75.0,
    "claude-sonnet-4-6": 15.0,
    "claude-sonnet-4-20250514": 15.0,
    "claude-haiku-4-5": 4.0,
    "claude-haiku-4-5-20251001": 4.0,
}


def _build_content_blocks(
    observation: Observation,
    task_image: bytes | None = None,
) -> list[dict[str, Any]]:
    """Observation을 Anthropic content block 목록으로 변환한다."""
    blocks: list[dict[str, Any]] = []

    # 현재 URL/제목
    blocks.append(
        {
            "type": "text",
            "text": f"현재 URL: {observation.url}\n페이지 제목: {observation.title}",
        }
    )

    # 스크린샷
    if observation.screenshot:
        b64 = base64.standard_b64encode(observation.screenshot).decode()
        blocks.append(
            {
                "type": "image",
                "source": {
                    "type": "base64",
                    "media_type": "image/png",
                    "data": b64,
                },
            }
        )

    # 접근성 트리
    if observation.axtree:
        blocks.append(
            {
                "type": "text",
                "text": f"=== 접근성 트리 ===\n{observation.axtree[:8000]}",
            }
        )

    # DOM
    if observation.dom:
        blocks.append(
            {
                "type": "text",
                "text": f"=== DOM (일부) ===\n{observation.dom[:4000]}",
            }
        )

    # 관찰 중 오류
    if observation.error:
        blocks.append({"type": "text", "text": f"⚠️ 관찰 오류: {observation.error}"})

    # 직전 액션 실행 실패
    if observation.action_error:
        hint = (
            f"⚠️ 직전 액션 실패: {observation.action_error}\n"
            "해결 방법:\n"
            "1. 동일한 aria-label이 여러 개면 selector를 사용하세요:\n"
            '   {"type": "click", "selector": "tr:has-text(\'교수명\') button[aria-label*=\'담기\']"}\n'
            "2. id 속성이 있으면 bid에 id값을 사용하세요.\n"
            "3. 다른 액션 방식(goto, scroll 후 재시도 등)을 고려하세요."
        )
        blocks.append({"type": "text", "text": hint})

    # 참고 이미지 (태스크 이미지)
    if task_image:
        b64 = base64.standard_b64encode(task_image).decode()
        blocks.append({"type": "text", "text": "=== 참고 이미지 (태스크 지시) ==="})
        blocks.append(
            {
                "type": "image",
                "source": {
                    "type": "base64",
                    "media_type": "image/png",
                    "data": b64,
                },
            }
        )

    return blocks


def _extract_action_json(text: str) -> dict[str, Any]:
    """LLM 응답 텍스트에서 JSON 액션을 추출한다."""
    # 코드 블록 제거
    text = re.sub(r"```(?:json)?\s*", "", text)
    text = re.sub(r"```", "", text)
    text = text.strip()

    # JSON 객체 찾기
    json_match = re.search(r"\{[^{}]*(?:\{[^{}]*\}[^{}]*)?\}", text, re.DOTALL)
    if json_match:
        try:
            return json.loads(json_match.group())
        except json.JSONDecodeError:
            pass

    # 전체 파싱 시도
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    log.warning("액션 JSON 파싱 실패", response_preview=text[:200])
    return {"type": "stop", "answer": text}


class ClaudeAgent(BaseAgent):
    """Anthropic Claude 기반 웹 에이전트.

    Args:
        config: AgentConfig 인스턴스.
    """

    def __init__(self, config: AgentConfig) -> None:
        import anthropic

        self._config = config
        self._client = anthropic.AsyncAnthropic(
            api_key=config.api_key or None  # 빈 문자열이면 None → 환경변수 사용
        )
        self._messages: list[dict[str, Any]] = []
        self._intent: str = ""
        self._total_input_tokens = 0
        self._total_output_tokens = 0

    # ------------------------------------------------------------------
    # BaseAgent 구현
    # ------------------------------------------------------------------

    @property
    def agent_id(self) -> str:
        return f"claude:{self._config.model}"

    @property
    def total_tokens(self) -> int:
        return self._total_input_tokens + self._total_output_tokens

    @property
    def total_cost(self) -> float:
        model = self._config.model
        input_rate = _INPUT_COST.get(model, 3.0) / 1_000_000
        output_rate = _OUTPUT_COST.get(model, 15.0) / 1_000_000
        return (
            self._total_input_tokens * input_rate
            + self._total_output_tokens * output_rate
        )

    async def reset(self) -> None:
        """대화 히스토리와 카운터를 초기화한다."""
        self._messages = []
        self._intent = ""
        self._total_input_tokens = 0
        self._total_output_tokens = 0

    async def _retry_with_error_feedback(self, error_msg: str) -> Action:
        """액션 파싱 실패 시 오류 피드백을 주고 LLM에게 한 번 더 요청한다."""
        supported = ", ".join(SUPPORTED_ACTION_TYPES)
        feedback = (
            f"오류: {error_msg}\n"
            f"허용 액션 타입: {supported}\n"
            "올바른 JSON 액션을 다시 반환하세요:"
        )
        self._messages.append({"role": "user", "content": feedback})

        try:
            retry_response = await self._client.messages.create(
                model=self._config.model,
                max_tokens=self._config.max_tokens,
                temperature=self._config.temperature,
                system=_SYSTEM_PROMPT,
                messages=self._messages,
            )
        except Exception as exc:
            log.error("재시도 API 호출 실패", error=str(exc))
            return StopAction(answer=f"API 오류(재시도): {exc}")

        self._total_input_tokens += retry_response.usage.input_tokens
        self._total_output_tokens += retry_response.usage.output_tokens

        retry_text = retry_response.content[0].text if retry_response.content else ""
        self._messages.append({"role": "assistant", "content": retry_text})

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
        # 첫 번째 스텝이면 intent를 포함한 사용자 메시지 추가
        if not self._messages:
            self._intent = intent
            self._messages.append(
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": f"태스크: {intent}\n\n현재 상태:"},
                        *_build_content_blocks(observation, task_image),
                        {"type": "text", "text": "다음 액션을 JSON으로 반환하세요:"},
                    ],
                }
            )
        else:
            # 이후 스텝: 관찰 결과를 user 메시지로 추가
            self._messages.append(
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": "액션 결과 — 현재 상태:"},
                        *_build_content_blocks(observation),
                        {"type": "text", "text": "다음 액션을 JSON으로 반환하세요:"},
                    ],
                }
            )

        try:
            response = await self._client.messages.create(
                model=self._config.model,
                max_tokens=self._config.max_tokens,
                temperature=self._config.temperature,
                system=_SYSTEM_PROMPT,
                messages=self._messages,
            )
        except Exception as exc:
            log.error("Claude API 호출 실패", error=str(exc))
            return StopAction(answer=f"API 오류: {exc}")

        # 토큰 추적
        self._total_input_tokens += response.usage.input_tokens
        self._total_output_tokens += response.usage.output_tokens

        response_text = response.content[0].text if response.content else ""

        # assistant 응답을 히스토리에 추가
        self._messages.append({"role": "assistant", "content": response_text})

        # 액션 파싱
        action_dict = _extract_action_json(response_text)
        try:
            return parse_action(action_dict)
        except ValueError as exc:
            log.warning("액션 파싱 실패 — 재시도", error=str(exc), raw=action_dict)
            return await self._retry_with_error_feedback(str(exc))
