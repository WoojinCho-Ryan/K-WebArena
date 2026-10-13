"""KAB 메인 실행 파이프라인 & CLI.

태스크 로드 → 필터 → 병렬 실행 → 평가 → 저장 → 대시보드 생성의
전체 파이프라인을 구현한다.
"""
from __future__ import annotations

import asyncio
import json
import os
import time
from pathlib import Path
from typing import Any

import click
import structlog

from kab.agents.action import StopAction
from kab.agents.factory import AgentFactory
from kab.config import AgentConfig, EvalConfig, EnvConfig, KABConfig, load_config
from kab.env.manager import EnvManager
from kab.eval.evaluator import Evaluator
from kab.eval.metrics import EvalResult, aggregate
from kab.eval.trajectory import Trajectory, TrajectoryStep
from kab.reporting.dashboard import generate_dashboard
from kab.reporting.exporter import export_csv, export_json
from kab.reporting.store import ResultStore
from kab.tasks.loader import load_tasks
from kab.tasks.registry import TaskRegistry
from kab.tasks.schema import TaskDefinition
from kab.utils.concurrency import SiteAwareSemaphore
from kab.utils.logging import setup_logging

__all__ = ["cli", "run_benchmark"]

log = structlog.get_logger(__name__)


def _find_image(image_path: str, task_path: str) -> bytes | None:
    """image_path를 여러 기준 디렉터리에서 탐색하여 읽어 반환한다.

    탐색 순서:
    1. CWD 기준 상대경로 (절대경로도 포함)
    2. task 파일 위치에서 위로 최대 6단계까지 올라가며 탐색
       (worktree, 서브디렉터리 등 다양한 실행 환경 대응)
    """
    # 1) CWD 기준
    p = Path(image_path)
    if p.exists():
        log.debug("참고 이미지 로드", path=str(p))
        return p.read_bytes()

    # 2) task 파일 위치에서 위로 올라가며 탐색
    base = Path(task_path).resolve().parent
    for _ in range(6):
        candidate = base / image_path
        if candidate.exists():
            log.debug("참고 이미지 로드", path=str(candidate))
            return candidate.read_bytes()
        parent = base.parent
        if parent == base:
            break
        base = parent

    log.warning("참고 이미지 없음", path=image_path)
    return None


