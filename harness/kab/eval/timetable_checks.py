"""시간표 localStorage 데이터 검증 함수 모음.

task_examples.json의 local_storage_check 평가에서 사용하는 7가지 검증 함수를 구현한다.
한국어 과목명은 공백/특수문자 정규화 후 비교한다.
"""
from __future__ import annotations

import re
from typing import Any

__all__ = [
    "check_timetable",
    "check_timetable_all",
    "check_timetable_with_day",
    "check_timetable_with_credit",
    "check_timetable_any_with_credit",
    "check_timetable_after_deletion",
    "check_timetable_empty",
    "check_product_in_cart_with_option",
    "check_product_in_cart_with_options",
    "check_cart",
    "check_nmap_favorites",
    "check_smartstore_audit",
    "check_karrot_audit",
    "normalize_text",
]

# 비교 시 제거할 문자 (공백, 특수문자)
_NORMALIZE_RE = re.compile(r"[\s\-_·•()（）\[\]【】]")


def normalize_text(text: str) -> str:
    """한국어 텍스트를 정규화한다 (공백·특수문자 제거, 소문자화).

    Args:
        text: 원본 문자열.

    Returns:
        정규화된 문자열.
    """
    return _NORMALIZE_RE.sub("", text).lower()


def _contains_course(data: list[dict], course_name: str) -> dict | None:
    """data에서 course_name과 일치하는 항목을 찾아 반환한다.

    정규화된 텍스트 비교를 사용한다.
    """
    normalized_target = normalize_text(course_name)
    for item in data:
        name = item.get("course_name", "")
        if normalize_text(name) == normalized_target:
            return item
    return None


def check_timetable(
    data: list[dict[str, Any]],
    course_name: str,
    dept_or_prof: str,
) -> bool:
    """과목명과 학과/교수명으로 시간표 항목을 확인한다.

    Args:
        data: localStorage에서 파싱된 시간표 항목 목록.
        course_name: 확인할 과목명.
        dept_or_prof: 학과명 또는 교수명.

    Returns:
        해당 과목이 시간표에 있으면 True.
    """
    item = _contains_course(data, course_name)
    if item is None:
        return False

    norm_target = normalize_text(dept_or_prof)
    # dept, professor, prof, instructor 등 다양한 필드명 시도
    candidate_fields = ["dept", "department", "professor", "prof", "instructor", "time_info"]
    for field in candidate_fields:
        value = item.get(field, "")
        if value and norm_target in normalize_text(str(value)):
            return True

    # 모든 값을 통합해서 검색
    all_values = " ".join(str(v) for v in item.values() if v)
    return norm_target in normalize_text(all_values)


def check_timetable_all(
    data: list[dict[str, Any]],
    course_names: list[str],
) -> bool:
    """여러 과목이 모두 시간표에 있는지 확인한다.

    Args:
        data: localStorage에서 파싱된 시간표 항목 목록.
        course_names: 확인할 과목명 목록.

    Returns:
        모든 과목이 시간표에 있으면 True.
    """
    return all(_contains_course(data, name) is not None for name in course_names)


def check_timetable_with_day(
    data: list[dict[str, Any]],
    course_name: str,
    day: str,
) -> bool:
    """과목이 특정 요일에 있는지 확인한다.

    Args:
        data: localStorage에서 파싱된 시간표 항목 목록.
        course_name: 확인할 과목명.
        day: 요일 문자 (e.g. '월', '화', '목').

    Returns:
        해당 과목이 지정한 요일에 있으면 True.
    """
    item = _contains_course(data, course_name)
    if item is None:
        return False

    # time_json에서 day 필드 확인
    time_json = item.get("time_json", [])
    if isinstance(time_json, list):
        for slot in time_json:
            if isinstance(slot, dict) and slot.get("day") == day:
                return True

    # time_info 문자열에서 요일 문자 확인
    time_info = str(item.get("time_info", ""))
    return day in time_info


