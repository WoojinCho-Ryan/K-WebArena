"""timetable_checks 7개 함수 단위 테스트."""
from __future__ import annotations

from typing import Any

import pytest

from kab.eval.timetable_checks import (
    check_product_in_cart_with_option,
    check_timetable,
    check_timetable_after_deletion,
    check_timetable_all,
    check_timetable_empty,
    check_timetable_with_credit,
    check_timetable_with_day,
)


# ------------------------------------------------------------------
# 공통 테스트 데이터
# ------------------------------------------------------------------

@pytest.fixture
def timetable() -> list[dict[str, Any]]:
    """테스트용 시간표 데이터."""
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
            "dept": "전자공학부",
            "time_info": "목(14:00~15:50)",
            "time_json": [{"day": "목", "periods": [6, 7], "start_min": 840, "end_min": 950}],
            "credit": 3,
        },
        {
            "id": 400,
            "course_name": "현대무용",
            "dept": "예술학부",
            "time_info": "수(13:00~13:50)",
            "time_json": [{"day": "수", "periods": [5], "start_min": 780, "end_min": 830}],
            "credit": 1,
        },
        {
            "id": 500,
            "course_name": "물리약학",
            "dept": "약학부",
            "time_info": "월(09:00~11:50)",
            "time_json": [{"day": "월", "periods": [1, 2, 3], "start_min": 540, "end_min": 710}],
            "credit": 3,
        },
    ]


# ------------------------------------------------------------------
# check_timetable 테스트
# ------------------------------------------------------------------

class TestCheckTimetable:
    def test_pass_by_dept(self, timetable: list[dict]) -> None:
        """과목명 + 학과로 검색 통과."""
        assert check_timetable(timetable, "운영체제", "컴퓨터공학부") is True

    def test_pass_by_professor(self, timetable: list[dict]) -> None:
        """과목명 + 교수명으로 검색 통과."""
        assert check_timetable(timetable, "공학수학 1", "한준규") is True

    def test_fail_wrong_dept(self, timetable: list[dict]) -> None:
        """과목은 있지만 학과가 다름 → 실패."""
        assert check_timetable(timetable, "운영체제", "전자공학부") is False

    def test_fail_course_not_found(self, timetable: list[dict]) -> None:
        """없는 과목 → 실패."""
        assert check_timetable(timetable, "인공지능", "컴퓨터공학부") is False

    def test_pass_with_spaces_in_name(self, timetable: list[dict]) -> None:
        """과목명에 공백이 포함된 경우 정규화 후 비교."""
        # 공백을 제거하면 동일한 이름
        assert check_timetable(timetable, "공학 수학 1", "한준규") is True

    def test_pass_partial_dept_match(self, timetable: list[dict]) -> None:
        """학과명이 부분적으로 일치해도 통과."""
        assert check_timetable(timetable, "운영체제", "컴퓨터") is True


# ------------------------------------------------------------------
# check_timetable_all 테스트
# ------------------------------------------------------------------

class TestCheckTimetableAll:
    def test_all_present(self, timetable: list[dict]) -> None:
        """모든 과목이 있음 → 통과."""
        courses = ["운영체제", "공학수학 1", "논리설계"]
        assert check_timetable_all(timetable, courses) is True

    def test_one_missing(self, timetable: list[dict]) -> None:
        """하나라도 없으면 실패."""
        courses = ["운영체제", "미적분학"]
        assert check_timetable_all(timetable, courses) is False

    def test_empty_list(self, timetable: list[dict]) -> None:
        """빈 목록 → 통과 (vacuous truth)."""
        assert check_timetable_all(timetable, []) is True

    def test_all_from_2002(self, timetable: list[dict]) -> None:
        """task 2002의 과목 목록 구조를 테스트한다."""
        # 실제 데이터의 일부만 테스트
        courses = ["운영체제", "현대무용"]
        assert check_timetable_all(timetable, courses) is True


# ------------------------------------------------------------------
# check_timetable_with_day 테스트
# ------------------------------------------------------------------

class TestCheckTimetableWithDay:
    def test_pass_correct_day(self, timetable: list[dict]) -> None:
        """과목이 해당 요일에 있음 → 통과."""
        assert check_timetable_with_day(timetable, "운영체제", "월") is True

    def test_fail_wrong_day(self, timetable: list[dict]) -> None:
        """과목은 있지만 요일이 다름 → 실패."""
        assert check_timetable_with_day(timetable, "운영체제", "화") is False

    def test_fail_course_not_found(self, timetable: list[dict]) -> None:
        """없는 과목 → 실패."""
        assert check_timetable_with_day(timetable, "없는과목", "월") is False

    def test_thursday_class(self, timetable: list[dict]) -> None:
        """목요일 과목 확인."""
        assert check_timetable_with_day(timetable, "논리설계", "목") is True

    def test_task_2009_pattern(self, timetable: list[dict]) -> None:
        """논리설계 목요일 분반."""
        assert check_timetable_with_day(timetable, "논리설계", "목") is True
        assert check_timetable_with_day(timetable, "논리설계", "월") is False