async def run_single_task(
    task: TaskDefinition,
    config: KABConfig,
    semaphore: SiteAwareSemaphore,
    store: ResultStore,
) -> EvalResult | None:
    """단일 태스크를 실행하고 EvalResult를 반환한다.

    Args:
        task: 실행할 태스크 정의.
        config: KABConfig 인스턴스.
        semaphore: 사이트별 동시 실행 제어 세마포어.
        store: 결과 저장소 (재개 확인용).

    Returns:
        EvalResult 또는 None (skip된 경우).
    """
    run_id = config.run.run_id
    site = task.sites[0] if task.sites else "unknown"

    # 재개 모드: 이미 완료된 태스크 skip
    if config.run.resume and await store.already_done(task.task_id, run_id):
        log.info("태스크 skip (이미 완료)", task_id=task.task_id)
        return None

    async with semaphore.acquire(site):
        log.info("태스크 시작", task_id=task.task_id, intent=task.intent[:50])
        start_time = time.monotonic()

        # 에이전트 & 환경 생성
        agent_config = AgentConfig.model_validate(config.agent.model_dump())
        agent = AgentFactory.create(agent_config, agent_type=config.run.agent)
        await agent.reset()

        eval_config = EvalConfig.model_validate(config.eval.model_dump())
        evaluator = Evaluator(eval_config, run_id, agent.agent_id)

        env_config = EnvConfig.model_validate(config.env.model_dump())
        env_manager = EnvManager(env_config)

        trajectory = Trajectory(
            task_id=task.task_id,
            agent_id=agent.agent_id,
            run_id=run_id,
        )

        # 참고 이미지 로드
        # task 파일 위치에서 위로 올라가며 image_path를 탐색한다.
        # worktree / 다른 CWD에서 실행해도 프로젝트 루트의 이미지를 찾을 수 있다.
        task_image: bytes | None = None
        if task.image_path:
            task_image = _find_image(task.image_path, config.run.task_path)

        final_answer = ""
        error_msg: str | None = None

        try:
            async with env_manager.acquire(task) as handle:
                last_action_error: str | None = None  # 직전 액션 실패 메시지
                previous_total_tokens = 0
                last_action_signature: str | None = None
                repeat_count = 0  # 직전 액션과 동일한 액션이 연속된 횟수

                # 에이전트 루프
                for step_idx in range(config.run.max_steps):
                    # 관찰
                    observation = await handle.browser.get_observation(
                        config.agent.observation_modes
                    )

                    # 직전 액션 실패가 있으면 observation에 포함하여 모델에 전달
                    if last_action_error:
                        observation = observation.model_copy(
                            update={"action_error": last_action_error}
                        )
                        last_action_error = None

                    # 스크린샷 저장
                    screenshot_path: str | None = None
                    if observation.screenshot:
                        ss_dir = Path(config.run.results_dir) / run_id / "screenshots"
                        ss_dir.mkdir(parents=True, exist_ok=True)
                        ss_file = ss_dir / f"task{task.task_id}_step{step_idx:03d}.png"
                        ss_file.write_bytes(observation.screenshot)
                        screenshot_path = str(ss_file)

                    # 액션 결정
                    action = await agent.act(
                        observation,
                        task.intent,
                        task_image if step_idx == 0 else None,
                    )
                    current_total_tokens = agent.total_tokens
                    step_tokens = max(0, current_total_tokens - previous_total_tokens)
                    previous_total_tokens = current_total_tokens

                    # 궤적 기록
                    step = TrajectoryStep(
                        step_idx=step_idx,
                        observation_summary=f"URL={observation.url} | title={observation.title[:60]}",
                        action_type=action.type,
                        action_detail=action.model_dump(exclude={"type"}),
                        screenshot_path=screenshot_path,
                        tokens_used=step_tokens,
                    )
                    trajectory.add_step(step)

                    # StopAction이면 루프 종료
                    if isinstance(action, StopAction):
                        final_answer = action.answer
                        log.info("에이전트 완료", task_id=task.task_id, steps=step_idx + 1)
                        break

                    # 동일 액션 반복 감지 — 화면 상태가 안 바뀌어 같은 액션만
                    # 계속 내는 경우, 매 스텝 히스토리가 누적되며 컨텍스트가
                    # 폭증하다가 결국 API 컨텍스트 한도 오류로 태스크가 죽는
                    # 것을 방지한다 (Solar Pro 3 17-스텝 반복 클릭 사례에서 확인).
                    # WebArena 기준 에이전트와 동일하게, 같은 관찰에서 같은
                    # 액션이 3회 넘게 반복되면(=4번째) 조용히 중단만 한다 —
                    # 모델에게 힌트를 주지 않는다 (순수 낭비 방지, 보정 아님).
                    action_signature = json.dumps(
                        action.model_dump(), sort_keys=True, default=str
                    )
                    if action_signature == last_action_signature:
                        repeat_count += 1
                    else:
                        repeat_count = 0
                    last_action_signature = action_signature

                    # KAB_DISABLE_REPEAT_GUARD=1 은 이 장치가 없던 2026-07 본 실행과
                    # 조건을 맞춰 재실행할 때만 쓴다.
                    if repeat_count >= 3 and os.environ.get("KAB_DISABLE_REPEAT_GUARD") != "1":
                        log.warning(
                            "동일 액션 반복으로 조기 종료",
                            task_id=task.task_id,
                            action=action.type,
                            repeats=repeat_count + 1,
                        )
                        break

                    # 액션 실행
                    try:
                        await handle.browser.execute_action(action)
                        last_action_error = None
                    except Exception as exc:
                        last_action_error = str(exc)
                        log.warning("액션 실행 오류", action=action.type, error=last_action_error)

                    # 타임아웃 체크
                    elapsed = time.monotonic() - start_time
                    if elapsed > config.run.timeout:
                        log.warning("태스크 타임아웃", task_id=task.task_id, elapsed=f"{elapsed:.1f}s")
                        break

                trajectory.finish(final_answer=final_answer, cost=agent.total_cost)

                # 궤적 저장
                traj_dir = Path(config.run.results_dir) / run_id / "trajectories"
                trajectory.save_to_dir(str(traj_dir))

                # 평가
                result = await evaluator.evaluate(
                    task,
                    final_answer,
                    handle.page,
                    handle.db_client,
                    trajectory,
                )

        except Exception as exc:
            log.error("태스크 실행 오류", task_id=task.task_id, error=str(exc))
            error_msg = str(exc)
            trajectory.finish()
            result = EvalResult(
                task_id=task.task_id,
                run_id=run_id,
                agent_id=agent.agent_id,
                passed=False,
                score=0.0,
                eval_type=task.evaluation.type,
                detail={},
                agent_answer="",
                total_steps=len(trajectory.steps),
                total_tokens=agent.total_tokens,
                total_cost=agent.total_cost,
                elapsed_seconds=round(time.monotonic() - start_time, 2),
                error=error_msg,
                category=task.category,
                difficulty=task.difficulty or "",
                sites=task.sites,
            )

        # 인프라 오류(모델 서버 연결 실패)는 모델의 실패가 아니다.
        # GenericAgent 는 API 호출이 실패하면 StopAction(answer="API 오류: ...") 로
        # 에피소드를 끝내는데, 이걸 그대로 저장하면 평범한 실패로 집계될 뿐 아니라
        # --resume 이 '이미 완료'로 보고(store.already_done) 영영 다시 돌리지 않는다.
        # 실제로 SSH 터널이 재접속되며 11분 동안 95개 태스크가 거짓 실패로 쌓인 적이
        # 있다(2026-10-02). 저장하지 않고 다음 재개에서 다시 돌게 한다.
        if (result.agent_answer or "").startswith("API 오류"):
            log.warning("인프라 오류 — 결과를 저장하지 않음(재개 시 재시도)",
                        task_id=task.task_id, answer=(result.agent_answer or "")[:120])
            return result

        await store.save(result)
        return result


