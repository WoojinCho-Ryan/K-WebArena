"""에이전트 액션 모델 정의."""
from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

__all__ = [
    "ActionType",
    "ClickAction",
    "TypeAction",
    "SelectAction",
    "ScrollAction",
    "KeyAction",
    "GotoAction",
    "StopAction",
    "Action",
]

ActionType = Literal["click", "type", "select", "scroll", "key", "goto", "stop"]


class ClickAction(BaseModel):
    """마우스 클릭 액션."""

    model_config = {"extra": "forbid"}

    type: Literal["click"] = "click"
    bid: str | None = Field(default=None, description="접근성 트리 요소 ID 또는 aria-label")
    selector: str | None = Field(default=None, description="CSS 셀렉터 (bid보다 우선 적용, 행 기준 클릭에 유용)")
    coord: tuple[int, int] | None = Field(default=None, description="(x, y) 좌표")
    button: Literal["left", "right", "middle"] = Field(default="left")


class TypeAction(BaseModel):
    """텍스트 입력 액션."""

    model_config = {"extra": "forbid"}

    type: Literal["type"] = "type"
    bid: str | None = Field(default=None, description="입력 대상 요소 bid")
    selector: str | None = Field(default=None, description="CSS 셀렉터")
    text: str = Field(description="입력할 텍스트")
    clear_first: bool = Field(default=True, description="입력 전 기존 내용 지우기")


class SelectAction(BaseModel):
    """드롭다운(<select>) 선택 액션."""

    model_config = {"extra": "forbid"}

    type: Literal["select"] = "select"
    bid: str | None = Field(default=None, description="접근성 트리 요소 ID (bid)")
    selector: str | None = Field(default=None, description="CSS 셀렉터")
    value: str = Field(description="선택할 option의 value 또는 텍스트")


class ScrollAction(BaseModel):
    """스크롤 액션."""

    model_config = {"extra": "forbid"}

    type: Literal["scroll"] = "scroll"
    coord: tuple[int, int] = Field(default=(0, 0), description="스크롤 시작 좌표")
    delta_x: int = Field(default=0, description="가로 스크롤 픽셀")
    delta_y: int = Field(default=300, description="세로 스크롤 픽셀")


class KeyAction(BaseModel):
    """키보드 입력 액션."""

    model_config = {"extra": "forbid"}

    type: Literal["key"] = "key"
    key: str = Field(description="키 이름 (e.g. 'Enter', 'Tab', 'Escape')")


class GotoAction(BaseModel):
    """URL 이동 액션."""

    model_config = {"extra": "forbid"}

    type: Literal["goto"] = "goto"
    url: str = Field(description="이동할 URL")


class StopAction(BaseModel):
    """태스크 완료 신호."""

    model_config = {"extra": "forbid"}

    type: Literal["stop"] = "stop"
    answer: str = Field(default="", description="최종 답변 (string_match/llm_judge용)")


# Union 타입
Action = ClickAction | TypeAction | SelectAction | ScrollAction | KeyAction | GotoAction | StopAction

# 지원 액션 타입 목록 (오류 메시지 및 시스템 프롬프트용)
SUPPORTED_ACTION_TYPES = ("click", "type", "select", "scroll", "key", "goto", "stop")


def parse_action(data: dict[str, Any]) -> Action:
    """dict에서 Action 인스턴스를 생성한다."""
    # 모델이 bid 대신 aria-label / aria_label / element / locator 등을 키로 쓰는 경우 정규화
    data = dict(data)
    for alias in ("aria-label", "aria_label", "element", "locator", "label"):
        if alias in data and "bid" not in data:
            data["bid"] = data.pop(alias)
            break
    action_type = data.get("type", "")
    mapping: dict[str, type[BaseModel]] = {
        "click": ClickAction,
        "type": TypeAction,
        "select": SelectAction,
        "scroll": ScrollAction,
        "key": KeyAction,
        "goto": GotoAction,
        "stop": StopAction,
    }
    cls = mapping.get(action_type)
    if cls is None:
        raise ValueError(
            f"알 수 없는 액션 타입: {action_type!r}. "
            f"허용 타입: {', '.join(SUPPORTED_ACTION_TYPES)}"
        )
    return cls.model_validate(data)