# ------------------------------------------------------------------
# check_timetable_with_credit 테스트
# ------------------------------------------------------------------

class TestCheckTimetableWithCredit:
    def test_pass_correct_credit(self, timetable: list[dict]) -> None:
        """학점 일치 → 통과."""
        assert check_timetable_with_credit(timetable, "현대무용", 1) is True

    def test_pass_three_credit(self, timetable: list[dict]) -> None:
        """3학점 확인."""
        assert check_timetable_with_credit(timetable, "논리설계", 3) is True

    def test_fail_wrong_credit(self, timetable: list[dict]) -> None:
        """학점 불일치 → 실패."""
        assert check_timetable_with_credit(timetable, "현대무용", 3) is False

    def test_fail_no_credit_field(self, timetable: list[dict]) -> None:
        """credit 필드 없는 과목 → 실패."""
        assert check_timetable_with_credit(timetable, "운영체제", 3) is False

    def test_fail_course_not_found(self, timetable: list[dict]) -> None:
        """없는 과목 → 실패."""
        assert check_timetable_with_credit(timetable, "없는과목", 3) is False


# ------------------------------------------------------------------
# check_timetable_after_deletion 테스트
# ------------------------------------------------------------------

class TestCheckTimetableAfterDeletion:
    def test_pass_correct_deletion(self, timetable: list[dict]) -> None:
        """삭제된 과목 없음, 나머지 모두 있음 → 통과."""
        # timetable에 없는 과목이 "삭제됨"으로 간주
        deleted = "미적분학"  # 원래 없는 과목
        remaining = ["운영체제", "공학수학 1"]
        assert check_timetable_after_deletion(timetable, deleted, remaining) is True

    def test_fail_deleted_still_exists(self, timetable: list[dict]) -> None:
        """삭제해야 할 과목이 아직 있음 → 실패."""
        deleted = "물리약학"  # timetable에 있는 과목
        remaining = ["운영체제", "공학수학 1"]
        assert check_timetable_after_deletion(timetable, deleted, remaining) is False

    def test_fail_remaining_missing(self, timetable: list[dict]) -> None:
        """나머지 과목 중 일부 없음 → 실패."""
        deleted = "미적분학"
        remaining = ["운영체제", "없는과목"]
        assert check_timetable_after_deletion(timetable, deleted, remaining) is False

    def test_task_2006_pattern(self, timetable: list[dict]) -> None:
        """월요일 과목(물리약학) 삭제 확인."""
        # timetable에서 물리약학 제거 후 테스트
        data_without_monday = [t for t in timetable if t["course_name"] != "물리약학"]
        remaining = ["운영체제", "공학수학 1", "논리설계"]
        assert check_timetable_after_deletion(data_without_monday, "물리약학", remaining) is True


# ------------------------------------------------------------------
# check_timetable_empty 테스트
# ------------------------------------------------------------------

class TestCheckTimetableEmpty:
    def test_empty(self) -> None:
        """빈 시간표 → 통과."""
        assert check_timetable_empty([]) is True

    def test_not_empty(self, timetable: list[dict]) -> None:
        """비어있지 않은 시간표 → 실패."""
        assert check_timetable_empty(timetable) is False

    def test_single_item(self) -> None:
        """항목 1개 → 실패."""
        data = [{"id": 1, "course_name": "테스트"}]
        assert check_timetable_empty(data) is False


# ------------------------------------------------------------------
# check_product_in_cart_with_option 테스트
# ------------------------------------------------------------------

class TestCheckProductInCartWithOption:
    @pytest.fixture
    def cart_data(self) -> list[dict[str, Any]]:
        return [
            {
                "id": 1,
                "name": "삼성 모니터 27인치",
                "color": "블랙",
                "quantity": 1,
                "price": 350000,
            },
            {
                "id": 2,
                "name": "LG 키보드",
                "selectedOption": "화이트",
                "quantity": 1,
            },
        ]

    def test_pass_product_and_option(self, cart_data: list[dict]) -> None:
        """상품명과 옵션 모두 일치 → 통과."""
        assert check_product_in_cart_with_option(cart_data, "모니터", "블랙") is True

    def test_fail_wrong_option(self, cart_data: list[dict]) -> None:
        """상품은 맞지만 옵션 불일치 → 실패."""
        assert check_product_in_cart_with_option(cart_data, "모니터", "화이트") is False

    def test_fail_product_not_found(self, cart_data: list[dict]) -> None:
        """없는 상품 → 실패."""
        assert check_product_in_cart_with_option(cart_data, "마우스", "블랙") is False

    def test_pass_partial_name(self, cart_data: list[dict]) -> None:
        """부분 상품명으로도 검색 가능."""
        assert check_product_in_cart_with_option(cart_data, "삼성", "블랙") is True

    def test_empty_cart(self) -> None:
        """빈 장바구니 → 실패."""
        assert check_product_in_cart_with_option([], "모니터", "블랙") is False
