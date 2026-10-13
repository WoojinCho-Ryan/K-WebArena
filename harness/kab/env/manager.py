"""환경 리소스 관리자.

BrowserEnv와 DBClient를 함께 관리하는 컨텍스트 매니저를 제공한다.
"""
from __future__ import annotations

from contextlib import asynccontextmanager
from dataclasses import dataclass
from typing import AsyncGenerator

import httpx
import structlog
from playwright.async_api import Page

from kab.config import EnvConfig
from kab.env.browser import BrowserEnv
from kab.env.db_client import DBClient
from kab.env.reset_client import reset_sites_for_task
from kab.env.setup import inject_setup_data, perform_login
from kab.tasks.schema import TaskDefinition

__all__ = ["EnvHandle", "EnvManager"]

log = structlog.get_logger(__name__)


@dataclass
class EnvHandle:
    """태스크 실행에 필요한 환경 리소스 묶음."""

    browser: BrowserEnv
    db_client: DBClient
    page: Page


class EnvManager:
    """태스크별 브라우저 + DB 환경을 생성·해제하는 관리자.

    Args:
        config: EnvConfig 인스턴스.
    """

    def __init__(self, config: EnvConfig) -> None:
        self._config = config

    @asynccontextmanager
    async def acquire(self, task: TaskDefinition) -> AsyncGenerator[EnvHandle, None]:
        """태스크를 위한 환경을 획득한다.

        브라우저를 초기화하고, 필요 시 로그인 및 데이터 주입 후 EnvHandle을 yield한다.
        컨텍스트 종료 시 자동으로 리소스를 해제한다.

        Args:
            task: 실행할 태스크 정의.

        Yields:
            EnvHandle 인스턴스.
        """
        browser = BrowserEnv(self._config)
        db_client = DBClient(self._config)

        try:
            await browser.init_browser()

            # DB 연결 (sql_check 타입은 반드시 필요)
            try:
                await db_client.connect()
            except Exception as exc:
                log.warning("DB 연결 실패 — sql_check 평가 불가", error=str(exc))

            # 태스크 관련 사이트 리셋 (이전 실행 데이터 초기화)
            if task.sites:
                try:
                    await reset_sites_for_task(task.sites, self._config)
                except Exception as exc:
                    log.warning("사이트 리셋 실패", error=str(exc))

            # state_assert 태스크: reset_endpoint에 persona(reset_body)를 POST해
            # 서버 상태를 초기화한다 (에이전트 실행 전에 수행해야 함).
            ev = task.evaluation
            # 정부24는 '현재 로그인 사용자'를 서버 한 곳에 저장한다. state_assert 가
            # 아닌 정부24 태스크도 초기화하지 않으면 직전 태스크가 남긴 페르소나로
            # 시작하므로, 그런 태스크는 기본 페르소나(빈 본문)로 초기화한다.
            reset_url = ev.reset_endpoint if ev.type == "state_assert" else None
            if reset_url is None and "gov24" in (task.sites or []):
                reset_url = task.start_url.split("/", 3)[:3]
                reset_url = "/".join(reset_url) + "/api/_reset"
            if reset_url:
                try:
                    headers = {"x-benchmark-token": self._config.benchmark_reset_token}
                    body = (ev.reset_body or {}) if ev.type == "state_assert" else {}
                    async with httpx.AsyncClient(timeout=30.0) as client:
                        r = await client.post(reset_url, headers=headers, json=body)
                    if r.status_code != 200:
                        log.warning(
                            "state_assert reset 실패",
                            task_id=task.task_id,
                            status=r.status_code,
                        )
                except Exception as exc:
                    log.warning("state_assert reset 오류", task_id=task.task_id, error=str(exc))

            page = browser.page

            # 시작 URL로 이동
            await browser.goto(task.start_url)

            # 로그인 필요 시 수행
            if task.require_login:
                site = task.sites[0] if task.sites else "alltime"
                await perform_login(page, site)
                # 로그인 후 다시 시작 URL로 이동
                await browser.goto(task.start_url)

            # 사전 데이터 주입
            if task.requires_setup and task.setup_data:
                await inject_setup_data(page, task.setup_data)

            handle = EnvHandle(browser=browser, db_client=db_client, page=page)
            log.info("환경 준비 완료", task_id=task.task_id)

            yield handle

        finally:
            await browser.close()
            await db_client.close()
            log.info("환경 해제 완료", task_id=task.task_id)
