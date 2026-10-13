"""평가 결과 모델과 집계 메트릭.

EvalResult와 AggregateMetrics를 정의한다.
"""
from __future__ import annotations

from collections import defaultdict
from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field

__all__ = ["EvalResult", "AggregateMetrics", "aggregate"]


class EvalResult(BaseModel):
    """단일 태스크 평가 결과."""

    model_config = {"extra": "forbid"}

    task_id: int = Field(description="태스크 ID")
    run_id: str = Field(description="실행 ID")
    agent_id: str = Field(description="에이전트 ID")
    passed: bool = Field(description="태스크 성공 여부")
    score: float = Field(default=0.0, ge=0.0, le=5.0, description="0~5 점수 (llm_judge용)")
    eval_type: str = Field(description="평가 타입")
    detail: dict[str, Any] = Field(default_factory=dict, description="평가 상세 결과")
    agent_answer: str = Field(default="", description="에이전트 최종 답변")
    total_steps: int = Field(default=0, description="에이전트 스텝 수")
    total_tokens: int = Field(default=0, description="사용 토큰 수")
    total_cost: float = Field(default=0.0, description="비용 (USD)")
    elapsed_seconds: float = Field(default=0.0, description="실행 시간 (초)")
    error: str | None = Field(default=None, description="오류 메시지")
    timestamp: datetime = Field(default_factory=datetime.utcnow, description="평가 시각")

    # 태스크 메타데이터 (조회 편의)
    category: str = Field(default="", description="태스크 카테고리")
    difficulty: str = Field(default="", description="태스크 난이도")
    sites: list[str] = Field(default_factory=list, description="태스크 사이트 목록")


class AggregateMetrics(BaseModel):
    """여러 태스크 평가 결과의 집계 통계."""

    model_config = {"extra": "forbid"}

    total: int = Field(description="총 태스크 수")
    passed: int = Field(description="성공 태스크 수")
    failed: int = Field(description="실패 태스크 수")
    success_rate: float = Field(description="성공률 (0.0~1.0)")
    mean_score: float = Field(description="평균 점수 (0~5)")
    mean_steps: float = Field(description="평균 스텝 수")
    mean_elapsed: float = Field(description="평균 실행 시간 (초)")
    total_cost: float = Field(description="총 비용 (USD)")

    by_category: dict[str, dict[str, Any]] = Field(
        default_factory=dict,
        description="카테고리별 통계",
    )
    by_difficulty: dict[str, dict[str, Any]] = Field(
        default_factory=dict,
        description="난이도별 통계",
    )
    by_eval_type: dict[str, dict[str, Any]] = Field(
        default_factory=dict,
        description="평가타입별 통계",
    )


def _calc_group_stats(results: list[EvalResult]) -> dict[str, Any]:
    """결과 목록의 그룹 통계를 계산한다."""
    if not results:
        return {"total": 0, "passed": 0, "success_rate": 0.0}
    passed = sum(1 for r in results if r.passed)
    return {
        "total": len(results),
        "passed": passed,
        "success_rate": round(passed / len(results), 4),
        "mean_score": round(sum(r.score for r in results) / len(results), 4),
    }


def aggregate(results: list[EvalResult]) -> AggregateMetrics:
    """EvalResult 목록을 집계하여 AggregateMetrics를 반환한다.

    Args:
        results: 집계할 EvalResult 목록.

    Returns:
        집계 통계.
    """
    if not results:
        return AggregateMetrics(
            total=0,
            passed=0,
            failed=0,
            success_rate=0.0,
            mean_score=0.0,
            mean_steps=0.0,
            mean_elapsed=0.0,
            total_cost=0.0,
        )

    total = len(results)
    passed_count = sum(1 for r in results if r.passed)

    by_category: dict[str, list[EvalResult]] = defaultdict(list)
    by_difficulty: dict[str, list[EvalResult]] = defaultdict(list)
    by_eval_type: dict[str, list[EvalResult]] = defaultdict(list)

    for r in results:
        if r.category:
            by_category[r.category].append(r)
        if r.difficulty:
            by_difficulty[r.difficulty].append(r)
        if r.eval_type:
            by_eval_type[r.eval_type].append(r)

    return AggregateMetrics(
        total=total,
        passed=passed_count,
        failed=total - passed_count,
        success_rate=round(passed_count / total, 4),
        mean_score=round(sum(r.score for r in results) / total, 4),
        mean_steps=round(sum(r.total_steps for r in results) / total, 2),
        mean_elapsed=round(sum(r.elapsed_seconds for r in results) / total, 2),
        total_cost=round(sum(r.total_cost for r in results), 6),
        by_category={k: _calc_group_stats(v) for k, v in by_category.items()},
        by_difficulty={k: _calc_group_stats(v) for k, v in by_difficulty.items()},
        by_eval_type={k: _calc_group_stats(v) for k, v in by_eval_type.items()},
    )
