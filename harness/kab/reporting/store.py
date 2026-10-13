"""EvalResult 저장소 (aiosqlite 기반).

SQLite 데이터베이스에 평가 결과를 저장하고 조회한다.
재개(resume) 기능을 위한 already_done() 메서드를 제공한다.
"""
from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path
from typing import Any

import aiosqlite
import structlog

from kab.eval.metrics import EvalResult

__all__ = ["ResultStore"]

log = structlog.get_logger(__name__)

_CREATE_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS eval_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER NOT NULL,
    run_id TEXT NOT NULL,
    agent_id TEXT NOT NULL,
    passed INTEGER NOT NULL,
    score REAL NOT NULL,
    eval_type TEXT NOT NULL,
    detail TEXT NOT NULL,
    agent_answer TEXT NOT NULL,
    total_steps INTEGER NOT NULL,
    total_tokens INTEGER NOT NULL,
    total_cost REAL NOT NULL,
    elapsed_seconds REAL NOT NULL,
    error TEXT,
    timestamp TEXT NOT NULL,
    category TEXT NOT NULL,
    difficulty TEXT NOT NULL,
    sites TEXT NOT NULL,
    UNIQUE(task_id, run_id)
)
"""

_INSERT_SQL = """
INSERT OR REPLACE INTO eval_results
    (task_id, run_id, agent_id, passed, score, eval_type, detail, agent_answer,
     total_steps, total_tokens, total_cost, elapsed_seconds, error, timestamp,
     category, difficulty, sites)
VALUES
    (:task_id, :run_id, :agent_id, :passed, :score, :eval_type, :detail, :agent_answer,
     :total_steps, :total_tokens, :total_cost, :elapsed_seconds, :error, :timestamp,
     :category, :difficulty, :sites)
"""


def _result_to_row(result: EvalResult) -> dict[str, Any]:
    """EvalResult를 DB 행 딕셔너리로 변환한다."""
    return {
        "task_id": result.task_id,
        "run_id": result.run_id,
        "agent_id": result.agent_id,
        "passed": int(result.passed),
        "score": result.score,
        "eval_type": result.eval_type,
        "detail": json.dumps(result.detail, ensure_ascii=False, default=str),
        "agent_answer": result.agent_answer,
        "total_steps": result.total_steps,
        "total_tokens": result.total_tokens,
        "total_cost": result.total_cost,
        "elapsed_seconds": result.elapsed_seconds,
        "error": result.error,
        "timestamp": result.timestamp.isoformat(),
        "category": result.category,
        "difficulty": result.difficulty,
        "sites": json.dumps(result.sites, ensure_ascii=False),
    }


def _row_to_result(row: dict[str, Any]) -> EvalResult:
    """DB 행 딕셔너리를 EvalResult로 변환한다."""
    return EvalResult(
        task_id=row["task_id"],
        run_id=row["run_id"],
        agent_id=row["agent_id"],
        passed=bool(row["passed"]),
        score=row["score"],
        eval_type=row["eval_type"],
        detail=json.loads(row["detail"]),
        agent_answer=row["agent_answer"],
        total_steps=row["total_steps"],
        total_tokens=row["total_tokens"],
        total_cost=row["total_cost"],
        elapsed_seconds=row["elapsed_seconds"],
        error=row["error"],
        timestamp=datetime.fromisoformat(row["timestamp"]),
        category=row["category"],
        difficulty=row["difficulty"],
        sites=json.loads(row["sites"]),
    )


class ResultStore:
    """평가 결과 SQLite 저장소.

    Args:
        db_path: SQLite 파일 경로.
    """

    def __init__(self, db_path: str) -> None:
        self._db_path = Path(db_path)
        self._db_path.parent.mkdir(parents=True, exist_ok=True)
        self._conn: aiosqlite.Connection | None = None

    async def open(self) -> None:
        """데이터베이스 연결을 열고 테이블을 생성한다."""
        self._conn = await aiosqlite.connect(str(self._db_path))
        self._conn.row_factory = aiosqlite.Row
        await self._conn.execute(_CREATE_TABLE_SQL)
        await self._conn.commit()
        log.info("ResultStore 초기화", db=str(self._db_path))

    async def close(self) -> None:
        """데이터베이스 연결을 닫는다."""
        if self._conn:
            await self._conn.close()
            self._conn = None

    async def save(self, result: EvalResult) -> None:
        """평가 결과를 저장한다."""
        assert self._conn is not None
        row = _result_to_row(result)
        await self._conn.execute(_INSERT_SQL, row)
        await self._conn.commit()
        log.debug("결과 저장", task_id=result.task_id, passed=result.passed)

    async def load(self, run_id: str) -> list[EvalResult]:
        """특정 run_id의 모든 결과를 반환한다."""
        assert self._conn is not None
        cursor = await self._conn.execute(
            "SELECT * FROM eval_results WHERE run_id = ?", (run_id,)
        )
        rows = await cursor.fetchall()
        return [_row_to_result(dict(row)) for row in rows]

    async def load_all(self) -> list[EvalResult]:
        """모든 결과를 반환한다."""
        assert self._conn is not None
        cursor = await self._conn.execute("SELECT * FROM eval_results ORDER BY timestamp")
        rows = await cursor.fetchall()
        return [_row_to_result(dict(row)) for row in rows]

    async def query(self, sql: str, params: tuple = ()) -> list[dict[str, Any]]:
        """임의 SQL을 실행하고 결과를 반환한다."""
        assert self._conn is not None
        cursor = await self._conn.execute(sql, params)
        rows = await cursor.fetchall()
        return [dict(row) for row in rows]

    async def already_done(self, task_id: int, run_id: str) -> bool:
        """해당 태스크가 이미 이 run_id에서 실행되었는지 확인한다 (재개용)."""
        assert self._conn is not None
        cursor = await self._conn.execute(
            "SELECT 1 FROM eval_results WHERE task_id = ? AND run_id = ? LIMIT 1",
            (task_id, run_id),
        )
        row = await cursor.fetchone()
        return row is not None

    async def __aenter__(self) -> "ResultStore":
        await self.open()
        return self

    async def __aexit__(self, *args: Any) -> None:
        await self.close()
