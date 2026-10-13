"""태스크 스키마 및 로더 단위 테스트."""
from __future__ import annotations

import pytest

from kab.tasks.schema import (
    Evaluation,
    SetupDataItem,
    StringMatchAnswers,
    TaskDefinition,
)


# ------------------------------------------------------------------
# 실제 task_examples.json 로딩 테스트
# ------------------------------------------------------------------

class TestLoadRealTasks:
    """실제 task_examples.json의 모든 태스크를 로드하여 검증한다."""

    def test_load_all_tasks(self, sample_tasks_all: list[TaskDefinition]) -> None:
        """18개 태스크 전부 로딩 성공."""
        assert len(sample_tasks_all) >= 18, f"예상 18개 이상, 실제: {len(sample_tasks_all)}"

    def test_task_ids_unique(self, sample_tasks_all: list[TaskDefinition]) -> None:
        """task_id가 모두 고유하다."""
        ids = [t.task_id for t in sample_tasks_all]
        assert len(ids) == len(set(ids)), "task_id 중복 발견"

    def test_all_have_required_fields(self, sample_tasks_all: list[TaskDefinition]) -> None:
        """모든 태스크에 필수 필드가 있다."""
        for task in sample_tasks_all:
            assert task.task_id > 0
            assert task.intent
            assert task.sites
            assert task.start_url
            assert task.evaluation

    def test_eval_types_are_valid(self, sample_tasks_all: list[TaskDefinition]) -> None:
        """모든 evaluation.type이 허용된 값이다."""
        valid_types = {"string_match", "sql_check", "local_storage_check", "llm_judge", "state_assert"}
        for task in sample_tasks_all:
            assert task.evaluation.type in valid_types

    def test_difficulty_values(self, sample_tasks_all: list[TaskDefinition]) -> None:
        """모든 difficulty가 허용된 값이다."""
        valid_diffs = {"easy", "normal", "medium", "hard"}
        for task in sample_tasks_all:
            assert task.difficulty in valid_diffs

    def test_board_tasks_exist(self, sample_tasks_all: list[TaskDefinition]) -> None:
        """1xxx 게시판 태스크가 있다."""
        board_tasks = [t for t in sample_tasks_all if t.category == "course_platform"]
        assert len(board_tasks) >= 5

    def test_timetable_tasks_exist(self, sample_tasks_all: list[TaskDefinition]) -> None:
        """2xxx 시간표 태스크가 있다."""
        timetable_tasks = [t for t in sample_tasks_all if t.category == "shopping"]
        assert len(timetable_tasks) >= 10

    def test_setup_data_tasks(self, sample_tasks_all: list[TaskDefinition]) -> None:
        """setup_data가 있는 태스크 (2006, 2007, 2008)를 검증한다."""
        setup_tasks = {t.task_id: t for t in sample_tasks_all if t.requires_setup}
        assert 2006 in setup_tasks
        assert 2007 in setup_tasks
        assert 2008 in setup_tasks
        assert len(setup_tasks[2006].setup_data) > 0

    def test_image_tasks(self, sample_tasks_all: list[TaskDefinition]) -> None:
        """이미지가 필요한 태스크 (2002, 2006 등)를 확인한다."""
        img_tasks = [t for t in sample_tasks_all if t.requires_image]
        assert len(img_tasks) >= 5


# ------------------------------------------------------------------
# Evaluation 검증 테스트
# ------------------------------------------------------------------