def check_timetable_with_credit(
    data: list[dict[str, Any]],
    course_name: str,
    credit: int,
) -> bool:
    """과목의 학점이 일치하는지 확인한다.

    Args:
        data: localStorage에서 파싱된 시간표 항목 목록.
        course_name: 확인할 과목명.
        credit: 기대 학점.

    Returns:
        과목이 있고 학점이 일치하면 True.
    """
    item = _contains_course(data, course_name)
    if item is None:
        return False

    for field in ["credit", "credits", "학점", "point"]:
        value = item.get(field)
        if value is not None:
            try:
                return int(value) == credit
            except (TypeError, ValueError):
                continue

    return False


def check_timetable_any_with_credit(
    data: list[dict[str, Any]],
    credit: int,
) -> bool:
    """시간표에 특정 학점의 과목이 하나 이상 있는지 확인한다.

    Args:
        data: localStorage에서 파싱된 시간표 항목 목록.
        credit: 기대 학점.

    Returns:
        해당 학점 과목이 하나 이상 있으면 True.
    """
    for item in data:
        for field in ["credit", "credits", "학점", "point"]:
            value = item.get(field)
            if value is not None:
                try:
                    if int(value) == credit:
                        return True
                except (TypeError, ValueError):
                    continue
    return False


def check_timetable_after_deletion(
    data: list[dict[str, Any]],
    deleted: str,
    remaining: list[str],
) -> bool:
    """특정 과목이 삭제되고 나머지 과목들은 남아있는지 확인한다.

    Args:
        data: localStorage에서 파싱된 시간표 항목 목록.
        deleted: 삭제되어야 하는 과목명.
        remaining: 남아있어야 하는 과목명 목록.

    Returns:
        삭제 과목이 없고 나머지 과목이 모두 있으면 True.
    """
    # 삭제된 과목이 없어야 함
    if _contains_course(data, deleted) is not None:
        return False

    # 나머지 과목이 모두 있어야 함
    return check_timetable_all(data, remaining)


def check_timetable_empty(data: list[dict[str, Any]]) -> bool:
    """시간표가 비어있는지 확인한다.

    Args:
        data: localStorage에서 파싱된 시간표 항목 목록.

    Returns:
        시간표가 비어있으면 True.
    """
    return len(data) == 0


def check_product_in_cart_with_option(
    data: list[dict[str, Any]],
    product: str,
    option: str,
) -> bool:
    """장바구니에 특정 상품과 옵션이 있는지 확인한다.

    Args:
        data: localStorage cartState에서 파싱된 장바구니 항목 목록.
        product: 확인할 상품명.
        option: 확인할 옵션 (e.g. '블랙').

    Returns:
        해당 상품과 옵션이 장바구니에 있으면 True.
    """
    norm_product = normalize_text(product)
    norm_option = normalize_text(option)

    for item in data:
        # 상품명 확인 (name, title, product_name 등)
        product_matched = False
        for field in ["name", "title", "product_name", "productName"]:
            value = item.get(field, "")
            if value and norm_product in normalize_text(str(value)):
                product_matched = True
                break

        if not product_matched:
            # product 필드 내 중첩 title 확인
            nested = item.get("product", {})
            if isinstance(nested, dict):
                for field in ["title", "name"]:
                    value = nested.get(field, "")
                    if value and norm_product in normalize_text(str(value)):
                        product_matched = True
                        break

        if not product_matched:
            continue

        # 옵션 확인 (option, color, selected_option 등)
        all_values = " ".join(str(v) for v in item.values() if v)
        if norm_option in normalize_text(all_values):
            return True

    return False


