"""전체 파이프라인 통합 테스트 (목 환경).

실제 브라우저와 DB 없이, 목 객체로 파이프라인 1회 실행을 검증한다.
"""
from __future__ import annotations

import json
import tempfile
from pathlib import Path
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from kab.config import AgentConfig, EvalConfig, EnvConfig, KABConfig, RunConfig
from kab.eval.evaluator import Evaluator
from kab.eval.metrics import EvalResult, aggregate
from kab.eval.trajectory import Trajectory, TrajectoryStep
from kab.tasks.schema import (
    Evaluation,
    StringMatchAnswers,
    TaskDefinition,
)


# ------------------------------------------------------------------
# 목 에이전트
# ------------------------------------------------------------------

class MockAgent:
    """항상 StopAction을 반환하는 목 에이전트."""

    def __init__(self, answer: str = "수강신청 안내") -> None:
        self._answer = answer
        self._steps = 0

    async def act(self, observation, intent, task_image=None):
        from kab.agents.action import StopAction
        self._steps += 1
        return StopAction(answer=self._answer)

    async def reset(self):
        self._steps = 0

    @property
    def agent_id(self) -> str:
        return "mock:test"

    @property
    def total_tokens(self) -> int:
        return 100 * self._steps

    @property
    def total_cost(self) -> float:
        return 0.001 * self._steps


# ------------------------------------------------------------------
# 통합 테스트
# ------------------------------------------------------------------

