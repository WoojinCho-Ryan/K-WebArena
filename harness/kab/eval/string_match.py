"""문자열 매칭 평가기.

판정 우선순위:
0. must_not_contain이 있으면 하나라도 포함될 시 즉시 실패.
1. must_contain이 있으면 모든 항목이 포함되어야 통과. 통과 시 최종 성공.
2. must_contain이 없거나 실패 시, fuzzy_match로 판정.
"""
from __future__ import annotations

import difflib
import re


def _normalize_numbers(s: str) -> str:
    """숫자 천단위 쉼표를 제거한다: '7,490원' → '7490원', '1,234,567' → '1234567'

    여러 자리 그룹(백만 이상)도 처리하기 위해 더 이상 치환되지 않을 때까지 반복한다.
    (단일 re.sub는 '1,234,567' → '1234,567'처럼 첫 그룹만 제거하는 버그가 있었다.)
    """
    prev = None
    while prev != s:
        prev = s
        s = re.sub(r'(\d),(\d{3})', r'\1\2', s)
    return s

from kab.tasks.schema import StringMatchAnswers

__all__ = ["evaluate_string_match"]

_DEFAULT_FUZZY_THRESHOLD = 0.8


def _check_must_contain(answer: str, must_contain: list[str]) -> tuple[bool, list[str]]:
    """must_contain 조건을 검사한다.

    모든 문자열이 answer에 포함되어야 통과한다.
    숫자 천단위 쉼표는 정규화 후 비교한다 (예: '7,490' == '7490').

    Args:
        answer: 에이전트 답변.
        must_contain: 반드시 포함되어야 하는 문자열 목록.

    Returns:
        (통과 여부, 포함되지 않은 문자열 목록).
    """
    norm_answer = _compact(answer)
    missing = [s for s in must_contain if _compact(s) not in norm_answer]
    return len(missing) == 0, missing


def _compact(s: str) -> str:
    """포함 판정용 정규화: 천단위 쉼표 제거 + 공백 전부 제거.

    '5만 원' vs '5만원', '99,000 원' vs '99,000원' 처럼 띄어쓰기만 다른 정답이
    떨어지던 문제(2026-10-06 확인, 본·신규 합쳐 10건)를 막는다. must_not_contain 에는
    쓰지 않는다 — 금지어 판정까지 느슨해지면 통과가 실패로 뒤집힐 수 있다.
    """
    return re.sub(r"\s+", "", _normalize_numbers(s))


def _check_fuzzy_match(
    answer: str,
    candidates: list[str],
    threshold: float,
) -> tuple[bool, float, str]:
    """fuzzy_match 조건을 검사한다.

    후보 중 하나라도 answer에 포함(substring)되거나 threshold 이상 유사도를 보이면 통과한다.

    Args:
        answer: 에이전트 답변.
        candidates: 퍼지 매칭 후보 문자열 목록.
        threshold: 유사도 임계값 (0.0~1.0).

    Returns:
        (통과 여부, 최고 유사도 점수, 최고 유사도 후보 문자열).
    """
    best_ratio = 0.0
    best_candidate = ""
    norm_answer = _normalize_numbers(answer)
    for candidate in candidates:
        norm_candidate = _normalize_numbers(candidate)
        # substring 포함 여부를 먼저 확인 (ratio=1.0으로 처리)
        if norm_candidate in norm_answer or _compact(candidate) in _compact(answer):
            return True, 1.0, candidate
        ratio = difflib.SequenceMatcher(None, norm_answer, norm_candidate).ratio()
        if ratio > best_ratio:
            best_ratio = ratio
            best_candidate = candidate

    return best_ratio >= threshold, best_ratio, best_candidate


def evaluate_string_match(
    agent_answer: str,
    reference_answers: StringMatchAnswers,
    fuzzy_threshold: float = _DEFAULT_FUZZY_THRESHOLD,
) -> tuple[bool, dict]:
    """string_match 평가를 수행한다.

    Args:
        agent_answer: 에이전트가 제출한 최종 답변.
        reference_answers: 기준 답안 (must_contain + fuzzy_match).
        fuzzy_threshold: 퍼지 유사도 임계값.

    Returns:
        (통과 여부, 상세 결과 dict).
    """
    detail: dict = {}
    passed_must = True
    passed_fuzzy = True

    # must_not_contain 검사 — 하나라도 포함되면 즉시 실패
    if reference_answers.must_not_contain:
        norm_answer = _normalize_numbers(agent_answer)
        found = [s for s in reference_answers.must_not_contain if _normalize_numbers(s) in norm_answer]
        detail["must_not_contain"] = {
            "forbidden": reference_answers.must_not_contain,
            "found": found,
            "passed": len(found) == 0,
        }
        if found:
            detail["passed"] = False
            return False, detail

    # must_contain 검사 — 통과하면 즉시 최종 성공
    if reference_answers.must_contain:
        ok, missing = _check_must_contain(agent_answer, reference_answers.must_contain)
        passed_must = ok
        detail["must_contain"] = {
            "required": reference_answers.must_contain,
            "missing": missing,
            "passed": ok,
        }
        if ok:
            detail["passed"] = True
            return True, detail

    # fuzzy_match 검사 — must_contain이 없거나 실패한 경우에만 사용
    if reference_answers.fuzzy_match:
        ok, best_ratio, best_candidate = _check_fuzzy_match(
            agent_answer, reference_answers.fuzzy_match, fuzzy_threshold
        )
        passed_fuzzy = ok
        detail["fuzzy_match"] = {
            "best_candidate": best_candidate,
            "best_ratio": round(best_ratio, 4),
            "threshold": fuzzy_threshold,
            "passed": ok,
        }

    passed = passed_must and passed_fuzzy
    detail["passed"] = passed
    return passed, detail
