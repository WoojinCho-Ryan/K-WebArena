"""벤치마크 사이트 리셋 클라이언트.

각 사이트의 HTTP 리셋 엔드포인트를 호출해 초기 상태로 되돌린다.
"""
from __future__ import annotations

import asyncio
from typing import NamedTuple

import httpx
import structlog

from kab.config import EnvConfig

__all__ = ["reset_site", "reset_sites_for_task"]

log = structlog.get_logger(__name__)

# 사이트 이름 → (포트, 경로) 매핑
# 정적 사이트(naver_map, naver_shopping, smartstore)는 리셋 불필요
_SITE_ENDPOINTS: dict[str, tuple[int, str]] = {
    "alltime": (5173, "/api/benchmark/reset"),
    "karrot": (8081, "/api/benchmark/reset"),
    "karrot_market": (8081, "/api/benchmark/reset"),
    "gnuboard": (8085, "/benchmark/reset.php"),
    "daangn": (8085, "/benchmark/reset.php"),
}


class ResetResult(NamedTuple):
    site: str
    ok: bool
    status: int
    message: str


async def reset_site(site: str, config: EnvConfig, *, timeout: float = 120.0) -> ResetResult:
    """단일 사이트의 리셋 엔드포인트를 호출한다.

    Args:
        site: 사이트 이름 (예: "alltime", "karrot", "gnuboard").
        config: EnvConfig 인스턴스 (base_url, token 포함).
        timeout: 요청 타임아웃(초).

    Returns:
        ResetResult (ok=True면 성공).
    """
    endpoint = _SITE_ENDPOINTS.get(site)
    if endpoint is None:
        log.debug("리셋 엔드포인트 없음 — 건너뜀", site=site)
        return ResetResult(site=site, ok=True, status=0, message="리셋 불필요 (정적 사이트)")

    port, path = endpoint
    url = f"{config.benchmark_base_url}:{port}{path}"
    headers = {
        "x-benchmark-token": config.benchmark_reset_token,
        "Content-Type": "application/json",
    }

    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            resp = await client.post(url, headers=headers)

        if resp.status_code == 200:
            log.info("사이트 리셋 완료", site=site, url=url)
            return ResetResult(site=site, ok=True, status=resp.status_code, message="리셋 완료")
        else:
            body = resp.text[:200]
            log.warning("사이트 리셋 실패", site=site, status=resp.status_code, body=body)
            return ResetResult(
                site=site,
                ok=False,
                status=resp.status_code,
                message=f"HTTP {resp.status_code}: {body}",
            )

    except Exception as exc:
        log.warning("사이트 리셋 오류", site=site, error=str(exc))
        return ResetResult(site=site, ok=False, status=-1, message=str(exc))


async def reset_sites_for_task(sites: list[str], config: EnvConfig) -> None:
    """태스크에 해당하는 모든 사이트를 병렬로 리셋한다.

    실패한 사이트가 있어도 예외를 발생시키지 않고 경고 로그만 남긴다.

    Args:
        sites: 태스크의 site 목록.
        config: EnvConfig 인스턴스.
    """
    if not sites:
        return

    results = await asyncio.gather(*[reset_site(s, config) for s in sites])

    failed = [r for r in results if not r.ok and r.status != 0]
    if failed:
        for r in failed:
            log.warning("리셋 실패", site=r.site, message=r.message)
