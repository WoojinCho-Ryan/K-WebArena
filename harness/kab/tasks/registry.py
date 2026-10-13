"""태스크 레지스트리.

로드된 태스크를 다양한 기준으로 필터링하고 통계를 제공한다.
"""
from __future__ import annotations

from collections import defaultdict
from typing import Any

import structlog

from kab.tasks.schema import TaskDefinition

__all__ = ["TaskRegistry"]

log = structlog.get_logger(__name__)


class TaskRegistry:
    """TaskDefinition 목록을 관리하는 레지스트리.

    Args:
        tasks: 로드된 TaskDefinition 목록.
    """

    def __init__(self, tasks: list[TaskDefinition]) -> None:
        self._tasks: dict[int, TaskDefinition] = {t.task_id: t for t in tasks}
        log.debug("TaskRegistry 초기화", count=len(self._tasks))

    # ------------------------------------------------------------------
    # 조회
    # ------------------------------------------------------------------

    def get(self, task_id: int) -> TaskDefinition | None:
        """task_id로 단일 태스크를 조회한다."""
        return self._tasks.get(task_id)

    def all(self) -> list[TaskDefinition]:
        """등록된 모든 태스크를 task_id 순으로 반환한다."""
        return sorted(self._tasks.values(), key=lambda t: t.task_id)

    # ------------------------------------------------------------------
    # 필터링
    # ------------------------------------------------------------------

    def filter(
        self,
        *,
        sites: list[str] | None = None,
        difficulty: list[str] | None = None,
        id_range: tuple[int, int] | None = None,
        category: list[str] | None = None,
        requires_image: bool | None = None,
        eval_type: list[str] | None = None,
    ) -> list[TaskDefinition]:
        """조건에 맞는 태스크 목록을 반환한다.

        Args:
            sites: 포함되어야 하는 사이트 목록 (OR 조건).
            difficulty: 허용 난이도 목록 (OR 조건).
            id_range: (min_id, max_id) 범위 (포함).
            category: 허용 카테고리 목록 (OR 조건, e.g. ['board', 'timetable']).
            requires_image: True면 이미지 태스크만, False면 비이미지만.
            eval_type: 허용 평가 타입 목록 (OR 조건).

        Returns:
            필터 조건을 모두 만족하는 TaskDefinition 목록 (task_id 오름차순).
        """
        results: list[TaskDefinition] = []
        for task in self.all():
            if sites and not any(s in task.sites for s in sites):
                continue
            if difficulty and task.difficulty not in difficulty:
                continue
            if id_range:
                lo, hi = id_range
                if not (lo <= task.task_id <= hi):
                    continue
            if category and task.category not in category:
                continue
            if requires_image is not None and task.requires_image != requires_image:
                continue
            if eval_type and task.evaluation.type not in eval_type:
                continue
            results.append(task)
        return results

    # ------------------------------------------------------------------
    # 통계
    # ------------------------------------------------------------------

    def summary(self) -> dict[str, Any]:
        """사이트별 / 난이도별 / 카테고리별 / 평가타입별 통계를 반환한다."""
        tasks = self.all()
        by_site: dict[str, int] = defaultdict(int)
        by_difficulty: dict[str, int] = defaultdict(int)
        by_category: dict[str, int] = defaultdict(int)
        by_eval_type: dict[str, int] = defaultdict(int)

        for t in tasks:
            for site in t.sites:
                by_site[site] += 1
            by_difficulty[t.difficulty] += 1
            by_category[t.category] += 1
            by_eval_type[t.evaluation.type] += 1

        return {
            "total": len(tasks),
            "by_site": dict(by_site),
            "by_difficulty": dict(by_difficulty),
            "by_category": dict(by_category),
            "by_eval_type": dict(by_eval_type),
        }

    def __len__(self) -> int:
        return len(self._tasks)

    def __repr__(self) -> str:
        return f"TaskRegistry(count={len(self._tasks)})"
