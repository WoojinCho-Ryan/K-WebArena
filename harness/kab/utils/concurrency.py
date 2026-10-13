"""동시성 제어 유틸리티.

사이트별로 별도의 세마포어를 관리하여 동일 사이트의 동시 요청을 제한한다.
"""
from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
from typing import AsyncGenerator

import structlog

__all__ = ["SiteAwareSemaphore"]

log = structlog.get_logger(__name__)


class SiteAwareSemaphore:
    """사이트별 동시 실행 수를 제한하는 세마포어.

    Args:
        max_per_site: 사이트별 최대 동시 실행 수.
        global_max: 전역 최대 동시 실행 수.
    """

    def __init__(self, max_per_site: int = 2, global_max: int = 4) -> None:
        self._max_per_site = max_per_site
        self._global_max = global_max
        self._site_sems: dict[str, asyncio.Semaphore] = {}
        self._global_sem = asyncio.Semaphore(global_max)

    def _get_site_sem(self, site: str) -> asyncio.Semaphore:
        """사이트별 세마포어를 반환한다 (없으면 생성)."""
        if site not in self._site_sems:
            self._site_sems[site] = asyncio.Semaphore(self._max_per_site)
        return self._site_sems[site]

    @asynccontextmanager
    async def acquire(self, site: str) -> AsyncGenerator[None, None]:
        """사이트별 + 전역 세마포어를 동시에 획득한다.

        Args:
            site: 사이트 식별자.

        Yields:
            None (컨텍스트 내에서 실행).
        """
        site_sem = self._get_site_sem(site)
        async with site_sem:
            async with self._global_sem:
                log.debug("세마포어 획득", site=site)
                yield