def check_product_in_cart_with_options(
    data: list[dict[str, Any]],
    product: str,
    *options: str,
) -> bool:
    """장바구니에 특정 상품과 여러 옵션이 모두 있는지 확인한다.

    Args:
        data: localStorage cartState에서 파싱된 장바구니 항목 목록.
        product: 확인할 상품명.
        *options: 확인할 옵션들 (e.g. '블랙', '슬림 디자인').

    Returns:
        해당 상품과 모든 옵션이 동일 항목에 있으면 True.
    """
    norm_product = normalize_text(product)
    norm_options = [normalize_text(o) for o in options]

    for item in data:
        product_matched = False
        for field in ["name", "title", "product_name", "productName"]:
            value = item.get(field, "")
            if value and norm_product in normalize_text(str(value)):
                product_matched = True
                break

        if not product_matched:
            nested = item.get("product", {})
            if isinstance(nested, dict):
                for field in ["title", "name"]:
                    value = nested.get(field, "")
                    if value and norm_product in normalize_text(str(value)):
                        product_matched = True
                        break

        if not product_matched:
            continue

        all_values = " ".join(str(v) for v in item.values() if v)
        norm_all = normalize_text(all_values)
        if all(opt in norm_all for opt in norm_options):
            return True

    return False


def _smartstore_find_product(products: list[dict[str, Any]], spec: dict[str, Any]) -> dict[str, Any] | None:
    title = spec.get("title")
    title_contains = spec.get("title_contains")
    title_prefix = spec.get("title_prefix")

    for product in products:
        product_title = str(product.get("title", ""))
        if title and product_title != title:
            continue
        if title_contains and normalize_text(str(title_contains)) not in normalize_text(product_title):
            continue
        if title_prefix and not product_title.startswith(str(title_prefix)):
            continue
        return product
    return None


def _smartstore_select_products(products: list[dict[str, Any]], spec: dict[str, Any]) -> list[dict[str, Any]]:
    selected: list[dict[str, Any]] = []
    for product in products:
        product_title = str(product.get("title", ""))
        if "title" in spec and product_title != spec["title"]:
            continue
        if "title_contains" in spec and normalize_text(str(spec["title_contains"])) not in normalize_text(product_title):
            continue
        if "title_prefix" in spec and not product_title.startswith(str(spec["title_prefix"])):
            continue
        for field in ["saleStatus", "displayStatus", "category1", "category2", "category3", "category4", "brand", "manufacturer"]:
            if field in spec and product.get(field) != spec[field]:
                break
        else:
            selected.append(product)
    return selected


def _smartstore_match_product(product: dict[str, Any], spec: dict[str, Any]) -> bool:
    product_title = str(product.get("title", ""))
    if "title_equals" in spec and product_title != spec["title_equals"]:
        return False
    if "title_prefix" in spec and not product_title.startswith(str(spec["title_prefix"])):
        return False
    if "title_suffix" in spec and not product_title.endswith(str(spec["title_suffix"])):
        return False
    if "title_contains" in spec and normalize_text(str(spec["title_contains"])) not in normalize_text(product_title):
        return False

    if "price" in spec and int(product.get("price", -1)) != int(spec["price"]):
        return False
    for field in [
        "saleStatus",
        "displayStatus",
        "brand",
        "manufacturer",
        "category1",
        "category2",
        "category3",
        "category4",
        "discountAmount",
        "discountEndDate",
    ]:
        if field in spec and product.get(field) != spec[field]:
            return False

    option_details = product.get("optionDetails", []) or []
    option_values = {str(option.get("value", "")) for option in option_details}
    if "summary_contains" in spec and normalize_text(str(spec["summary_contains"])) not in normalize_text(str(product.get("summaryText", ""))):
        return False
    if "description_contains" in spec and normalize_text(str(spec["description_contains"])) not in normalize_text(str(product.get("descriptionHtml", ""))):
        return False
    if "summary_or_description_contains" in spec:
        token = normalize_text(str(spec["summary_or_description_contains"]))
        summary = normalize_text(str(product.get("summaryText", "")))
        description = normalize_text(str(product.get("descriptionHtml", "")))
        if token not in summary and token not in description:
            return False

    for expected in spec.get("option_includes", []):
        if expected not in option_values:
            return False
    for forbidden in spec.get("option_excludes", []):
        if forbidden in option_values:
            return False

    option_stock = spec.get("option_stock", {})
    for value, expected_stock in option_stock.items():
        matched = next((option for option in option_details if option.get("value") == value), None)
        if matched is None or int(matched.get("stock", -1)) != int(expected_stock):
            return False

    option_status = spec.get("option_status", {})
    for value, expected_status in option_status.items():
        matched = next((option for option in option_details if option.get("value") == value), None)
        if matched is None or matched.get("status") != expected_status:
            return False

    option_price = spec.get("option_price", {})
    for value, expected_price in option_price.items():
        matched = next((option for option in option_details if option.get("value") == value), None)
        if matched is None or int(matched.get("additionalPrice", -1)) != int(expected_price):
            return False

    if "reply_contains" in spec:
        # Reserved for inquiry specs; product specs ignore it.
        return False

    return True


