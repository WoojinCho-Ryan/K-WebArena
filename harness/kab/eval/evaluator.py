"""통합 평가기.

task.evaluation.type에 따라 알맞은 평가기를 호출하고 EvalResult를 반환한다.
모든 예외를 잡아 EvalResult.error에 기록한다.
"""
from __future__ import annotations

import time
from typing import Any

import structlog
from playwright.async_api import Page

from kab.config import EvalConfig
from kab.env.db_client import DBClient
from kab.eval.llm_judge import evaluate_llm_judge
from kab.eval.local_storage_check import evaluate_local_storage
from kab.eval.metrics import EvalResult
from kab.eval.sql_check import evaluate_sql_check
from kab.eval.state_assert import evaluate_state_assert
from kab.eval.string_match import evaluate_string_match
from kab.eval.trajectory import Trajectory
from kab.tasks.schema import TaskDefinition

__all__ = ["Evaluator"]

log = structlog.get_logger(__name__)


class Evaluator:
    """태스크 평가를 수행하는 통합 평가기.

    Args:
        config: EvalConfig 인스턴스.
        run_id: 실행 ID.
        agent_id: 에이전트 ID.
    """

    def __init__(self, config: EvalConfig, run_id: str, agent_id: str) -> None:
        self._config = config
        self._run_id = run_id
        self._agent_id = agent_id

    async def evaluate(
        self,
        task: TaskDefinition,
        agent_answer: str,
        page: Page,
        db_client: DBClient,
        trajectory: Trajectory,
    ) -> EvalResult:
        """태스크 평가를 수행한다.

        Args:
            task: 평가할 태스크 정의.
            agent_answer: 에이전트 최종 답변.
            page: Playwright Page (local_storage_check용).
            db_client: DBClient (sql_check용).
            trajectory: 에이전트 실행 궤적.

        Returns:
            EvalResult 인스턴스.
        """
        start = time.monotonic()
        passed = False
        detail: dict[str, Any] = {}
        error: str | None = None

        try:
            passed, detail = await self._dispatch(
                task, agent_answer, page, db_client, trajectory
            )
        except Exception as exc:
            log.error("평가 중 오류 발생", task_id=task.task_id, error=str(exc))
            error = str(exc)
            passed = False
            detail = {"error": error}

        elapsed = time.monotonic() - start

        # llm_judge의 경우 score를 detail에서 추출
        score = float(detail.get("score", 5.0 if passed else 0.0))

        result = EvalResult(
            task_id=task.task_id,
            run_id=self._run_id,
            agent_id=self._agent_id,
            passed=passed,
            score=score,
            eval_type=task.evaluation.type,
            detail=detail,
            agent_answer=agent_answer,
            total_steps=len(trajectory.steps),
            total_tokens=trajectory.total_tokens,
            total_cost=trajectory.total_cost,
            elapsed_seconds=round(elapsed + trajectory.elapsed_seconds, 2),
            error=error,
            category=task.category,
            difficulty=task.difficulty or "",
            sites=task.sites,
        )

        log.info(
            "평가 완료",
            task_id=task.task_id,
            eval_type=task.evaluation.type,
            passed=passed,
            elapsed=f"{elapsed:.2f}s",
        )
        return result

    async def _dispatch(
        self,
        task: TaskDefinition,
        agent_answer: str,
        page: Page,
        db_client: DBClient,
        trajectory: Trajectory,
    ) -> tuple[bool, dict[str, Any]]:
        """평가 타입에 따라 알맞은 평가기를 호출한다."""
        eval_type = task.evaluation.type

        if eval_type == "string_match":
            assert task.evaluation.reference_answers is not None
            return evaluate_string_match(
                agent_answer,
                task.evaluation.reference_answers,
                fuzzy_threshold=self._config.fuzzy_threshold,
            )

        elif eval_type == "sql_check":
            assert task.evaluation.sql_query is not None
            assert task.evaluation.expected_result is not None
            return await evaluate_sql_check(
                db_client,
                task.evaluation.sql_query,
                task.evaluation.expected_result,
            )

        elif eval_type == "local_storage_check":
            assert task.evaluation.key is not None
            assert task.evaluation.eval_function is not None
            return await evaluate_local_storage(
                page,
                task.evaluation.key,
                task.evaluation.eval_function,
            )

        elif eval_type == "llm_judge":
            assert task.evaluation.criteria is not None
            return await evaluate_llm_judge(
                intent=task.intent,
                agent_answer=agent_answer,
                criteria=task.evaluation.criteria,
                trajectory_summary=trajectory.summary_text(),
                model=self._config.judge_model,
            )

        elif eval_type == "state_assert":
            assert task.evaluation.state_endpoint is not None
            assert task.evaluation.jsonpath_match is not None
            return await evaluate_state_assert(
                task.evaluation.state_endpoint,
                task.evaluation.jsonpath_match,
            )

        elif eval_type == "local_storage_and_string_match":
            # 브라우저 상태(예: 즐겨찾기 액션)와 에이전트가 보고한 답변을 모두 요구한다.
            # 둘 중 하나라도 실패하면 태스크 전체가 실패한다.
            assert task.evaluation.key is not None
            assert task.evaluation.eval_function is not None
            assert task.evaluation.reference_answers is not None
            storage_passed, storage_detail = await evaluate_local_storage(
                page,
                task.evaluation.key,
                task.evaluation.eval_function,
            )
            answer_passed, answer_detail = evaluate_string_match(
                agent_answer,
                task.evaluation.reference_answers,
                fuzzy_threshold=self._config.fuzzy_threshold,
            )
            return storage_passed and answer_passed, {
                "local_storage_check": storage_detail,
                "string_match": answer_detail,
                "passed": storage_passed and answer_passed,
            }

        else:
            raise ValueError(f"알 수 없는 평가 타입: {eval_type!r}")
