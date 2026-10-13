"""state_assert 평가기 (gov24 등 서버 사이드 상태 기록형 사이트).

에이전트가 태스크를 수행한 뒤, state_endpoint를 GET해 받은 JSON에서
jsonpath_match의 모든 (path, 기대값) 쌍이 일치하는지 확인한다.

reset(초기화)는 에이전트 실행 전에 이뤄져야 하므로 여기서 하지 않고
env.manager에서 수행한다. 이 모듈은 수행 후 상태 대조만 담당한다.

의존성 없이 gov24 태스크가 사용하는 제한된 JSONPath 문법만 지원한다:
  - `$`                        루트
  - `.field`                   객체 접근 (한글 키 포함)
  - `[-1:]` / `[n:]` / 슬라이스  배열의 마지막 원소를 취함
  - `[n]`                      인덱스 접근
  - `[?(@.key=='value')]`      배열을 필터링 (가장 최근 일치 원소를 취함)
"""
from __future__ import annotations

import re
from typing import Any

import httpx
import structlog

__all__ = ["evaluate_state_assert", "resolve_jsonpath"]

log = structlog.get_logger(__name__)

_MISSING = object()

_FILTER_RE = re.compile(r"""\?\(\s*@\.(?P<key>[^=\s]+)\s*==\s*['"](?P<val>[^'"]*)['"]\s*\)""")


def _tokenize(path: str) -> list[tuple[str, str]]:
    """JSONPath 문자열을 (종류, 값) 토큰 목록으로 분해한다."""
    if not path.startswith("$"):
        raise ValueError(f"JSONPath는 '$'로 시작해야 합니다: {path!r}")
    s = path[1:]
    tokens: list[tuple[str, str]] = []
    i = 0
    while i < len(s):
        ch = s[i]
        if ch == ".":
            i += 1
            j = i
            while j < len(s) and s[j] not in ".[":
                j += 1
            if j > i:
                tokens.append(("field", s[i:j]))
            i = j
        elif ch == "[":
            j = s.index("]", i)
            tokens.append(("bracket", s[i + 1 : j]))
            i = j + 1
        else:
            i += 1
    return tokens


def resolve_jsonpath(root: Any, path: str) -> Any:
    """지원 문법 범위에서 path를 평가한다. 경로가 없으면 _MISSING을 반환한다."""
    node = root
    for kind, val in _tokenize(path):
        if node is _MISSING or node is None:
            return _MISSING
        if kind == "field":
            if isinstance(node, dict) and val in node:
                node = node[val]
            else:
                return _MISSING
        else:  # bracket
            v = val.strip()
            m = _FILTER_RE.match(v)
            if m:
                if not isinstance(node, list):
                    return _MISSING
                key, target = m.group("key"), m.group("val")
                matches = [x for x in node if isinstance(x, dict) and str(x.get(key)) == target]
                if not matches:
                    return _MISSING
                node = matches[-1]  # 가장 최근 일치
            elif ":" in v:  # 슬라이스 → 마지막 원소
                if not isinstance(node, list) or not node:
                    return _MISSING
                node = node[-1]
            else:  # 인덱스
                try:
                    idx = int(v)
                except ValueError:
                    return _MISSING
                if not isinstance(node, list) or not (-len(node) <= idx < len(node)):
                    return _MISSING
                node = node[idx]
    return node


def _values_equal(actual: Any, expected: Any) -> bool:
    if actual is _MISSING:
        return False
    if actual == expected:
        return True
    # 문자열 비교는 공백 차이를 관대하게 처리
    if isinstance(actual, str) and isinstance(expected, str):
        return actual.strip() == expected.strip()
    return False


async def evaluate_state_assert(
    state_endpoint: str,
    jsonpath_match: dict[str, Any],
    *,
    timeout: float = 30.0,
) -> tuple[bool, dict]:
    """state_endpoint를 GET해 jsonpath_match를 모두 만족하는지 검증한다."""
    detail: dict = {"state_endpoint": state_endpoint, "checks": []}

    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            resp = await client.get(state_endpoint)
        if resp.status_code != 200:
            detail["error"] = f"state 조회 실패: HTTP {resp.status_code}"
            return False, detail
        state = resp.json()
    except Exception as exc:
        detail["error"] = f"state 조회 오류: {exc}"
        return False, detail

    all_ok = True
    for path, expected in jsonpath_match.items():
        try:
            actual = resolve_jsonpath(state, path)
        except Exception as exc:
            actual = _MISSING
            log.warning("jsonpath 평가 오류", path=path, error=str(exc))
        ok = _values_equal(actual, expected)
        detail["checks"].append(
            {
                "path": path,
                "expected": expected,
                "actual": None if actual is _MISSING else actual,
                "passed": ok,
            }
        )
        all_ok = all_ok and ok

    detail["passed"] = all_ok
    return all_ok, detail
