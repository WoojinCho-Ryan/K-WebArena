"""Playwright 기반 비동기 브라우저 환경.

BrowserEnv는 Playwright Chromium을 래핑하여 에이전트가 사용할
관찰(Observation)과 액션(Action) 인터페이스를 제공한다.
"""
from __future__ import annotations

import asyncio
import json
import re
from typing import TYPE_CHECKING, Any

import structlog
from playwright.async_api import (
    Browser,
    BrowserContext,
    Page,
    Playwright,
    async_playwright,
)

from kab.agents.action import (
    Action,
    ClickAction,
    GotoAction,
    KeyAction,
    ScrollAction,
    SelectAction,
    StopAction,
    TypeAction,
)
from kab.agents.observation import Observation
from kab.config import EnvConfig

if TYPE_CHECKING:
    pass

__all__ = ["BrowserEnv"]

log = structlog.get_logger(__name__)

# 접근성 트리에서 제외할 역할
_SKIP_ROLES = frozenset({"none", "presentation", "generic"})
# DOM 정제 시 제거할 태그
_REMOVE_TAGS = re.compile(
    r"<(script|style|noscript|svg|path|meta|link)[^>]*>.*?</\1>",
    re.DOTALL | re.IGNORECASE,
)
# 연속 공백 정리
_WHITESPACE = re.compile(r"\s{3,}")

_MAX_DOM_CHARS = 50_000  # DOM 최대 문자 수


def _ax_node_to_text(node: dict[str, Any], depth: int = 0) -> str:
    """접근성 트리 노드를 들여쓰기된 텍스트로 변환한다."""
    role = node.get("role", "")
    name = node.get("name", "")
    value = node.get("value", "")
    bid = node.get("nodeId", "")

    if role in _SKIP_ROLES and not name:
        parts = []
        for child in node.get("children", []):
            parts.append(_ax_node_to_text(child, depth))
        return "\n".join(p for p in parts if p)

    indent = "  " * depth
    label_parts = [f"[{bid}]"] if bid else []
    label_parts.append(f"<{role}>")
    if name:
        label_parts.append(f'"{name}"')
    if value:
        label_parts.append(f"= {value!r}")

    line = indent + " ".join(label_parts)
    child_lines = []
    for child in node.get("children", []):
        child_text = _ax_node_to_text(child, depth + 1)
        if child_text:
            child_lines.append(child_text)

    if child_lines:
        return line + "\n" + "\n".join(child_lines)
    return line


