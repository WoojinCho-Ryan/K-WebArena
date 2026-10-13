"""localStorage 기반 평가기.

eval_function 문자열을 안전하게 파싱하여 timetable_checks 함수를 실행한다.
eval()/exec()는 사용하지 않고 ast.literal_eval + dict lookup으로 구현한다.
"""
from __future__ import annotations

import ast
import json
import re
from typing import Any, Callable

import structlog
from playwright.async_api import Page

from kab.eval.timetable_checks import (
    check_karrot_audit,
    check_nmap_favorites,
    check_product_in_cart_with_option,
    check_product_in_cart_with_options,
    check_cart,
    check_smartstore_audit,
    check_timetable,
    check_timetable_after_deletion,
    check_timetable_all,
    check_timetable_any_with_credit,
    check_timetable_empty,
    check_timetable_with_credit,
    check_timetable_with_day,
)

__all__ = ["evaluate_local_storage", "parse_eval_function"]

log = structlog.get_logger(__name__)

# 지원하는 eval_function 이름 → 실제 함수 매핑
_FUNCTION_REGISTRY: dict[str, Callable] = {
    "check_timetable": check_timetable,
    "check_timetable_all": check_timetable_all,
    "check_timetable_with_day": check_timetable_with_day,
    "check_timetable_with_credit": check_timetable_with_credit,
    "check_timetable_any_with_credit": check_timetable_any_with_credit,
    "check_timetable_after_deletion": check_timetable_after_deletion,
    "check_timetable_empty": check_timetable_empty,
    "check_product_in_cart_with_option": check_product_in_cart_with_option,
    "check_product_in_cart_with_options": check_product_in_cart_with_options,
    "check_cart": check_cart,
    "check_nmap_favorites": check_nmap_favorites,
    "check_smartstore_audit": check_smartstore_audit,
    "check_karrot_audit": check_karrot_audit,
}

# 함수 호출 파싱 정규식: 함수명(인자들)
_CALL_RE = re.compile(r"^(\w+)\((.*)\)$", re.DOTALL)


def parse_eval_function(eval_function: str) -> tuple[str, list[Any]]:
    """eval_function 문자열을 파싱하여 함수명과 인수 목록을 반환한다.

    ast.literal_eval을 사용하여 안전하게 인수를 파싱한다.
    eval()/exec()는 절대 사용하지 않는다.

    Args:
        eval_function: 파싱할 함수 호출 문자열
            (e.g. "check_timetable('운영체제', '컴퓨터공학부')").

    Returns:
        (함수명, 인수 목록) 튜플.

    Raises:
        ValueError: 파싱에 실패했을 때.
    """
    func_str = eval_function.strip()
    m = _CALL_RE.match(func_str)
    if not m:
        raise ValueError(f"eval_function 파싱 실패: {func_str!r}")

    func_name = m.group(1)
    args_str = m.group(2).strip()

    if not args_str:
        return func_name, []

    # 인수 목록을 안전하게 파싱: 튜플로 감싸서 ast.literal_eval 사용
    try:
        parsed = ast.literal_eval(f"({args_str},)")
        args = list(parsed)
    except (ValueError, SyntaxError) as exc:
        raise ValueError(
            f"eval_function 인수 파싱 실패: {args_str!r}\n원인: {exc}"
        ) from exc

    return func_name, args


async def evaluate_local_storage(
    page: Page,
    key: str,
    eval_function: str,
) -> tuple[bool, dict]:
    """localStorage 데이터를 추출하고 eval_function으로 검증한다.

    Args:
        page: Playwright Page 인스턴스.
        key: localStorage 키 (e.g. 'my_timetable').
        eval_function: 검증 함수 호출 문자열.

    Returns:
        (통과 여부, 상세 결과 dict).
    """
    detail: dict = {
        "key": key,
        "eval_function": eval_function,
        "passed": False,
    }

    # localStorage 값 추출
    try:
        raw = await page.evaluate(f"localStorage.getItem({json.dumps(key)})")
    except Exception as exc:
        detail["error"] = f"localStorage 접근 실패: {exc}"
        return False, detail

    if raw is None:
        detail["error"] = f"localStorage 키 없음: {key!r}"
        return False, detail

    # JSON 파싱
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        # raw 자체가 문자열일 때 한 번 더 파싱 시도
        try:
            data = json.loads(json.loads(raw))
        except Exception as exc:
            detail["error"] = f"JSON 파싱 실패: {exc}"
            detail["raw_preview"] = str(raw)[:200]
            return False, detail

    detail["data_count"] = len(data) if isinstance(data, list) else 1

    # eval_function 파싱
    try:
        func_name, args = parse_eval_function(eval_function)
    except ValueError as exc:
        detail["error"] = str(exc)
        return False, detail

    # 함수 조회
    func = _FUNCTION_REGISTRY.get(func_name)
    if func is None:
        detail["error"] = f"알 수 없는 평가 함수: {func_name!r}"
        return False, detail

    # 함수 실행
    try:
        result = func(data, *args)
        passed = bool(result)
    except Exception as exc:
        detail["error"] = f"평가 함수 실행 오류: {exc}"
        return False, detail

    detail["passed"] = passed
    return passed, detail
