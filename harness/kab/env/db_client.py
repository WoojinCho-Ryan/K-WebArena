"""비동기 MySQL 클라이언트.

aiomysql을 사용하며 :param_name 스타일의 named 파라미터를 지원한다.
"""
from __future__ import annotations

import re
from typing import Any

import aiomysql
import structlog

from kab.config import EnvConfig

__all__ = ["DBClient"]

log = structlog.get_logger(__name__)

# :param_name → %(param_name)s 변환 정규식
_NAMED_PARAM_RE = re.compile(r":([a-zA-Z_]\w*)")


def _convert_named_params(sql: str, params: dict[str, Any]) -> tuple[str, tuple]:
    """named 파라미터를 aiomysql 호환 형식으로 변환한다.

    Args:
        sql: :param_name 스타일의 SQL 문자열.
        params: 파라미터 딕셔너리.

    Returns:
        (변환된 SQL, 순서대로 정렬된 파라미터 튜플).
    """
    ordered_values: list[Any] = []
    param_positions: list[str] = []

    def replace(m: re.Match) -> str:
        name = m.group(1)
        param_positions.append(name)
        if name not in params:
            raise ValueError(f"SQL 파라미터 누락: :{name}")
        ordered_values.append(params[name])
        return "%s"

    converted = _NAMED_PARAM_RE.sub(replace, sql)
    return converted, tuple(ordered_values)


class DBClient:
    """비동기 MySQL 클라이언트.

    Args:
        config: EnvConfig 인스턴스.
    """

    def __init__(self, config: EnvConfig) -> None:
        self._config = config
        self._pool: aiomysql.Pool | None = None

    async def connect(self) -> None:
        """커넥션 풀을 생성한다."""
        self._pool = await aiomysql.create_pool(
            host=self._config.mysql_host,
            port=self._config.mysql_port,
            db=self._config.mysql_db,
            user=self._config.mysql_user,
            password=self._config.mysql_password,
            charset="utf8mb4",
            autocommit=True,
            minsize=1,
            maxsize=5,
        )
        log.info(
            "DB 커넥션 풀 생성",
            host=self._config.mysql_host,
            db=self._config.mysql_db,
        )

    async def query(self, sql: str, params: dict[str, Any] | None = None) -> list[dict]:
        """SQL 쿼리를 실행하고 결과를 dict 목록으로 반환한다.

        Args:
            sql: 실행할 SQL (named 또는 positional 파라미터 모두 지원).
            params: named 파라미터 딕셔너리.

        Returns:
            쿼리 결과 행 목록 (각 행은 column→value dict).
        """
        if self._pool is None:
            raise RuntimeError("DB에 연결되지 않았습니다. connect()를 먼저 호출하세요.")

        if params:
            sql, args = _convert_named_params(sql, params)
        else:
            args = ()

        async with self._pool.acquire() as conn:
            async with conn.cursor(aiomysql.DictCursor) as cur:
                await cur.execute(sql, args or None)
                rows = await cur.fetchall()
                return [dict(row) for row in rows]

    async def close(self) -> None:
        """커넥션 풀을 닫는다."""
        if self._pool:
            self._pool.close()
            await self._pool.wait_closed()
            self._pool = None
            log.info("DB 커넥션 풀 종료")
