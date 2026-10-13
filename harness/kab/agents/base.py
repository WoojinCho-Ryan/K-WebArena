"""에이전트 추상 기반 클래스."""
from __future__ import annotations

from abc import ABC, abstractmethod

from kab.agents.action import Action
from kab.agents.observation import Observation

__all__ = ["BaseAgent"]


class BaseAgent(ABC):
    """웹 에이전트 추상 기반 클래스.

    모든 에이전트 구현체는 이 클래스를 상속하고
    act()와 reset() 메서드를 구현해야 한다.
    """

    @abstractmethod
    async def act(
        self,
        observation: Observation,
        intent: str,
        task_image: bytes | None = None,
    ) -> Action:
        """관찰 결과를 바탕으로 다음 액션을 결정한다.

        Args:
            observation: 현재 브라우저 상태 관찰 결과.
            intent: 태스크 의도 문자열 (한국어).
            task_image: 참고 이미지 바이트 (시각적 태스크).

        Returns:
            실행할 Action 인스턴스.
        """
        ...

    @abstractmethod
    async def reset(self) -> None:
        """에이전트 상태를 초기화한다 (새 태스크 시작 전 호출)."""
        ...

    @property
    @abstractmethod
    def agent_id(self) -> str:
        """에이전트 고유 ID."""
        ...

    @property
    @abstractmethod
    def total_tokens(self) -> int:
        """지금까지 사용한 총 토큰 수."""
        ...

    @property
    @abstractmethod
    def total_cost(self) -> float:
        """지금까지 발생한 총 비용 (USD)."""
        ...
