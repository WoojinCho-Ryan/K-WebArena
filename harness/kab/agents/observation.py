"""에이전트 관찰(Observation) 모델 정의."""
from __future__ import annotations

from pydantic import BaseModel, Field

__all__ = ["Observation"]


class Observation(BaseModel):
    """브라우저 상태 관찰 결과.

    여러 관찰 모드의 결과를 하나의 객체로 통합한다.
    """

    model_config = {"extra": "forbid"}

    screenshot: bytes | None = Field(
        default=None,
        description="스크린샷 PNG 바이트",
    )
    axtree: str | None = Field(
        default=None,
        description="접근성 트리 텍스트 표현",
    )
    dom: str | None = Field(
        default=None,
        description="정제된 HTML DOM",
    )
    url: str = Field(default="", description="현재 페이지 URL")
    title: str = Field(default="", description="현재 페이지 제목")
    error: str | None = Field(default=None, description="관찰 중 발생한 오류 메시지")
    action_error: str | None = Field(
        default=None,
        description="직전 액션 실행 실패 메시지 — 모델이 다음 스텝에서 재시도할 수 있도록 전달",
    )