class BrowserEnv:
    """Playwright Chromium 비동기 브라우저 환경.

    Args:
        config: EnvConfig 인스턴스.
    """

    def __init__(self, config: EnvConfig) -> None:
        self._config = config
        self._playwright: Playwright | None = None
        self._browser: Browser | None = None
        self._context: BrowserContext | None = None
        self._page: Page | None = None

    # ------------------------------------------------------------------
    # 초기화 / 종료
    # ------------------------------------------------------------------

    async def init_browser(self) -> None:
        """Playwright Chromium 브라우저를 초기화한다."""
        self._playwright = await async_playwright().start()
        self._browser = await self._playwright.chromium.launch(
            headless=self._config.headless,
            slow_mo=self._config.slow_mo,
            args=["--disable-dev-shm-usage", "--no-sandbox"],
        )
        self._context = await self._browser.new_context(
            viewport={
                "width": self._config.viewport_width,
                "height": self._config.viewport_height,
            },
            locale="ko-KR",
            timezone_id="Asia/Seoul",
        )
        self._page = await self._context.new_page()

        # native browser dialog 즉시 수락 (alltime-mock은 커스텀 모달 사용으로 여기 안 들어옴)
        async def _handle_dialog(dialog: Any) -> None:
            log.debug("native 다이얼로그 자동 수락", type=dialog.type, message=dialog.message)
            await dialog.accept()

        self._page.on("dialog", _handle_dialog)

        log.info(
            "브라우저 초기화 완료",
            headless=self._config.headless,
            viewport=f"{self._config.viewport_width}x{self._config.viewport_height}",
        )

    async def close(self) -> None:
        """브라우저와 Playwright를 종료한다."""
        for obj, method in [
            (self._page, "close"),
            (self._context, "close"),
            (self._browser, "close"),
            (self._playwright, "stop"),
        ]:
            if obj is None:
                continue
            try:
                await asyncio.wait_for(getattr(obj, method)(), timeout=10.0)
            except Exception:
                pass
        log.info("브라우저 종료")

    @property
    def page(self) -> Page:
        """현재 Page 객체를 반환한다."""
        if self._page is None:
            raise RuntimeError("브라우저가 초기화되지 않았습니다. init_browser()를 먼저 호출하세요.")
        return self._page

    # ------------------------------------------------------------------
    # 탐색
    # ------------------------------------------------------------------

    async def goto(self, url: str, timeout: int = 30_000) -> None:
        """지정한 URL로 이동한다.

        domcontentloaded 후 networkidle을 추가로 대기하여
        React/Vue 등 SPA의 초기 AJAX 데이터 로딩까지 처리한다.
        networkidle 대기 실패는 무시한다(지속적인 네트워크 활동이 있는 앱 대응).
        """
        await self.page.goto(url, wait_until="domcontentloaded", timeout=timeout)
        try:
            await self.page.wait_for_load_state("networkidle", timeout=5_000)
        except Exception:
            pass  # 타임아웃 또는 지속적인 네트워크 활동 → 무시
        log.debug("페이지 이동", url=url)

    # ------------------------------------------------------------------
    # 관찰
    # ------------------------------------------------------------------

    async def get_observation(self, modes: list[str]) -> Observation:
        """지정한 모드에 따라 브라우저 상태를 관찰한다.

        Args:
            modes: 관찰 모드 목록 ('screenshot', 'axtree', 'dom').

        Returns:
            Observation 인스턴스.
        """
        screenshot: bytes | None = None
        axtree: str | None = None
        dom: str | None = None
        url = self.page.url
        try:
            title = await self.page.title()
        except Exception:
            # SPA 클라이언트 라우팅 중 실행 컨텍스트가 막 교체된 경우 한 번만 재시도.
            # (예: 카테고리 필터 클릭 직후 관찰을 캡처하는 타이밍에 겹치는 경우)
            await self.page.wait_for_timeout(300)
            try:
                title = await self.page.title()
            except Exception as exc:
                log.warning("page.title() 재시도 실패", error=str(exc))
                title = ""

        try:
            if "screenshot" in modes:
                screenshot = await self.page.screenshot(full_page=False)

            if "axtree" in modes:
                axtree = await self._get_axtree()

            if "dom" in modes:
                content = await self.page.content()
                content = _REMOVE_TAGS.sub("", content)
                content = _WHITESPACE.sub(" ", content)
                dom = content[:_MAX_DOM_CHARS]

        except Exception as exc:
            log.warning("관찰 중 오류 발생", error=str(exc))
            return Observation(url=url, title=title, error=str(exc))

        return Observation(
            screenshot=screenshot,
            axtree=axtree,
            dom=dom,
            url=url,
            title=title,
        )

    async def _get_review_modal_text(self) -> str:
        """리뷰 모달이 열려 있으면 강의평 내용을 텍스트로 반환한다."""
        try:
            return await self.page.evaluate("""() => {
                const modal = document.querySelector('.review-modal');
                if (!modal) return '';
                const header = modal.querySelector('h3');
                const title = header ? header.textContent.trim() : '';
                const items = modal.querySelectorAll('.review-item');
                const reviews = Array.from(items).map((item, i) => {
                    const textEl = item.querySelector('.review-text');
                    const semEl = item.querySelector('.review-semester');
                    const tags = Array.from(item.querySelectorAll('.review-tag'))
                        .map(t => t.textContent.trim()).join(', ');
                    const parts = [];
                    if (semEl) parts.push(semEl.textContent.trim());
                    if (tags) parts.push('태그: ' + tags);
                    if (textEl) parts.push(textEl.textContent.trim());
                    return '[리뷰 ' + (i+1) + '] ' + parts.join(' | ');
                }).join('\\n');
                if (!reviews) return '';
                return (title ? '[강의평: ' + title + ']\\n' : '[강의평]\\n') + reviews;
            }""")
        except Exception:
            return ""

    def _append_modal_text(self, base: str | None, modal_text: str) -> str | None:
        """base 텍스트에 모달 내용을 이어붙이되, 모달 내용이 잘리지 않도록 base를 먼저 자른다."""
        if not modal_text:
            return (base or "")[:_MAX_DOM_CHARS] or None
        suffix = "\n\n" + modal_text
        available = _MAX_DOM_CHARS - len(suffix)
        return (base or "")[:max(0, available)] + suffix

    async def _get_axtree(self) -> str | None:
        """접근성 트리를 텍스트로 반환한다.

        Playwright 버전에 따라 API를 자동 선택한다:
        - 최신 (1.44+): page.aria_snapshot() → YAML 문자열 반환
        - 구버전: page.accessibility.snapshot() → dict 반환 후 변환
        """
        modal_text = await self._get_review_modal_text()

        # 방법 1: 최신 Playwright — aria_snapshot() (1.44+)
        if hasattr(self.page, "aria_snapshot"):
            try:
                result = await self.page.aria_snapshot()
                return self._append_modal_text(result, modal_text)
            except Exception as exc:
                log.debug("aria_snapshot 실패, fallback 시도", error=str(exc))

        # 방법 2: 구버전 Playwright — accessibility.snapshot()
        if hasattr(self.page, "accessibility"):
            try:
                snapshot = await self.page.accessibility.snapshot(interesting_only=False)
                if snapshot:
                    return self._append_modal_text(_ax_node_to_text(snapshot), modal_text)
            except Exception as exc:
                log.debug("accessibility.snapshot 실패", error=str(exc))

        # 방법 3: 최후 수단 — DOM에서 대략적인 텍스트 추출
        try:
            text = await self.page.evaluate("""() => {
                const els = document.querySelectorAll(
                    'a, button, input, select, textarea, [role], h1, h2, h3, label, th, td'
                );
                return Array.from(els).slice(0, 300).map(el => {
                    const tag = el.tagName.toLowerCase();
                    const ariaLabel = el.getAttribute('aria-label') || '';
                    const text = el.textContent?.trim().replace(/\\s+/g, ' ') || '';
                    const id = el.id ? ` id="${el.id}"` : '';
                    const name = el.getAttribute('name') ? ` name="${el.getAttribute('name')}"` : '';
                    const cls = el.className ? ` class="${el.className}"` : '';
                    // aria-label이 있으면 bid로 aria-label 사용 가능
                    if (ariaLabel) {
                        return `<${tag}${id}${name} aria-label="${ariaLabel}"> ${text}`.slice(0, 160);
                    }
                    // id 또는 name이 있으면 표시
                    if (id || name) {
                        return `<${tag}${id}${name}${cls}> ${text}`.slice(0, 160);
                    }
                    // class만 있어도 표시 (btn-search 같은 경우)
                    if (cls && text) {
                        return `<${tag}${cls}> ${text}`.slice(0, 120);
                    }
                    if (text) {
                        return `<${tag}> ${text}`.slice(0, 100);
                    }
                    return '';
                }).filter(Boolean).join('\\n');
            }""")
            return self._append_modal_text(str(text) if text else None, modal_text)
        except Exception as exc:
            log.warning("axtree 모든 방법 실패", error=str(exc))
            return self._append_modal_text(None, modal_text) or None

    # ------------------------------------------------------------------
    # 액션 실행
    # ------------------------------------------------------------------

    async def execute_action(self, action: Action) -> None:
        """에이전트 액션을 브라우저에서 실행한다."""
        if isinstance(action, ClickAction):
            await self._execute_click(action)
        elif isinstance(action, TypeAction):
            await self._execute_type(action)
        elif isinstance(action, SelectAction):
            await self._execute_select(action)
        elif isinstance(action, ScrollAction):
            await self._execute_scroll(action)
        elif isinstance(action, KeyAction):
            await self.page.keyboard.press(action.key)
        elif isinstance(action, GotoAction):
            await self.goto(action.url)
        elif isinstance(action, StopAction):
            log.debug("StopAction — 브라우저 조작 없음")
        else:
            raise ValueError(f"알 수 없는 액션 타입: {type(action)}")

    async def _resolve_locator(self, bid: str, tag_hint: str = "*"):
        """bid를 Playwright Locator로 변환한다.

        다음 순서로 요소를 탐색한다:
        1. CSS 셀렉터 형태 (#id, .class, [attr], > 등)
        2. Playwright aria_snapshot ref (e123)
        3. HTML id 형태 (공백 없는 영숫자/하이픈/언더스코어)
        4. aria-label 속성값
        5. 버튼 role + name (get_by_role)
        6. 텍스트 내용 (get_by_text)
        7. label (get_by_label)

        Args:
            bid: 에이전트가 제공한 요소 식별자.
            tag_hint: 요소 태그 힌트 (예: "select"). 기본값은 "*".

        Returns:
            매칭된 Playwright Locator.
        """
        page = self.page

        # 1) CSS 셀렉터 형태: #id, .class, [attr], > 등으로 시작하는 경우
        if re.match(r"^[#.\[]", bid) or ">" in bid or "~" in bid:
            return page.locator(bid)

        # 2) Playwright aria_snapshot ref 형태: e123
        if re.fullmatch(r"e\d+", bid):
            return page.locator(f"[ref={bid}]")

        # 3) HTML id / class 형태 (공백 없이 영숫자 + 하이픈 + 언더스코어만)
        if re.fullmatch(r"[\w\-]+", bid):
            candidates = [
                f"[data-nodeid='{bid}']",  # 프레임워크 기본
                f"#{bid}",                  # HTML id 속성
                f"[name='{bid}']",          # name 속성
                f"{tag_hint}[id='{bid}']",  # tag + id 조합
                f".{bid}",                  # CSS class (btn-search 등)
            ]
            for sel in candidates:
                try:
                    locator = page.locator(sel)
                    if await locator.count() > 0:
                        return locator
                except Exception:
                    continue

        # 4) aria-label 속성값으로 시도 (공백/한국어/특수문자 포함 bid 처리)
        escaped = bid.replace('"', '\\"')
        try:
            locator = page.locator(f'[aria-label="{escaped}"]')
            if await locator.count() > 0:
                return locator
        except Exception:
            pass

        # 5) 버튼 role + name (aria-label 또는 텍스트) — 여러 개면 .first
        for role in ("button", "link", "option", "menuitem"):
            try:
                locator = page.get_by_role(role, name=bid, exact=True)  # type: ignore[arg-type]
                count = await locator.count()
                if count == 1:
                    return locator
                if count > 1:
                    return locator.first
            except Exception:
                continue

        # 6) 텍스트 내용 exact match — 여러 개면 인터랙티브 요소 우선
        try:
            locator = page.get_by_text(bid, exact=True)
            count = await locator.count()
            if count == 1:
                return locator
            if count > 1:
                # 인터랙티브 요소(button, a, [role=button])만 필터
                escaped = re.escape(bid)
                interactive = page.locator("button, a, [role='button']").filter(
                    has_text=re.compile(f"^{escaped}$")
                )
                int_count = await interactive.count()
                if int_count >= 1:
                    return interactive.first
                # 인터랙티브 없으면 전체 중 첫 번째
                return locator.first
        except Exception:
            pass

        # 7) label 텍스트
        try:
            locator = page.get_by_label(bid, exact=True)
            count = await locator.count()
            if count >= 1:
                return locator.first if count > 1 else locator
        except Exception:
            pass

        # 8) 최후 수단: 부분 텍스트 매칭 — .first로 strict mode 방지
        log.debug("bid 정확 매칭 실패, 부분 텍스트 fallback", bid=bid)
        return page.get_by_text(bid).first

    async def _execute_click(self, action: ClickAction) -> None:
        """클릭 액션을 실행한다.

        우선순위: selector > bid > coord
        selector는 CSS 셀렉터로, 행 컨텍스트 기반 클릭에 유용하다.
        예: "tr:has-text('한준규') button[aria-label*='담기']"
        """
        if action.selector:
            locator = self.page.locator(action.selector)
            await locator.first.click(timeout=8_000)
        elif action.coord:
            x, y = action.coord
            await self.page.mouse.click(x, y, button=action.button)
        elif action.bid:
            locator = await self._resolve_locator(action.bid)
            try:
                await locator.click(timeout=8_000)
            except Exception as first_err:
                err_str = str(first_err)
                # strict mode violation: 동일한 aria-label 요소가 여러 개 (예: 멀티슬롯 과목 삭제 버튼)
                # → 모두 같은 동작을 하므로 첫 번째 요소를 클릭
                if "strict mode violation" in err_str:
                    try:
                        await locator.first.click(timeout=8_000)
                        return
                    except Exception:
                        pass
                # fallback: JS click
                bid = action.bid
                clicked = await self.page.evaluate(
                    """(bid) => {
                        const el = document.querySelector('[data-nodeid="' + bid + '"]')
                            || document.getElementById(bid)
                            || document.querySelector('[name="' + bid + '"]')
                            || document.querySelector('[ref="' + bid + '"]');
                        if (el) { el.click(); return true; }
                        return false;
                    }""",
                    bid,
                )
                if not clicked:
                    log.warning("클릭 요소 없음 (JS fallback 실패)", bid=bid, error=err_str)
        else:
            raise ValueError("ClickAction에는 selector, bid, coord 중 하나가 필요합니다.")

    async def _execute_type(self, action: TypeAction) -> None:
        """텍스트 입력 액션을 실행한다.

        Playwright의 fill()은 input/change 이벤트를 dispatch하여 React와 호환된다.
        한국어 등 IME 문자는 press_sequentially()로 입력하면 깨질 수 있으므로
        fill()을 사용한다.
        """
        if action.bid:
            locator = await self._resolve_locator(action.bid, tag_hint="input")
        elif action.selector:
            locator = self.page.locator(action.selector)
        else:
            locator = self.page.locator(":focus")

        if action.clear_first:
            await locator.fill(action.text, timeout=15_000)
        else:
            await locator.type(action.text, timeout=15_000)

    async def _execute_select(self, action: SelectAction) -> None:
        """드롭다운 선택 액션을 실행한다."""
        if action.bid:
            locator = await self._resolve_locator(action.bid, tag_hint="select")
        elif action.selector:
            locator = self.page.locator(action.selector)
        else:
            raise ValueError("SelectAction에는 bid 또는 selector가 필요합니다.")

        # value로 먼저 시도, 실패하면 label(텍스트)로 시도
        # select_option은 change 이벤트를 발생시키므로 React onChange와 호환됨
        try:
            await locator.select_option(value=action.value, timeout=8_000)
            log.debug("드롭다운 선택 (value)", bid=action.bid, value=action.value)
        except Exception:
            try:
                await locator.select_option(label=action.value, timeout=8_000)
                log.debug("드롭다운 선택 (label)", bid=action.bid, label=action.value)
            except Exception as exc:
                log.warning(
                    "드롭다운 선택 실패",
                    bid=action.bid,
                    value=action.value,
                    error=str(exc),
                )
                raise
        # React/Vue 등 프레임워크가 상태를 반영하여 DOM을 업데이트할 때까지 대기
        try:
            await self.page.wait_for_load_state("networkidle", timeout=3_000)
        except Exception:
            pass

    async def _execute_scroll(self, action: ScrollAction) -> None:
        """스크롤 액션을 실행한다."""
        x, y = action.coord
        await self.page.mouse.move(x, y)
        await self.page.mouse.wheel(action.delta_x, action.delta_y)

    # ------------------------------------------------------------------
    # localStorage
    # ------------------------------------------------------------------

    async def get_local_storage(self, key: str) -> dict | list | None:
        """localStorage에서 지정한 키의 값을 JSON으로 파싱해 반환한다."""
        raw = await self.page.evaluate(f"localStorage.getItem({json.dumps(key)})")
        if raw is None:
            return None
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            log.warning("localStorage JSON 파싱 실패", key=key, raw_preview=str(raw)[:100])
            return None