def check_cart(
    data: list[dict[str, Any]],
    spec: dict[str, Any],
) -> bool:
    """네이버 쇼핑 cartState(장바구니) 상태를 검증한다.

    cartState의 각 항목은 {product, selectedColor, selectedStorage, quantity} 구조.
    옵션은 selectedColor 또는 selectedStorage 중 하나에 저장되므로 둘을 합쳐서 대조한다.

    spec = {
      "items": [ {"name": 상품명(부분일치), "option": 옵션(선택), "qty": 수량(선택)}, ... ],
      "total": 총 결제금액(선택, 배송비 제외 Σ가격×수량),
      "exact_count": 장바구니 라인 수(선택, 초과 담기 방지),
    }
    모든 기대 항목이 장바구니에 존재하고(옵션·수량 일치), 지정 시 total/exact_count도 맞으면 True.
    """
    if not isinstance(data, list):
        return False

    if "exact_count" in spec and len(data) != int(spec["exact_count"]):
        return False

    for item in spec.get("items", []):
        name = normalize_text(str(item.get("name", "")))
        matched = None
        for ci in data:
            product = ci.get("product", {})
            title = product.get("title", "") if isinstance(product, dict) else ""
            if name and name not in normalize_text(str(title)):
                continue
            # 옵션: "option"(단일) 또는 "options"(리스트, 색상+용량 등 모두 일치해야 함)
            opts = item.get("options")
            if opts is None and item.get("option") not in (None, ""):
                opts = [item["option"]]
            if opts:
                opt_vals = normalize_text(
                    f"{ci.get('selectedColor', '')} {ci.get('selectedStorage', '')}"
                )
                if not all(normalize_text(str(o)) in opt_vals for o in opts):
                    continue
            qty = item.get("qty")
            if qty is not None and int(ci.get("quantity", -1)) != int(qty):
                continue
            matched = ci
            break
        if matched is None:
            return False

    if spec.get("total") is not None:
        total = 0
        for ci in data:
            product = ci.get("product", {})
            price = product.get("price", 0) if isinstance(product, dict) else 0
            total += int(price or 0) * int(ci.get("quantity", 0) or 0)
        if total != int(spec["total"]):
            return False

    return True


def check_nmap_favorites(
    data: list[dict[str, Any]],
    expected_names: list[str],
    exact_count: int | None = None,
) -> bool:
    """네이버 지도 즐겨찾기 스냅샷에 기대 장소들이 정확히 들어 있는지 확인한다."""
    if not isinstance(data, list):
        return False

    favorite_names = {str(item.get("name", "")) for item in data}
    if exact_count is not None and len(data) != int(exact_count):
        return False
    return all(name in favorite_names for name in expected_names)


