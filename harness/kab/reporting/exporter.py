"""JSON / CSV 내보내기 모듈."""
from __future__ import annotations

import csv
import json
from pathlib import Path

import structlog

from kab.eval.metrics import AggregateMetrics, EvalResult

__all__ = ["export_json", "export_csv"]

log = structlog.get_logger(__name__)


def export_json(
    results: list[EvalResult],
    metrics: AggregateMetrics,
    output_path: str,
) -> Path:
    """평가 결과를 JSON 파일로 내보낸다.

    Args:
        results: 평가 결과 목록.
        metrics: 집계 통계.
        output_path: 저장할 JSON 파일 경로.

    Returns:
        저장된 파일 경로.
    """
    out_path = Path(output_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    data = {
        "metrics": metrics.model_dump(mode="json"),
        "results": [r.model_dump(mode="json") for r in results],
    }

    with out_path.open("w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2, default=str)

    log.info("JSON 내보내기 완료", path=str(out_path), count=len(results))
    return out_path


def export_csv(
    results: list[EvalResult],
    output_path: str,
) -> Path:
    """평가 결과를 CSV 파일로 내보낸다.

    Args:
        results: 평가 결과 목록.
        output_path: 저장할 CSV 파일 경로.

    Returns:
        저장된 파일 경로.
    """
    out_path = Path(output_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    fieldnames = [
        "task_id",
        "run_id",
        "agent_id",
        "passed",
        "score",
        "eval_type",
        "category",
        "difficulty",
        "agent_answer",
        "total_steps",
        "total_tokens",
        "total_cost",
        "elapsed_seconds",
        "error",
        "timestamp",
    ]

    with out_path.open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for r in results:
            row = {
                "task_id": r.task_id,
                "run_id": r.run_id,
                "agent_id": r.agent_id,
                "passed": r.passed,
                "score": r.score,
                "eval_type": r.eval_type,
                "category": r.category,
                "difficulty": r.difficulty,
                "agent_answer": r.agent_answer[:200],
                "total_steps": r.total_steps,
                "total_tokens": r.total_tokens,
                "total_cost": r.total_cost,
                "elapsed_seconds": r.elapsed_seconds,
                "error": r.error or "",
                "timestamp": r.timestamp.isoformat() if r.timestamp else "",
            }
            writer.writerow(row)

    log.info("CSV 내보내기 완료", path=str(out_path), count=len(results))
    return out_path