class TestEvaluationValidation:
    """각 eval type별 필수 필드 누락 시 에러를 발생시켜야 한다."""

    def test_string_match_requires_reference_answers(self) -> None:
        """string_match에 reference_answers가 없으면 에러."""
        with pytest.raises(ValueError, match="reference_answers"):
            Evaluation(type="string_match")

    def test_sql_check_requires_sql_query(self) -> None:
        """sql_check에 sql_query가 없으면 에러."""
        with pytest.raises(ValueError, match="sql_query"):
            Evaluation(type="sql_check", expected_result="> 0")

    def test_sql_check_requires_expected_result(self) -> None:
        """sql_check에 expected_result가 없으면 에러."""
        with pytest.raises(ValueError, match="expected_result"):
            Evaluation(type="sql_check", sql_query="SELECT 1")

    def test_local_storage_check_requires_key(self) -> None:
        """local_storage_check에 key가 없으면 에러."""
        with pytest.raises(ValueError, match="key"):
            Evaluation(
                type="local_storage_check",
                eval_function="check_timetable('x', 'y')",
            )

    def test_local_storage_check_requires_eval_function(self) -> None:
        """local_storage_check에 eval_function이 없으면 에러."""
        with pytest.raises(ValueError, match="eval_function"):
            Evaluation(type="local_storage_check", key="my_timetable")

    def test_llm_judge_requires_criteria(self) -> None:
        """llm_judge에 criteria가 없으면 에러."""
        with pytest.raises(ValueError, match="criteria"):
            Evaluation(type="llm_judge")

    def test_valid_string_match(self) -> None:
        """유효한 string_match evaluation 생성."""
        e = Evaluation(
            type="string_match",
            reference_answers=StringMatchAnswers(
                must_contain=["수강신청"],
                fuzzy_match=["2026 수강신청 안내"],
            ),
        )
        assert e.type == "string_match"
        assert e.reference_answers is not None

    def test_valid_sql_check(self) -> None:
        """유효한 sql_check evaluation 생성."""
        e = Evaluation(
            type="sql_check",
            sql_query="SELECT count(*) FROM test",
            expected_result="> 0",
        )
        assert e.type == "sql_check"

    def test_valid_local_storage_check(self) -> None:
        """유효한 local_storage_check evaluation 생성."""
        e = Evaluation(
            type="local_storage_check",
            key="my_timetable",
            eval_function="check_timetable_empty()",
        )
        assert e.type == "local_storage_check"

    def test_valid_llm_judge(self) -> None:
        """유효한 llm_judge evaluation 생성."""
        e = Evaluation(type="llm_judge", criteria="The answer should be a club name.")
        assert e.type == "llm_judge"


# ------------------------------------------------------------------
# TaskDefinition 속성 테스트
# ------------------------------------------------------------------

class TestTaskProperties:
    """category, requires_image, requires_setup 속성을 검증한다."""

    def test_category_board(self, sample_task: TaskDefinition) -> None:
        """1001 → category = 'course_platform'."""
        assert sample_task.category == "course_platform"

    def test_category_timetable(self, sample_local_storage_task: TaskDefinition) -> None:
        """2001 → category = 'shopping'."""
        assert sample_local_storage_task.category == "shopping"

    def test_requires_image_false(self, sample_task: TaskDefinition) -> None:
        """이미지 경로 없으면 requires_image = False."""
        assert sample_task.requires_image is False

    def test_requires_image_true(self) -> None:
        """이미지 경로 있으면 requires_image = True."""
        task = TaskDefinition(
            task_id=2002,
            intent="시간표 사진을 보고 추가해줘.",
            sites=["alltime"],
            start_url="http://localhost:5173/timetable",
            require_login=False,
            difficulty="hard",
            image_path="task_data/images/target.png",
            evaluation=Evaluation(
                type="local_storage_check",
                key="my_timetable",
                eval_function="check_timetable_empty()",
            ),
        )
        assert task.requires_image is True

    def test_requires_setup_false(self, sample_task: TaskDefinition) -> None:
        """setup_data 없으면 requires_setup = False."""
        assert sample_task.requires_setup is False

    def test_requires_setup_true(self) -> None:
        """setup_data 있으면 requires_setup = True."""
        task = TaskDefinition(
            task_id=2006,
            intent="월요일 과목 삭제.",
            sites=["alltime"],
            start_url="http://localhost:5173/timetable",
            require_login=False,
            difficulty="medium",
            setup_data=[
                SetupDataItem(
                    id=1146,
                    course_name="물리약학",
                    time_info="월(09:00~11:50)",
                )
            ],
            evaluation=Evaluation(
                type="local_storage_check",
                key="my_timetable",
                eval_function="check_timetable_empty()",
            ),
        )
        assert task.requires_setup is True

    def test_extra_field_forbidden(self) -> None:
        """TaskDefinition에 알 수 없는 필드가 있으면 에러."""
        with pytest.raises(ValueError):
            TaskDefinition(
                task_id=9999,
                intent="테스트",
                sites=["alltime"],
                start_url="http://localhost/",
                require_login=False,
                difficulty="easy",
                evaluation=Evaluation(type="llm_judge", criteria="test"),
                unknown_field="이것은 허용되지 않는 필드",  # type: ignore
            )