class TestPipelineWithMocks:
    """목 환경에서 파이프라인 핵심 흐름을 검증한다."""

    @pytest.fixture
    def string_match_task(self) -> TaskDefinition:
        return TaskDefinition(
            task_id=9001,
            intent="정보게시판에서 수강신청 공지사항 제목을 알려줘.",
            sites=["alltime"],
            start_url="http://localhost:8000/",
            require_login=False,
            difficulty="easy",
            evaluation=Evaluation(
                type="string_match",
                reference_answers=StringMatchAnswers(
                    must_contain=["수강신청"],
                    fuzzy_match=["수강신청 안내"],
                ),
            ),
        )

    @pytest.fixture
    def eval_config(self) -> EvalConfig:
        return EvalConfig(judge_model="claude-sonnet-4-20250514", fuzzy_threshold=0.8)

    @pytest.fixture
    def mock_page(self) -> MagicMock:
        page = MagicMock()
        page.evaluate = AsyncMock(return_value=None)
        page.url = "http://localhost:8000/"
        page.title = AsyncMock(return_value="테스트")
        return page

    @pytest.fixture
    def mock_db(self) -> MagicMock:
        db = MagicMock()
        db.query = AsyncMock(return_value=[{"count(*)": 1}])
        return db

    @pytest.fixture
    def trajectory(self, string_match_task: TaskDefinition) -> Trajectory:
        traj = Trajectory(
            task_id=string_match_task.task_id,
            agent_id="mock:test",
            run_id="test-run-01",
        )
        traj.add_step(
            TrajectoryStep(
                step_idx=0,
                observation_summary="URL=http://localhost:8000/",
                action_type="stop",
                action_detail={"answer": "수강신청 안내"},
                tokens_used=100,
            )
        )
        traj.finish(final_answer="수강신청 안내", cost=0.001)
        return traj

    # ------------------------------------------------------------------
    # 평가기 직접 테스트
    # ------------------------------------------------------------------

    @pytest.mark.asyncio
    async def test_string_match_evaluation(
        self,
        string_match_task: TaskDefinition,
        eval_config: EvalConfig,
        mock_page: MagicMock,
        mock_db: MagicMock,
        trajectory: Trajectory,
    ) -> None:
        """string_match 평가가 올바르게 동작한다."""
        evaluator = Evaluator(eval_config, "test-run-01", "mock:test")

        result = await evaluator.evaluate(
            task=string_match_task,
            agent_answer="수강신청 안내",  # must_contain 충족 + fuzzy_match 1.0
            page=mock_page,
            db_client=mock_db,
            trajectory=trajectory,
        )

        assert isinstance(result, EvalResult)
        assert result.task_id == 9001
        assert result.eval_type == "string_match"
        assert result.passed is True

    @pytest.mark.asyncio
    async def test_string_match_fail(
        self,
        string_match_task: TaskDefinition,
        eval_config: EvalConfig,
        mock_page: MagicMock,
        mock_db: MagicMock,
        trajectory: Trajectory,
    ) -> None:
        """must_contain 조건 미충족 시 실패."""
        evaluator = Evaluator(eval_config, "test-run-01", "mock:test")

        result = await evaluator.evaluate(
            task=string_match_task,
            agent_answer="오늘 날씨가 맑습니다",
            page=mock_page,
            db_client=mock_db,
            trajectory=trajectory,
        )

        assert result.passed is False

    @pytest.mark.asyncio
    async def test_sql_check_evaluation(
        self,
        eval_config: EvalConfig,
        mock_page: MagicMock,
        mock_db: MagicMock,
        trajectory: Trajectory,
    ) -> None:
        """sql_check 평가가 올바르게 동작한다 (목 DB)."""
        task = TaskDefinition(
            task_id=9002,
            intent="댓글을 달아줘.",
            sites=["alltime"],
            start_url="http://localhost:8000/",
            require_login=True,
            difficulty="hard",
            evaluation=Evaluation(
                type="sql_check",
                sql_query="SELECT count(*) FROM g5_write_computer WHERE mb_id='test'",
                expected_result="> 0",
            ),
        )

        mock_db.query = AsyncMock(return_value=[{"count(*)": 1}])
        evaluator = Evaluator(eval_config, "test-run-01", "mock:test")

        result = await evaluator.evaluate(
            task=task,
            agent_answer="",
            page=mock_page,
            db_client=mock_db,
            trajectory=trajectory,
        )

        assert result.passed is True

    # ------------------------------------------------------------------
    # 집계 테스트
    # ------------------------------------------------------------------

    def test_aggregate_metrics(self) -> None:
        """EvalResult 목록을 집계하면 올바른 메트릭이 반환된다."""
        results = [
            EvalResult(
                task_id=1,
                run_id="r1",
                agent_id="mock:test",
                passed=True,
                score=5.0,
                eval_type="string_match",
                category="board",
                difficulty="easy",
                sites=["alltime"],
            ),
            EvalResult(
                task_id=2,
                run_id="r1",
                agent_id="mock:test",
                passed=False,
                score=0.0,
                eval_type="sql_check",
                category="board",
                difficulty="hard",
                sites=["alltime"],
            ),
            EvalResult(
                task_id=3,
                run_id="r1",
                agent_id="mock:test",
                passed=True,
                score=4.0,
                eval_type="local_storage_check",
                category="timetable",
                difficulty="normal",
                sites=["alltime"],
            ),
        ]

        metrics = aggregate(results)

        assert metrics.total == 3
        assert metrics.passed == 2
        assert metrics.failed == 1
        assert abs(metrics.success_rate - 2 / 3) < 0.01
        assert metrics.mean_score == pytest.approx(3.0, abs=0.1)
        assert "board" in metrics.by_category
        assert "timetable" in metrics.by_category
        assert metrics.by_category["board"]["total"] == 2
        assert metrics.by_category["board"]["passed"] == 1

    # ------------------------------------------------------------------
    # ResultStore 테스트
    # ------------------------------------------------------------------

    @pytest.mark.asyncio
    async def test_result_store_save_and_load(self) -> None:
        """ResultStore에 저장 후 로드 시 동일한 결과가 반환된다."""
        from kab.reporting.store import ResultStore

        result = EvalResult(
            task_id=1001,
            run_id="test-run-99",
            agent_id="mock:test",
            passed=True,
            score=5.0,
            eval_type="string_match",
            detail={"must_contain": {"passed": True}},
            agent_answer="수강신청 안내",
            total_steps=3,
            total_tokens=300,
            total_cost=0.003,
            elapsed_seconds=12.5,
            category="board",
            difficulty="easy",
            sites=["alltime"],
        )

        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = str(Path(tmpdir) / "test.db")
            async with ResultStore(db_path) as store:
                await store.save(result)
                loaded = await store.load("test-run-99")

            assert len(loaded) == 1
            assert loaded[0].task_id == 1001
            assert loaded[0].passed is True
            assert loaded[0].agent_answer == "수강신청 안내"

    @pytest.mark.asyncio
    async def test_already_done(self) -> None:
        """already_done()이 올바르게 동작한다."""
        from kab.reporting.store import ResultStore

        result = EvalResult(
            task_id=2001,
            run_id="resume-run",
            agent_id="mock:test",
            passed=False,
            score=0.0,
            eval_type="local_storage_check",
            category="timetable",
            difficulty="normal",
            sites=["alltime"],
        )

        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = str(Path(tmpdir) / "test.db")
            async with ResultStore(db_path) as store:
                assert await store.already_done(2001, "resume-run") is False
                await store.save(result)
                assert await store.already_done(2001, "resume-run") is True
                assert await store.already_done(2001, "different-run") is False

    # ------------------------------------------------------------------
    # 대시보드/내보내기 테스트
    # ------------------------------------------------------------------

    def test_export_json(self) -> None:
        """JSON 내보내기가 올바르게 동작한다."""
        from kab.reporting.exporter import export_json

        results = [
            EvalResult(
                task_id=1,
                run_id="r1",
                agent_id="mock",
                passed=True,
                score=5.0,
                eval_type="string_match",
                category="board",
                difficulty="easy",
                sites=["alltime"],
            )
        ]
        metrics = aggregate(results)

        with tempfile.TemporaryDirectory() as tmpdir:
            out = str(Path(tmpdir) / "results.json")
            path = export_json(results, metrics, out)
            assert path.exists()
            data = json.loads(path.read_text(encoding="utf-8"))
            assert data["metrics"]["total"] == 1
            assert len(data["results"]) == 1

    def test_export_csv(self) -> None:
        """CSV 내보내기가 올바르게 동작한다."""
        from kab.reporting.exporter import export_csv

        results = [
            EvalResult(
                task_id=1,
                run_id="r1",
                agent_id="mock",
                passed=True,
                score=5.0,
                eval_type="string_match",
                category="board",
                difficulty="easy",
                sites=["alltime"],
            )
        ]

        with tempfile.TemporaryDirectory() as tmpdir:
            out = str(Path(tmpdir) / "results.csv")
            path = export_csv(results, out)
            assert path.exists()
            content = path.read_text(encoding="utf-8-sig")
            assert "task_id" in content
            assert "passed" in content

    def test_generate_dashboard(self) -> None:
        """HTML 대시보드 생성이 성공한다."""
        from kab.reporting.dashboard import generate_dashboard

        results = [
            EvalResult(
                task_id=1,
                run_id="r1",
                agent_id="claude:claude-sonnet-4-20250514",
                passed=True,
                score=5.0,
                eval_type="string_match",
                category="board",
                difficulty="easy",
                sites=["alltime"],
            )
        ]
        metrics = aggregate(results)

        with tempfile.TemporaryDirectory() as tmpdir:
            out = str(Path(tmpdir) / "dashboard.html")
            path = generate_dashboard(results, metrics, "r1", "claude:test", out)
            assert path.exists()
            html = path.read_text(encoding="utf-8")
            assert "KAB" in html
            assert "r1" in html
