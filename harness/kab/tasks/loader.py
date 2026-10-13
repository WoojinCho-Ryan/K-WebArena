"""태스크 JSON 파일 로더.

단일 JSON 파일 또는 디렉터리(glob) 모두 지원한다.
로딩 후 Pydantic 검증을 수행하며, 실패 시 structlog 경고 후 해당 항목을 skip한다.
"""
from __future__ import annotations

import json
from pathlib import Path

import structlog

from kab.tasks.schema import TaskDefinition

__all__ = ["load_tasks"]

log = structlog.get_logger(__name__)


def _load_json_file(path: Path) -> list[dict]:
    """JSON 파일을 읽어 dict 목록을 반환한다."""
    with path.open(encoding="utf-8") as f:
        data = json.load(f)
    if isinstance(data, list):
        return data
    if isinstance(data, dict):
        # 단일 태스크 dict를 허용
        return [data]
    raise ValueError(f"JSON 최상위는 list 또는 dict여야 합니다: {path}")


def _validate_task(raw: dict, source: str) -> TaskDefinition | None:
    """단일 태스크 dict를 검증하고 TaskDefinition을 반환한다.

    검증 실패 시 경고 로그를 남기고 None을 반환한다.
    """
    try:
        return TaskDefinition.model_validate(raw)
    except Exception as exc:
        task_id = raw.get("task_id", "?")
        log.warning(
            "태스크 검증 실패 — skip",
            task_id=task_id,
            source=source,
            error=str(exc),
        )
        return None


def load_tasks(path: str) -> list[TaskDefinition]:
    """태스크를 로드한다.

    Args:
        path: JSON 파일 경로 또는 JSON 파일이 들어있는 디렉터리 경로.

    Returns:
        유효한 TaskDefinition 목록.
    """
    p = Path(path)
    raw_items: list[tuple[dict, str]] = []

    if p.is_file():
        for raw in _load_json_file(p):
            raw_items.append((raw, str(p)))
    elif p.is_dir():
        json_files = sorted(p.glob("**/*.json"))
        if not json_files:
            log.warning("JSON 파일 없음", directory=str(p))
        for jf in json_files:
            try:
                for raw in _load_json_file(jf):
                    raw_items.append((raw, str(jf)))
            except Exception as exc:
                log.warning("JSON 파일 읽기 실패", file=str(jf), error=str(exc))
    else:
        raise FileNotFoundError(f"경로를 찾을 수 없습니다: {path}")

    tasks: list[TaskDefinition] = []
    for raw, source in raw_items:
        task = _validate_task(raw, source)
        if task is not None:
            tasks.append(task)

    log.info("태스크 로드 완료", total=len(tasks), skipped=len(raw_items) - len(tasks))
    return tasks
