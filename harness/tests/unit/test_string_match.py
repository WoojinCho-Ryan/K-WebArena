"""string_match 평가기 단위 테스트."""
from __future__ import annotations

import pytest

from kab.eval.string_match import evaluate_string_match
from kab.tasks.schema import StringMatchAnswers


class TestMustContain:
    """must_contain 조건 테스트."""

    def test_must_contain_pass_single(self) -> None:
        """단일 must_contain 조건 통과."""
        answers = StringMatchAnswers(must_contain=["수강신청"])
        passed, detail = evaluate_string_match("2026-1학기 수강신청 안내", answers)
        assert passed is True
        assert detail["must_contain"]["passed"] is True
        assert detail["must_contain"]["missing"] == []

    def test_must_contain_pass_multiple(self) -> None:
        """여러 must_contain 조건 모두 포함 → 통과."""
        answers = StringMatchAnswers(must_contain=["수강신청", "2026"])
        passed, detail = evaluate_string_match("2026년 수강신청 일정 안내", answers)
        assert passed is True

    def test_must_contain_fail_missing(self) -> None:
        """must_contain 조건 불충족 → 실패."""
        answers = StringMatchAnswers(must_contain=["수강신청"])
        passed, detail = evaluate_string_match("강의 시간표 안내", answers)
        assert passed is False
        assert "수강신청" in detail["must_contain"]["missing"]

    def test_must_contain_fail_partial(self) -> None:
        """일부 must_contain만 포함 → 실패."""
        answers = StringMatchAnswers(must_contain=["수강신청", "공지"])
        passed, detail = evaluate_string_match("수강신청 안내", answers)
        assert passed is False
        assert "공지" in detail["must_contain"]["missing"]

    def test_must_contain_empty_list(self) -> None:
        """must_contain이 비어있으면 항상 통과 (fuzzy만 있을 때)."""
        answers = StringMatchAnswers(
            must_contain=[],
            fuzzy_match=["수강신청 안내"],
        )
        passed, _ = evaluate_string_match("수강신청 안내입니다", answers)
        assert passed is True


class TestFuzzyMatch:
    """fuzzy_match 조건 테스트."""

    def test_fuzzy_match_pass_exact(self) -> None:
        """완전 일치 → 통과."""
        answers = StringMatchAnswers(fuzzy_match=["2026-1학기 수강신청 안내"])
        passed, detail = evaluate_string_match("2026-1학기 수강신청 안내", answers)
        assert passed is True
        assert detail["fuzzy_match"]["best_ratio"] == 1.0

    def test_fuzzy_match_pass_similar(self) -> None:
        """임계값 이상 유사 → 통과."""
        answers = StringMatchAnswers(fuzzy_match=["2026-1학기 수강신청 안내"])
        # 약간 다른 표현
        passed, detail = evaluate_string_match("2026년 1학기 수강신청 안내", answers, fuzzy_threshold=0.7)
        assert passed is True

    def test_fuzzy_match_fail_different(self) -> None:
        """완전히 다른 텍스트 → 실패."""
        answers = StringMatchAnswers(fuzzy_match=["수강신청 안내"])
        passed, detail = evaluate_string_match("오늘 날씨가 맑습니다", answers, fuzzy_threshold=0.8)
        assert passed is False

    def test_fuzzy_match_picks_best_candidate(self) -> None:
        """여러 후보 중 가장 유사한 것을 선택한다."""
        answers = StringMatchAnswers(
            fuzzy_match=["전혀 다른 내용", "수강신청 안내"],
        )
        passed, detail = evaluate_string_match("수강신청 안내입니다", answers, fuzzy_threshold=0.7)
        assert passed is True
        assert detail["fuzzy_match"]["best_candidate"] == "수강신청 안내"

    def test_fuzzy_match_threshold_boundary(self) -> None:
        """정확히 임계값에서 통과/실패 경계를 확인한다."""
        answers = StringMatchAnswers(fuzzy_match=["abc"])
        passed_high, _ = evaluate_string_match("abc", answers, fuzzy_threshold=1.0)
        assert passed_high is True

        passed_low, _ = evaluate_string_match("xyz", answers, fuzzy_threshold=0.0)
        assert passed_low is True  # threshold=0이면 항상 통과


class TestCombined:
    """must_contain + fuzzy_match 동시 조건 테스트."""

    def test_both_pass(self) -> None:
        """둘 다 통과."""
        answers = StringMatchAnswers(
            must_contain=["수강신청"],
            fuzzy_match=["수강신청 안내"],
        )
        # 정확히 일치하는 문자열로 테스트 (퍼지 ratio = 1.0)
        passed, detail = evaluate_string_match("수강신청 안내", answers)
        assert passed is True

    def test_must_fail_fuzzy_pass(self) -> None:
        """must_contain 실패, fuzzy 통과 → 최종 실패."""
        answers = StringMatchAnswers(
            must_contain=["공지"],
            fuzzy_match=["수강신청 안내"],
        )
        passed, _ = evaluate_string_match("수강신청 안내", answers)
        assert passed is False

    def test_must_pass_overrides_fuzzy(self) -> None:
        """must_contain 통과 → fuzzy 결과와 무관하게 최종 성공."""
        answers = StringMatchAnswers(
            must_contain=["수강신청"],
            fuzzy_match=["완전히 다른 내용입니다"],
        )
        passed, _ = evaluate_string_match("수강신청", answers, fuzzy_threshold=0.9)
        assert passed is True
