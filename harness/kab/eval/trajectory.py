"""에이전트 실행 궤적 기록 모듈.

각 스텝의 관찰·액션을 기록하고, 균등 간격 키프레임을 추출한다.
"""
from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path
from typing import Any

from pydantic import BaseModel, Field

__all__ = ["TrajectoryStep", "Trajectory"]


class TrajectoryStep(BaseModel):
    """에이전트 단일 스텝 기록."""

    model_config = {"extra": "forbid"}

    step_idx: int = Field(description="스텝 인덱스 (0부터)")
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    observation_summary: str = Field(default="", description="관찰 요약 텍스트")
    action_type: str = Field(default="", description="액션 타입")
    action_detail: dict[str, Any] = Field(default_factory=dict, description="액션 상세")
    screenshot_path: str | None = Field(default=None, description="스크린샷 파일 경로")
    tokens_used: int = Field(default=0, description="이 스텝에서 사용한 토큰 수")


class Trajectory(BaseModel):
    """태스크 전체 실행 궤적."""

    model_config = {"extra": "forbid"}

    task_id: int = Field(description="태스크 ID")
    agent_id: str = Field(description="에이전트 ID")
    run_id: str = Field(description="실행 ID")
    steps: list[TrajectoryStep] = Field(default_factory=list)
    start_time: datetime = Field(default_factory=datetime.utcnow)
    end_time: datetime | None = Field(default=None)
    total_tokens: int = Field(default=0)
    total_cost: float = Field(default=0.0)
    final_answer: str = Field(default="")

    def add_step(self, step: TrajectoryStep) -> None:
        """스텝을 추가한다."""
        self.steps.append(step)
        self.total_tokens += step.tokens_used

    def finish(self, final_answer: str = "", cost: float = 0.0) -> None:
        """궤적 기록을 완료한다."""
        self.end_time = datetime.utcnow()
        self.final_answer = final_answer
        self.total_cost = cost

    @property
    def elapsed_seconds(self) -> float:
        """실행 시간(초)을 반환한다."""
        if self.end_time is None:
            return 0.0
        return (self.end_time - self.start_time).total_seconds()

    def key_frames(self, n: int = 8) -> list[TrajectoryStep]:
        """균등 간격으로 n개의 키프레임 스텝을 반환한다.

        Args:
            n: 추출할 키프레임 수.

        Returns:
            균등 간격으로 선택된 TrajectoryStep 목록.
        """
        if not self.steps:
            return []
        if len(self.steps) <= n:
            return list(self.steps)

        indices = [int(i * (len(self.steps) - 1) / (n - 1)) for i in range(n)]
        return [self.steps[i] for i in indices]

    def summary_text(self, max_steps: int = 10) -> str:
        """궤적의 텍스트 요약을 반환한다 (LLM 심판용)."""
        selected = self.key_frames(max_steps)
        lines = [f"총 {len(self.steps)}스텝, 소요시간 {self.elapsed_seconds:.1f}초"]
        for step in selected:
            lines.append(
                f"[Step {step.step_idx}] {step.action_type}: {step.observation_summary[:100]}"
            )
        return "\n".join(lines)

    def save_to_dir(self, path: str) -> Path:
        """궤적을 디렉터리에 JSON + 스크린샷으로 저장한다.

        Args:
            path: 저장 디렉터리 경로.

        Returns:
            저장된 JSON 파일 경로.
        """
        save_dir = Path(path)
        save_dir.mkdir(parents=True, exist_ok=True)

        json_path = save_dir / f"trajectory_{self.task_id}_{self.run_id}.json"
        data = self.model_dump(mode="json")
        with json_path.open("w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2, default=str)

        return json_path