def check_smartstore_audit(
    data: dict[str, Any],
    spec: dict[str, Any],
) -> bool:
    """스마트스토어 audit state에서 상품/문의 변경 결과를 검증한다."""
    if not isinstance(data, dict):
        return False

    products = data.get("products", []) or []
    inquiries = data.get("inquiries", []) or []

    for product_spec in spec.get("products", []):
        product = _smartstore_find_product(products, product_spec)
        if product is None or not _smartstore_match_product(product, product_spec):
            return False

    for group_spec in spec.get("product_groups", []):
        selected = _smartstore_select_products(products, group_spec.get("select", {}))
        if "exact_count" in group_spec and len(selected) != int(group_spec["exact_count"]):
            return False
        if "min_count" in group_spec and len(selected) < int(group_spec["min_count"]):
            return False
        if not selected:
            return False
        for product in selected:
            if not _smartstore_match_product(product, group_spec.get("expect", {})):
                return False

    for inquiry_spec in spec.get("inquiries", []):
        inquiry_id = inquiry_spec.get("inquiry_id")
        matched = next((item for item in inquiries if item.get("inquiry_id") == inquiry_id), None)
        if matched is None:
            return False
        if "status" in inquiry_spec and matched.get("status") != inquiry_spec["status"]:
            return False
        if "reply_contains" in inquiry_spec:
            reply = str(matched.get("reply", ""))
            if normalize_text(str(inquiry_spec["reply_contains"])) not in normalize_text(reply):
                return False
        if "reply_all_contains" in inquiry_spec:
            reply = str(matched.get("reply", ""))
            normalized_reply = normalize_text(reply)
            for token in inquiry_spec["reply_all_contains"]:
                if normalize_text(str(token)) not in normalized_reply:
                    return False

    return True


def check_karrot_audit(
    data: dict[str, Any],
    spec: dict[str, Any],
) -> bool:
    """당근마켓 audit state에서 생성/채팅/신고 액션을 검증한다."""
    if not isinstance(data, dict):
        return False

    for created_spec in spec.get("created_products", []):
        matched = next(
            (
                item
                for item in data.get("createdProducts", [])
                if item.get("title") == created_spec.get("title")
                and item.get("category") == created_spec.get("category")
                and int(item.get("price", -1)) == int(created_spec.get("price", -1))
            ),
            None,
        )
        if matched is None:
            return False

    for message_spec in spec.get("sent_messages", []):
        matched = next(
            (
                item
                for item in data.get("sentMessages", [])
                if (
                    ("product_title" not in message_spec or item.get("productTitle") == message_spec.get("product_title"))
                    and ("type" not in message_spec or item.get("type") == message_spec.get("type"))
                    and (
                        ("text" in message_spec and item.get("text") == message_spec.get("text"))
                        or ("text_contains" in message_spec and normalize_text(str(message_spec["text_contains"])) in normalize_text(str(item.get("text", ""))))
                    )
                )
            ),
            None,
        )
        if matched is None:
            return False

    for report_spec in spec.get("reports", []):
        matched = next(
            (
                item
                for item in data.get("reports", [])
                if item.get("productTitle") == report_spec.get("product_title")
            ),
            None,
        )
        if matched is None:
            return False

    for like_spec in spec.get("liked_products", []):
        target = like_spec.get("product_title")
        norm_target = normalize_text(str(target)) if target is not None else None
        matched = next(
            (
                item
                for item in data.get("likedProducts", [])
                if (
                    item.get("productTitle") == target
                    or (
                        norm_target is not None
                        and norm_target in normalize_text(str(item.get("productTitle", "")))
                    )
                )
            ),
            None,
        )
        if matched is None:
            return False

    for review_spec in spec.get("written_reviews", []):
        norm_name = normalize_text(str(review_spec.get("reviewee_name", "")))
        matched = next(
            (
                item
                for item in data.get("writtenReviews", [])
                if normalize_text(str(item.get("revieweeName", ""))) == norm_name
                and ("score" not in review_spec or int(item.get("score", -1)) == int(review_spec["score"]))
                and (
                    "text_contains" not in review_spec
                    or normalize_text(str(review_spec["text_contains"])) in normalize_text(str(item.get("text", "")))
                )
            ),
            None,
        )
        if matched is None:
            return False

    return True
