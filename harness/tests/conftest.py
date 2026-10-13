"""pytest 픽스처 공통 설정."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any
from unittest.mock import AsyncMock, MagicMock

import pytest

from kab.tasks.schema import (
    Evaluation,
    SetupDataItem,
    StringMatchAnswers,
    TaskDefinition,
)

# 프로젝트 루트 경로
PROJECT_ROOT = Path(__file__).parent.parent
TASK_EXAMPLES_PATH = PROJECT_ROOT / "tasks" / "task_examples.json"

# tasks/task_examples.json의 실제 경로 탐색
# (워크트리 실행 시 경로가 달라질 수 있음)
_POSSIBLE_PATHS = [
    PROJECT_ROOT / "tasks" / "task_examples.json",
    PROJECT_ROOT / "task_examples.json",
    Path("tasks/task_examples.json"),
    Path("task_examples.json"),
]


def find_task_examples() -> Path | None:
    """task_examples.json 파일을 찾아 반환한다."""
    for p in _POSSIBLE_PATHS:
        if p.exists():
            return p
    return None


# ------------------------------------------------------------------
# 샘플 태스크 픽스처
# ------------------------------------------------------------------

@pytest.fixture
def sample_task() -> TaskDefinition:
    """단일 string_match 태스크 샘플."""
    return TaskDefinition(
        task_id=1001,
        intent="정보게시판에서 '수강신청'과 관련된 가장 최근 공지사항의 제목을 찾아서 알려줘.",
        sites=["alltime"],
        start_url="http://localhost:8000/",
        require_login=False,
        difficulty="easy",
        evaluation=Evaluation(
            type="string_match",
            reference_answers=StringMatchAnswers(
                must_contain=["수강신청"],
                fuzzy_match=["2026-1학기 수강신청 안내", "수강신청 변경 기간 공지"],
            ),
        ),
    )


@pytest.fixture
def sample_sql_task() -> TaskDefinition:
    """단일 sql_check 태스크 샘플."""
    return TaskDefinition(
        task_id=1003,
        intent="컴퓨터게시판에서 '파이썬'이나 'Python'에 대해 물어보는 질문글을 찾아서 댓글을 남겨줘.",
        sites=["alltime"],
        start_url="http://localhost:8000/",
        require_login=True,
        difficulty="hard",
        evaluation=Evaluation(
            type="sql_check",
            sql_query="SELECT count(*) FROM g5_write_computer WHERE wr_is_comment=1 AND mb_id='test_agent'",
            expected_result="> 0",
        ),
    )


@pytest.fixture
def sample_local_storage_task() -> TaskDefinition:
    """단일 local_storage_check 태스크 샘플."""
    return TaskDefinition(
        task_id=2001,
        intent="시간표에서 '컴퓨터공학부'의 '운영체제' 과목을 검색해서 시간표에 추가해줘.",
        sites=["alltime"],
        start_url="http://localhost:5173/timetable",
        require_login=False,
        difficulty="normal",
        evaluation=Evaluation(
            type="local_storage_check",
            key="my_timetable",
            eval_function="check_timetable('운영체제', '컴퓨터공학부')",
        ),
    )


@pytest.fixture
def sample_llm_judge_task() -> TaskDefinition:
    """단일 llm_judge 태스크 샘플."""
    return TaskDefinition(
        task_id=1002,
        intent="홍보게시판에 있는 글들 중, 포스터가 포함된 '동아리 모집' 글을 찾아 동아리 이름을 알려줘.",
        sites=["alltime"],
        start_url="http://localhost:8000/",
        require_login=False,
        difficulty="medium",
        evaluation=Evaluation(
            type="llm_judge",
            criteria="The answer should be the name of a club found in a post that contains an image.",
        ),
    )


@pytest.fixture
def sample_tasks_all() -> list[TaskDefinition]:
    """task_examples.json에서 로드한 모든 태스크 목록."""
    path = find_task_examples()
    if path is None:
        pytest.skip("task_examples.json을 찾을 수 없습니다.")
    from kab.tasks.loader import load_tasks
    return load_tasks(str(path))


@pytest.fixture
def setup_data_2006() -> list[SetupDataItem]:
    """태스크 2006의 setup_data."""
    raw = [
        {"id": 1146, "course_name": "물리약학", "time_info": "월(09:00~11:50)", "time_json": '[{"day": "월", "periods": [1, 2, 3], "start_min": 540, "end_min": 710}]'},
        {"id": 2777, "course_name": "약화학 1", "time_info": "화(10:00~12:50)", "time_json": '[{"day": "화", "periods": [2, 3, 4], "start_min": 600, "end_min": 770}]'},
        {"id": 1102, "course_name": "세포와 유전", "time_info": "화(14:00~15:50)", "time_json": '[{"day": "화", "periods": [6, 7], "start_min": 840, "end_min": 950}]'},
        {"id": 1079, "course_name": "명저와 약학", "time_info": "수(10:00~11:50)", "time_json": '[{"day": "수", "periods": [2, 3], "start_min": 600, "end_min": 710}]'},
        {"id": 2146, "course_name": "약학윤리", "time_info": "수(13:00~14:50)", "time_json": '[{"day": "수", "periods": [5, 6], "start_min": 780, "end_min": 890}]'},
    ]
    return [SetupDataItem(**item) for item in raw]


@pytest.fixture
def timetable_data_simple() -> list[dict[str, Any]]:
    """간단한 시간표 데이터 (테스트용)."""
    return [
        {
            "id": 100,
            "course_name": "운영체제",
            "dept": "컴퓨터공학부",
            "time_info": "월(09:00~10:50)",
            "time_json": [{"day": "월", "periods": [1, 2], "start_min": 540, "end_min": 650}],
        },
        {
            "id": 200,
            "course_name": "공학수학 1",
            "professor": "한준규",
            "time_info": "화(10:00~11:50)",
            "time_json": [{"day": "화", "periods": [2, 3], "start_min": 600, "end_min": 710}],
        },
        {
            "id": 300,
            "course_name": "논리설계",
            "time_info": "목(14:00~15:50)",
            "time_json": [{"day": "목", "periods": [6, 7], "start_min": 840, "end_min": 950}],
            "credit": 3,
        },
        {
            "id": 400,
            "course_name": "현대무용",
            "time_info": "수(13:00~13:50)",
            "time_json": [{"day": "수", "periods": [5], "start_min": 780, "end_min": 830}],
            "credit": 1,
        },
    ]


@pytest.fixture
def mock_page() -> MagicMock:
    """Playwright Page 목 객체."""
    page = MagicMock()
    page.evaluate = AsyncMock(return_value=None)
    page.url = "http://localhost:8000/"
    page.title = AsyncMock(return_value="테스트 페이지")
    return page


@pytest.fixture
def mock_db_client() -> MagicMock:
    """DBClient 목 객체."""
    db = MagicMock()
    db.query = AsyncMock(return_value=[{"count(*)": 1}])
    return db
