"""SQL 결과 검증 평가기.

DB 쿼리 결과의 첫 번째 행 첫 번째 열 값을 숫자로 파싱하여
expected_result 표현식과 비교한다.
"""
from __future__ import annotations

import operator
import re
from typing import Any

import structlog

from kab.env.db_client import DBClient

__all__ = ["evaluate_sql_check", "parse_expected_result"]

log = structlog.get_logger(__name__)

# "> 0", ">= 1", "== 5", "!= 0", "< 10" 등의 표현식
_EXPECTED_RE = re.compile(r"([><=!]+)\s*(\d+(?:\.\d+)?)")

_OPERATOR_MAP: dict[str, Any] = {
    ">": operator.gt,
    ">=": operator.ge,
    "<": operator.lt,
    "<=": operator.le,
    "==": operator.eq,
    "=": operator.eq,
    "!=": operator.ne,
}


def parse_expected_result(expression: str) -> tuple[str, float]:
    """expected_result 표현식을 파싱한다.

    Args:
        expression: "> 0", ">= 1", "== 5" 형태의 문자열.

    Returns:
        (연산자 문자열, 비교 대상 숫자) 튜플.

    Raises:
        ValueError: 표현식을 파싱할 수 없을 때.
    """
    m = _EXPECTED_RE.match(expression.strip())
    if not m:
        raise ValueError(f"expected_result 파싱 실패: {expression!r}")
    op_str = m.group(1)
    value = float(m.group(2))
    if op_str not in _OPERATOR_MAP:
        raise ValueError(f"지원하지 않는 연산자: {op_str!r}")
    return op_str, value


async def evaluate_sql_check(
    db_client: DBClient,
    sql_query: str,
    expected_result: str,
    params: dict[str, Any] | None = None,
) -> tuple[bool, dict]:
    """sql_check 평가를 수행한다.

    Args:
        db_client: DBClient 인스턴스.
        sql_query: 실행할 SQL 쿼리.
        expected_result: 기대 결과 표현식 (e.g. '> 0').
        params: SQL named 파라미터 딕셔너리.

    Returns:
        (통과 여부, 상세 결과 dict).
    """
    detail: dict = {
        "sql_query": sql_query,
        "expected": expected_result,
        "actual_value": None,
        "passed": False,
    }

    try:
        rows = await db_client.query(sql_query, params or {})
    except Exception as exc:
        log.error("SQL 쿼리 실행 실패", error=str(exc))
        detail["error"] = str(exc)
        return False, detail

    # 첫 번째 행, 첫 번째 컬럼 값 추출
    if not rows:
        detail["error"] = "쿼리 결과가 없습니다."
        return False, detail

    first_row = rows[0]
    first_value = next(iter(first_row.values()))

    try:
        actual = float(first_value)
    except (TypeError, ValueError):
        detail["error"] = f"숫자 변환 실패: {first_value!r}"
        return False, detail

    detail["actual_value"] = actual

    try:
        op_str, expected_num = parse_expected_result(expected_result)
    except ValueError as exc:
        detail["error"] = str(exc)
        return False, detail

    op_fn = _OPERATOR_MAP[op_str]
    passed = bool(op_fn(actual, expected_num))
    detail["passed"] = passed
    detail["operator"] = op_str
    detail["expected_number"] = expected_num

    return passed, detail
