"""태스크 사전 환경 설정 모듈.

localStorage 데이터 주입과 사이트별 로그인을 담당한다.
"""
from __future__ import annotations

import json

import structlog
from playwright.async_api import Page

from kab.tasks.schema import SetupDataItem

__all__ = ["inject_setup_data", "perform_login", "teardown_alltime_data"]

log = structlog.get_logger(__name__)

# 사이트별 로그인 정보 (테스트 계정)
_SITE_CREDENTIALS: dict[str, dict[str, str]] = {
    "alltime": {
        "username": "test_agent",
        "password": "test1234",
    },
    "karrot": {
        "email": "user001@karrot.test",
        "password": "password123",
    },
    "karrot_market": {
        "email": "user001@karrot.test",
        "password": "password123",
    },
    "naver_map": {
        "username": "naver_user",
    },
}

# 사이트별 로그인 URL
_LOGIN_URLS: dict[str, str] = {
    "alltime": "http://localhost:5173/",
    "karrot": "http://localhost:8081/login",
    "karrot_market": "http://localhost:8081/login",
    "naver_map": "http://localhost:8082/api/benchmark/login?token=benchmark-reset-2024&username=naver_user&callbackUrl=/",
}

# alltime React 앱 인증 토큰 키 및 값 (ALLTIME_TOKEN_{mb_id} 형식)
_ALLTIME_AUTH_TOKEN_KEY = "alltime_token"
_ALLTIME_AUTH_TOKEN = "ALLTIME_TOKEN_test_agent"

# localStorage 키 이름
_TIMETABLE_KEY = "my_timetable"


async def teardown_alltime_data(db_client) -> None:
    """태스크 시작 전 alltime 데이터를 초기화한다.

    test_agent가 추가한 댓글/스크랩/게시글만 삭제한다.
    씨드 댓글 등 원본 데이터는 건드리지 않는다.
    """
    queries = [
        "DELETE FROM alltime_comments WHERE mb_id='test_agent'",
        "DELETE FROM alltime_scraps WHERE mb_id='test_agent'",
        "DELETE FROM alltime_posts WHERE mb_id='test_agent'",
    ]
    for sql in queries:
        await db_client.query(sql)
    log.info("alltime 데이터 초기화 완료")


async def inject_setup_data(page: Page, setup_data: list[SetupDataItem]) -> None:
    """태스크 시작 전 localStorage에 데이터를 주입한다."""
    items_json = []
    for item in setup_data:
        entry: dict = {
            "id": item.id,
            "course_name": item.course_name,
        }
        if item.time_info is not None:
            entry["time_info"] = item.time_info
        if item.time_json is not None:
            entry["time_json"] = item.time_json
        if item.dept is not None:
            entry["dept"] = item.dept

        model_dict = item.model_dump(exclude={"id", "course_name", "time_info", "time_json", "dept"})
        entry.update({k: v for k, v in model_dict.items() if v is not None})

        items_json.append(entry)

    payload = json.dumps(items_json, ensure_ascii=False)
    key = json.dumps(_TIMETABLE_KEY)
    value = json.dumps(payload)

    await page.evaluate(f"localStorage.setItem({key}, {value})")
    try:
        await page.reload(wait_until="networkidle", timeout=8000)
    except Exception:
        await page.reload(wait_until="domcontentloaded")
    log.info("setup_data 주입 완료", count=len(setup_data))


async def perform_login(page: Page, site: str) -> bool:
    """사이트에 테스트 계정으로 로그인한다.

    alltime의 경우 React SPA 토큰을 localStorage에 직접 주입하여
    모달 인터랙션 없이 즉시 로그인 상태로 만든다.
    """
    creds = _SITE_CREDENTIALS.get(site)
    if not creds:
        log.warning("로그인 정보 없음", site=site)
        return False

    login_url = _LOGIN_URLS.get(site)
    if not login_url:
        log.warning("로그인 URL 없음", site=site)
        return False

    try:
        await page.goto(login_url, wait_until="domcontentloaded")

        if site == "alltime":
            # 토큰을 localStorage에 직접 주입 — 모달 클릭 불필요
            await page.evaluate(
                f"localStorage.setItem({json.dumps(_ALLTIME_AUTH_TOKEN_KEY)}, {json.dumps(_ALLTIME_AUTH_TOKEN)})"
            )
            await page.reload(wait_until="domcontentloaded")
            # 닉네임이 헤더에 표시되는지로 로그인 성공 확인
            try:
                await page.wait_for_selector("text=테스트에이전트", timeout=3000)
                log.info("로그인 성공 (토큰 주입)", site=site, user=creds["username"])
                return True
            except Exception:
                log.warning("로그인 확인 실패 — 닉네임 미표시", site=site)
                return False
        elif site in ("karrot", "karrot_market"):
            await page.fill("[data-testid='email-input']", creds["email"])
            await page.fill("[data-testid='password-input']", creds["password"])
            await page.click("[data-testid='login-button']")
            await page.wait_for_load_state("domcontentloaded")

            error_msg = await page.query_selector("[data-testid='error-message']")
            if error_msg is None:
                log.info("로그인 성공", site=site, user=creds["email"])
                return True
            else:
                log.warning("로그인 실패 — 오류 메시지 표시", site=site)
                return False
        elif site == "naver_map":
            # benchmark 엔드포인트로 리다이렉트 — 쿠키 세션이 자동 설정된다
            await page.wait_for_load_state("domcontentloaded")
            session_el = await page.query_selector("#login-btn")
            # 로그인 상태면 버튼 텍스트가 사용자명으로 바뀜
            btn_text = await session_el.inner_text() if session_el else ""
            if "naver_user" in btn_text or "네이버" in btn_text:
                log.info("로그인 성공 (benchmark redirect)", site=site, user=creds["username"])
                return True
            # 세션 API로도 확인
            session_resp = await page.evaluate("fetch('/api/auth/session').then(r=>r.json())")
            if session_resp and session_resp.get("currentUser"):
                log.info("로그인 성공 (세션 확인)", site=site, user=creds["username"])
                return True
            log.warning("로그인 확인 실패", site=site)
            return False

        else:
            await page.fill("#login_id", creds["username"])
            await page.fill("#login_pw", creds["password"])
            await page.press("#login_pw", "Enter")
            await page.wait_for_load_state("domcontentloaded")

            login_form = await page.query_selector("#login_id")
            if login_form is None:
                log.info("로그인 성공", site=site, user=creds["username"])
                return True
            else:
                log.warning("로그인 실패 — 폼이 여전히 존재", site=site)
                return False

    except Exception as exc:
        log.error("로그인 중 오류", site=site, error=str(exc))
        return False
