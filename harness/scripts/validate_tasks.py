"""태스크 JSON 검증 CLI 스크립트.

사용법:
  python scripts/validate_tasks.py [task_path]
  python scripts/validate_tasks.py tasks/task_examples.json
"""
from __future__ import annotations

import io
import sys
from pathlib import Path

# Windows에서 UTF-8 출력 보장
if sys.stdout.encoding and sys.stdout.encoding.lower() not in ("utf-8", "utf8"):
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")

# 프로젝트 루트를 sys.path에 추가
sys.path.insert(0, str(Path(__file__).parent.parent))

from kab.tasks.loader import load_tasks
from kab.tasks.registry import TaskRegistry
from kab.utils.logging import setup_logging


def main() -> int:
    """태스크 파일을 검증하고 통계를 출력한다.

    Returns:
        0: 성공, 1: 오류
    """
    setup_logging(level="WARNING")

    task_path = sys.argv[1] if len(sys.argv) > 1 else "tasks/task_examples.json"
    path = Path(task_path)

    if not path.exists():
        print("ERROR: 파일/디렉터리를 찾을 수 없습니다: {}".format(task_path), file=sys.stderr)
        return 1

    print(f"검증 중: {task_path}")
    print("-" * 50)

    try:
        tasks = load_tasks(task_path)
    except Exception as exc:
        print("ERROR: 로딩 실패: {}".format(exc), file=sys.stderr)
        return 1

    if not tasks:
        print("⚠️  로드된 태스크가 없습니다.")
        return 1

    registry = TaskRegistry(tasks)
    summary = registry.summary()

    print("OK: 총 {}개 태스크 검증 완료\n".format(summary['total']))

    print("사이트별:")
    for site, count in sorted(summary["by_site"].items()):
        print(f"  {site}: {count}개")

    print("\n난이도별:")
    for diff, count in sorted(summary["by_difficulty"].items()):
        print(f"  {diff}: {count}개")

    print("\n카테고리별:")
    for cat, count in sorted(summary["by_category"].items()):
        print(f"  {cat}: {count}개")

    print("\n평가타입별:")
    for eval_type, count in sorted(summary["by_eval_type"].items()):
        print(f"  {eval_type}: {count}개")

    # 상세 검증 출력
    print("\n태스크 목록:")
    for task in registry.all():
        img_marker = " [이미지]" if task.requires_image else ""
        setup_marker = " [설정데이터]" if task.requires_setup else ""
        login_marker = " [로그인]" if task.require_login else ""
        print(
            f"  {task.task_id:4d} | {task.difficulty:6} | {task.evaluation.type:22} | "
            f"{task.intent[:40]}{img_marker}{setup_marker}{login_marker}"
        )

    print("\n검증 완료: {}개 태스크 모두 유효".format(summary['total']))
    return 0


if __name__ == "__main__":
    sys.exit(main())
