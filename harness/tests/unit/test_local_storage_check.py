"""local_storage_check 평가기 단위 테스트."""
from __future__ import annotations

import json
from unittest.mock import AsyncMock, MagicMock

import pytest

from kab.eval.local_storage_check import evaluate_local_storage, parse_eval_function


class TestParseEvalFunction:
    """parse_eval_function() 파싱 테스트."""

    def test_no_args(self) -> None:
        """인수 없는 함수 파싱."""
        func_name, args = parse_eval_function("check_timetable_empty()")
        assert func_name == "check_timetable_empty"
        assert args == []

    def test_single_string_arg(self) -> None:
        """문자열 인수 1개 파싱."""
        func_name, args = parse_eval_function("check_timetable_with_day('논리설계', '목')")
        assert func_name == "check_timetable_with_day"
        assert args == ["논리설계", "목"]

    def test_string_and_int_arg(self) -> None:
        """문자열 + 정수 인수 파싱."""
        func_name, args = parse_eval_function("check_timetable_with_credit('현대무용', 1)")
        assert func_name == "check_timetable_with_credit"
        assert args == ["현대무용", 1]

    def test_list_arg(self) -> None:
        """리스트 인수 파싱."""
        func_name, args = parse_eval_function(
            "check_timetable_all(['운영체제', '공학수학 1', '논리설계'])"
        )
        assert func_name == "check_timetable_all"
        assert args == [["운영체제", "공학수학 1", "논리설계"]]

    def test_deletion_pattern(self) -> None:
        """check_timetable_after_deletion 패턴 파싱."""
        func_name, args = parse_eval_function(
            "check_timetable_after_deletion('물리약학', ['약화학 1', '세포와 유전'])"
        )
        assert func_name == "check_timetable_after_deletion"
        assert args[0] == "물리약학"
        assert args[1] == ["약화학 1", "세포와 유전"]

    def test_product_cart_pattern(self) -> None:
        """check_product_in_cart_with_option 패턴 파싱."""
        func_name, args = parse_eval_function(
            "check_product_in_cart_with_option('모니터', '블랙')"
        )
        assert func_name == "check_product_in_cart_with_option"
        assert args == ["모니터", "블랙"]

    def test_task_2006_eval_function(self) -> None:
        """실제 task 2006의 eval_function 파싱."""
        expr = "check_timetable_after_deletion('물리약학', ['약화학 1', '세포와 유전', '명저와 약학', '약학윤리', '해부학', '예술속의 약학', '생화학 1', '약용식물학'])"
        func_name, args = parse_eval_function(expr)
        assert func_name == "check_timetable_after_deletion"
        assert args[0] == "물리약학"
        assert len(args[1]) == 8

    def test_task_2002_eval_function(self) -> None:
        """실제 task 2002의 eval_function 파싱."""
        expr = "check_timetable_all(['수묵화의 기초', '건축설계스튜디오 3-1', '건축디자인이론 1', '건축과 사회', '건축재료계획'])"
        func_name, args = parse_eval_function(expr)
        assert func_name == "check_timetable_all"
        assert len(args[0]) == 5

    def test_invalid_expression(self) -> None:
        """파싱 불가능한 표현식 → ValueError."""
        with pytest.raises(ValueError):
            parse_eval_function("not_a_function_call")

    def test_invalid_args(self) -> None:
        """인수 파싱 실패 → ValueError."""
        with pytest.raises(ValueError):
            parse_eval_function("check_timetable({invalid: json})")


class TestDispatchFunctionMapping:
    """함수명 → 실제 함수 매핑 테스트."""

    def _make_page_with_data(self, data: list) -> MagicMock:
        """localStorage 데이터가 있는 목 page를 생성한다."""
        page = MagicMock()
        payload = json.dumps(json.dumps(data, ensure_ascii=False))  # 이중 직렬화
        page.evaluate = AsyncMock(return_value=json.dumps(data, ensure_ascii=False))
        return page

    @pytest.mark.asyncio
    async def test_dispatch_check_timetable_empty(self) -> None:
        """check_timetable_empty 함수로 디스패치된다."""
        page = MagicMock()
        page.evaluate = AsyncMock(return_value=json.dumps([]))
        passed, detail = await evaluate_local_storage(page, "my_timetable", "check_timetable_empty()")
        assert passed is True

    @pytest.mark.asyncio
    async def test_dispatch_check_timetable_empty_not_empty(self) -> None:
        """비어있지 않은 시간표로 check_timetable_empty → 실패."""
        data = [{"id": 1, "course_name": "운영체제", "dept": "컴퓨터공학부"}]
        page = MagicMock()
        page.evaluate = AsyncMock(return_value=json.dumps(data))
        passed, _ = await evaluate_local_storage(page, "my_timetable", "check_timetable_empty()")
        assert passed is False

    @pytest.mark.asyncio
    async def test_dispatch_check_timetable(self) -> None:
        """check_timetable 함수로 디스패치된다."""
        data = [{"id": 100, "course_name": "운영체제", "dept": "컴퓨터공학부"}]
        page = MagicMock()
        page.evaluate = AsyncMock(return_value=json.dumps(data))
        passed, _ = await evaluate_local_storage(
            page, "my_timetable", "check_timetable('운영체제', '컴퓨터공학부')"
        )
        assert passed is True

    @pytest.mark.asyncio
    async def test_dispatch_unknown_function(self) -> None:
        """알 수 없는 함수명 → 실패 + error 메시지."""
        data = []
        page = MagicMock()
        page.evaluate = AsyncMock(return_value=json.dumps(data))
        passed, detail = await evaluate_local_storage(
            page, "my_timetable", "unknown_function()"
        )
        assert passed is False
        assert "error" in detail

    @pytest.mark.asyncio
    async def test_key_not_found(self) -> None:
        """localStorage 키 없음 → 실패."""
        page = MagicMock()
        page.evaluate = AsyncMock(return_value=None)
        passed, detail = await evaluate_local_storage(
            page, "my_timetable", "check_timetable_empty()"
        )
        assert passed is False
        assert "error" in detail

    @pytest.mark.asyncio
    async def test_dispatch_check_timetable_all(self) -> None:
        """check_timetable_all 함수로 디스패치된다."""
        data = [
            {"id": 1, "course_name": "운영체제", "dept": "컴퓨터공학부"},
            {"id": 2, "course_name": "공학수학 1", "professor": "한준규"},
        ]
        page = MagicMock()
        page.evaluate = AsyncMock(return_value=json.dumps(data))
        passed, _ = await evaluate_local_storage(
            page, "my_timetable", "check_timetable_all(['운영체제', '공학수학 1'])"
        )
        assert passed is True

    @pytest.mark.asyncio
    async def test_real_task_2001_pattern(self) -> None:
        """task 2001의 eval_function 패턴."""
        data = [{"id": 100, "course_name": "운영체제", "dept": "컴퓨터공학부"}]
        page = MagicMock()
        page.evaluate = AsyncMock(return_value=json.dumps(data))
        passed, _ = await evaluate_local_storage(
            page, "my_timetable", "check_timetable('운영체제', '컴퓨터공학부')"
        )
        assert passed is True

    @pytest.mark.asyncio
    async def test_real_task_2007_pattern(self) -> None:
        """task 2007의 eval_function 패턴 (모든 과목 삭제)."""
        page = MagicMock()
        page.evaluate = AsyncMock(return_value=json.dumps([]))
        passed, _ = await evaluate_local_storage(
            page, "my_timetable", "check_timetable_empty()"
        )
        assert passed is True