async def run_benchmark(
    config: KABConfig,
    task_ids: list[int] | None = None,
) -> list[EvalResult]:
    """벤치마크 전체 파이프라인을 실행한다.

    Args:
        config: KABConfig 인스턴스.
        task_ids: 실행할 task_id 목록. None이면 전체 실행.

    Returns:
        모든 태스크의 EvalResult 목록.
    """
    setup_logging()
    log.info("벤치마크 시작", run_id=config.run.run_id, agent=config.run.agent)

    # 태스크 로드
    tasks = load_tasks(config.run.task_path)
    registry = TaskRegistry(tasks)
    log.info("태스크 로드", **registry.summary())

    # 결과 저장소
    db_path = Path(config.run.results_dir) / config.run.run_id / "results.db"
    store = ResultStore(str(db_path))
    await store.open()

    # 세마포어
    semaphore = SiteAwareSemaphore(
        max_per_site=config.run.parallel,
        global_max=config.run.parallel,
    )

    # task_id 필터 적용
    if task_ids:
        task_list = [t for t in registry.all() if t.task_id in task_ids]
        missing = set(task_ids) - {t.task_id for t in task_list}
        if missing:
            log.warning("존재하지 않는 task_id", missing=sorted(missing))
        log.info("task_id 필터 적용", count=len(task_list), ids=task_ids)
    else:
        task_list = registry.all()
    coros = [
        run_single_task(task, config, semaphore, store)
        for task in task_list
    ]

    all_results_raw = await asyncio.gather(*coros, return_exceptions=True)

    results: list[EvalResult] = []
    for r in all_results_raw:
        if isinstance(r, Exception):
            log.error("태스크 예외", error=str(r))
        elif r is not None:
            results.append(r)

    # 집계 & 보고
    metrics = aggregate(results)
    out_dir = Path(config.run.results_dir) / config.run.run_id

    # JSON 내보내기
    export_json(results, metrics, str(out_dir / "results.json"))

    # CSV 내보내기
    export_csv(results, str(out_dir / "results.csv"))

    # 대시보드
    if results:
        agent_id = results[0].agent_id
        generate_dashboard(
            results,
            metrics,
            config.run.run_id,
            agent_id,
            str(out_dir / "dashboard.html"),
        )

    await store.close()

    log.info(
        "벤치마크 완료",
        total=metrics.total,
        passed=metrics.passed,
        success_rate=f"{metrics.success_rate:.1%}",
        total_cost=f"${metrics.total_cost:.4f}",
    )
    return results


# ------------------------------------------------------------------
# CLI
# ------------------------------------------------------------------

@click.group()
def cli() -> None:
    """Korean Agent Benchmark CLI."""


