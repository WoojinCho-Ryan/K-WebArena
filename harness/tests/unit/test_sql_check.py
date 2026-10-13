"""sql_check 평가기 단위 테스트."""
from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock

import pytest

from kab.eval.sql_check import evaluate_sql_check, parse_expected_result


class TestParseExpectedResult:
    """parse_expected_result() 함수 테스트."""

    def test_greater_than(self) -> None:
        op, val = parse_expected_result("> 0")
        assert op == ">"
        assert val == 0.0

    def test_greater_equal(self) -> None:
        op, val = parse_expected_result(">= 1")
        assert op == ">="
        assert val == 1.0

    def test_equal_double(self) -> None:
        op, val = parse_expected_result("== 5")
        assert op == "=="
        assert val == 5.0

    def test_equal_single(self) -> None:
        op, val = parse_expected_result("= 3")
        assert op == "="
        assert val == 3.0

    def test_not_equal(self) -> None:
        op, val = parse_expected_result("!= 0")
        assert op == "!="
        assert val == 0.0

    def test_less_than(self) -> None:
        op, val = parse_expected_result("< 10")
        assert op == "<"
        assert val == 10.0

    def test_less_equal(self) -> None:
        op, val = parse_expected_result("<= 100")
        assert op == "<="
        assert val == 100.0

    def test_with_spaces(self) -> None:
        """공백이 포함되어도 파싱 가능."""
        op, val = parse_expected_result("  >=  2  ")
        assert op == ">="
        assert val == 2.0

    def test_invalid_expression(self) -> None:
        """파싱 불가능한 표현식 → ValueError."""
        with pytest.raises(ValueError):
            parse_expected_result("count > 0")

    def test_decimal_value(self) -> None:
        """소수점 값도 파싱 가능."""
        op, val = parse_expected_result("> 0.5")
        assert val == 0.5


class TestEvaluateSqlCheck:
    """evaluate_sql_check() 함수 테스트 (목 DB 사용)."""

    def _make_db(self, query_result: list[dict]) -> MagicMock:
        """목 DBClient를 생성한다."""
        db = MagicMock()
        db.query = AsyncMock(return_value=query_result)
        return db

    @pytest.mark.asyncio
    async def test_pass_greater_than_zero(self) -> None:
        """쿼리 결과 1 > 0 → 통과."""
        db = self._make_db([{"count(*)": 1}])
        passed, detail = await evaluate_sql_check(db, "SELECT count(*) FROM test", "> 0")
        assert passed is True
        assert detail["actual_value"] == 1.0

    @pytest.mark.asyncio
    async def test_fail_greater_than_zero(self) -> None:
        """쿼리 결과 0 > 0 → 실패."""
        db = self._make_db([{"count(*)": 0}])
        passed, detail = await evaluate_sql_check(db, "SELECT count(*) FROM test", "> 0")
        assert passed is False

    @pytest.mark.asyncio
    async def test_pass_equal(self) -> None:
        """쿼리 결과 5 == 5 → 통과."""
        db = self._make_db([{"result": 5}])
        passed, _ = await evaluate_sql_check(db, "SELECT 5", "== 5")
        assert passed is True

    @pytest.mark.asyncio
    async def test_pass_greater_equal(self) -> None:
        """쿼리 결과 1 >= 1 → 통과."""
        db = self._make_db([{"count(*)": 1}])
        passed, _ = await evaluate_sql_check(db, "SELECT count(*) FROM test", ">= 1")
        assert passed is True

    @pytest.mark.asyncio
    async def test_empty_result(self) -> None:
        """쿼리 결과 없음 → 실패."""
        db = self._make_db([])
        passed, detail = await evaluate_sql_check(db, "SELECT count(*) FROM test", "> 0")
        assert passed is False
        assert "error" in detail

    @pytest.mark.asyncio
    async def test_db_error(self) -> None:
        """DB 오류 → 실패."""
        db = MagicMock()
        db.query = AsyncMock(side_effect=Exception("DB 연결 오류"))
        passed, detail = await evaluate_sql_check(db, "SELECT 1", "> 0")
        assert passed is False
        assert "error" in detail

    @pytest.mark.asyncio
    async def test_actual_value_in_detail(self) -> None:
        """detail에 actual_value, operator, expected_number가 포함된다."""
        db = self._make_db([{"count": 3}])
        passed, detail = await evaluate_sql_check(db, "SELECT 3", ">= 1")
        assert detail["actual_value"] == 3.0
        assert detail["operator"] == ">="
        assert detail["expected_number"] == 1.0