@cli.command()
@click.option("--config", "-c", default="configs/default.yaml", help="설정 파일 경로")
@click.option("--tasks", "-t", default=None, help="태스크 파일/디렉터리 경로 (설정 파일 override)")
@click.option("--agent", "-a", default=None, help="에이전트 유형 ('claude', 'openai', 'gemini', 'openrouter', 'vertexai', 'gemma', 'generic')")
@click.option("--model", "-m", default=None, help="모델 ID override (e.g. claude-opus-4-6, gpt-4o)")
@click.option("--task-id", "task_ids", multiple=True, type=int, help="실행할 task_id (여러 개 가능, 생략 시 전체)")
@click.option("--task-range", "task_range", nargs=2, type=int, default=None, help="task_id 범위 (예: --task-range 1001 1038, 양 끝 포함)")
@click.option("--parallel", "-p", default=None, type=int, help="병렬 실행 수")
@click.option("--resume", "-r", is_flag=True, help="이전 실행 이어받기")
@click.option("--run-id", default=None, help="실행 ID (지정하지 않으면 자동 생성)")
@click.option("--results-dir", default=None, help="결과 저장 디렉터리")
@click.option("--headed", is_flag=True, help="브라우저를 화면에 표시하여 실행 (시각적 디버깅)")
@click.option("--slow-mo", default=0, type=int, help="액션 간 지연(ms) — --headed와 함께 사용 권장")
@click.option("--temperature", default=None, type=float, help="샘플링 온도 (기본값: 0.0, 재현성을 위해 0 권장)")
@click.option("--base-url", default=None, help="OpenAI-compatible 엔드포인트 URL (Ollama 등)")
@click.option("--log-level", default="INFO", help="로그 레벨 (DEBUG/INFO/WARNING/ERROR)")
@click.option("--json-log", is_flag=True, help="JSON 형식 로그 출력")
def run(
    config: str,
    tasks: str | None,
    agent: str | None,
    model: str | None,
    task_ids: tuple[int, ...],
    task_range: tuple[int, int] | None,
    parallel: int | None,
    resume: bool,
    run_id: str | None,
    results_dir: str | None,
    headed: bool,
    slow_mo: int,
    temperature: float | None,
    base_url: str | None,
    log_level: str,
    json_log: bool,
) -> None:
    """벤치마크를 실행한다.

    예시:
      kab run --task-id 2001 --agent claude --model claude-sonnet-4-20250514
      kab run --task-id 2001 --agent gemini --headed --slow-mo 500
      kab run --task-id 1001 --task-id 1002 --task-id 2001
      kab run --task-range 1001 1038
      kab run --agent openai      --model gpt-4o
      kab run --agent openrouter  --model anthropic/claude-sonnet-4-5
      kab run --agent openrouter  --model google/gemini-2.5-flash
      kab run --agent gemma  --model gemma3:4b
      kab run --agent gemma  --model gemma3:4b --base-url http://localhost:11434/v1
    """
    setup_logging(level=log_level, json_format=json_log)

    cfg = load_config(config)

    # CLI 옵션으로 설정 override
    if tasks:
        cfg.run.task_path = tasks
    if agent:
        cfg.run.agent = agent
    if model:
        cfg.agent.model = model
    if parallel is not None:
        cfg.run.parallel = parallel
    if resume:
        cfg.run.resume = True
    if run_id:
        cfg.run.run_id = run_id
    if results_dir:
        cfg.run.results_dir = results_dir
    if headed:
        cfg.env.headless = False
    if slow_mo:
        cfg.env.slow_mo = slow_mo
    if temperature is not None:
        cfg.agent.temperature = temperature
    if base_url:
        cfg.agent.base_url = base_url

    ids: list[int] | None = None
    if task_range:
        ids = list(range(task_range[0], task_range[1] + 1))
    if task_ids:
        ids = list(ids or []) + list(task_ids)
    asyncio.run(run_benchmark(cfg, task_ids=ids))


@cli.command()
@click.option("--tasks", "-t", default="tasks/task_examples.json", help="태스크 파일 경로")
def validate(tasks: str) -> None:
    """태스크 파일의 스키마를 검증한다."""
    setup_logging()
    from kab.tasks.loader import load_tasks as _load

    loaded = _load(tasks)
    click.echo(f"✓ {len(loaded)}개 태스크 검증 완료")


@cli.command()
@click.option("--tasks", "-t", default="tasks/task_examples.json", help="태스크 파일 경로")
def stats(tasks: str) -> None:
    """태스크 통계를 출력한다."""
    setup_logging()
    from kab.tasks.loader import load_tasks as _load
    from kab.tasks.registry import TaskRegistry as _Reg

    loaded = _load(tasks)
    registry = _Reg(loaded)
    summary = registry.summary()

    click.echo(f"\n총 태스크: {summary['total']}")
    for group_name, group_data in [
        ("사이트별", summary["by_site"]),
        ("난이도별", summary["by_difficulty"]),
        ("카테고리별", summary["by_category"]),
        ("평가타입별", summary["by_eval_type"]),
    ]:
        click.echo(f"\n{group_name}:")
        for key, count in sorted(group_data.items()):
            click.echo(f"  {key}: {count}")


if __name__ == "__main__":
    cli()
