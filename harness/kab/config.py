"""KAB 전체 실행 설정 모듈.

Pydantic Settings 기반으로 YAML 파일 및 환경변수 로드를 지원한다.
"""
from __future__ import annotations

import uuid
from pathlib import Path
from typing import Any

import yaml
from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

__all__ = [
    "RunConfig",
    "AgentConfig",
    "EnvConfig",
    "EvalConfig",
    "KABConfig",
    "load_config",
]


class RunConfig(BaseSettings):
    """벤치마크 실행 전반 설정."""

    model_config = SettingsConfigDict(extra="forbid", env_prefix="KAB_RUN_")

    task_path: str = Field(
        default="tasks/task_examples.json",
        description="태스크 JSON 파일 또는 디렉터리 경로",
    )
    config_path: str = Field(default="configs/default.yaml", description="설정 파일 경로")
    agent: str = Field(default="claude", description="사용할 에이전트 유형 (claude/openai/generic)")
    parallel: int = Field(default=1, ge=1, description="병렬 실행 수")
    resume: bool = Field(default=False, description="이전 실행 결과를 이어받아 실행")
    run_id: str = Field(default_factory=lambda: uuid.uuid4().hex[:8], description="실행 고유 ID")
    results_dir: str = Field(default="results", description="결과 저장 디렉터리")
    max_steps: int = Field(default=20, ge=1, description="태스크당 최대 스텝 수")
    timeout: int = Field(default=300, ge=1, description="태스크당 최대 실행 시간(초)")


class AgentConfig(BaseSettings):
    """에이전트 설정."""

    model_config = SettingsConfigDict(extra="forbid", env_prefix="KAB_AGENT_")

    model: str = Field(default="claude-sonnet-4-20250514", description="사용할 모델 ID")
    api_key: str = Field(default="", description="API 키 (빈 문자열이면 환경변수에서 자동 로드)")
    temperature: float = Field(default=0.0, ge=0.0, le=2.0, description="샘플링 온도")
    observation_modes: list[str] = Field(
        default=["screenshot", "axtree"],
        description="관찰 모드 목록 (screenshot/axtree/dom)",
    )
    base_url: str = Field(default="", description="OpenAI-compatible 엔드포인트 (generic 에이전트)")
    max_tokens: int = Field(default=4096, ge=1, description="최대 출력 토큰 수")
    stream: bool = Field(default=False, description="OpenAI-compatible streaming 응답 사용")
    top_p: float | None = Field(default=None, ge=0.0, le=1.0, description="nucleus sampling top_p")
    top_k: int | None = Field(default=None, ge=-1, description="sampling top_k")
    extra_body: dict[str, Any] = Field(
        default_factory=dict,
        description="OpenAI-compatible 요청에 병합할 모델별 추가 필드",
    )

    @field_validator("observation_modes")
    @classmethod
    def validate_modes(cls, v: list[str]) -> list[str]:
        """허용된 관찰 모드만 사용 가능."""
        allowed = {"screenshot", "axtree", "dom"}
        for mode in v:
            if mode not in allowed:
                raise ValueError(f"허용되지 않는 관찰 모드: {mode!r}. 허용: {allowed}")
        return v


class EnvConfig(BaseSettings):
    """실행 환경 설정."""

    model_config = SettingsConfigDict(extra="forbid", env_prefix="KAB_ENV_")

    mysql_host: str = Field(default="localhost", description="MySQL 호스트")
    mysql_port: int = Field(default=3306, description="MySQL 포트")
    mysql_db: str = Field(default="gnuboard", description="MySQL 데이터베이스 이름")
    mysql_user: str = Field(default="root", description="MySQL 사용자")
    mysql_password: str = Field(default="root", description="MySQL 비밀번호")
    headless: bool = Field(default=True, description="헤드리스 브라우저 실행 여부")
    slow_mo: int = Field(default=0, ge=0, description="액션 간 지연(ms) — headed 시각화에 유용")
    viewport_width: int = Field(default=1280, ge=800, description="뷰포트 너비(px)")
    viewport_height: int = Field(default=720, ge=600, description="뷰포트 높이(px)")
    benchmark_reset_token: str = Field(
        default="benchmark-reset-2024",
        description="벤치마크 리셋 엔드포인트 인증 토큰",
    )
    benchmark_base_url: str = Field(
        default="http://localhost",
        description="벤치마크 사이트 베이스 URL (포트 제외)",
    )


class EvalConfig(BaseSettings):
    """평가 설정."""

    model_config = SettingsConfigDict(extra="forbid", env_prefix="KAB_EVAL_")

    judge_model: str = Field(
        default="claude-sonnet-4-20250514",
        description="LLM 심판 모델 ID",
    )
    fuzzy_threshold: float = Field(
        default=0.8,
        ge=0.0,
        le=1.0,
        description="퍼지 매칭 임계값 (0.0~1.0)",
    )


class KABConfig(BaseSettings):
    """KAB 전체 통합 설정."""

    model_config = SettingsConfigDict(extra="forbid")

    run: RunConfig = Field(default_factory=RunConfig)
    agent: AgentConfig = Field(default_factory=AgentConfig)
    env: EnvConfig = Field(default_factory=EnvConfig)
    eval: EvalConfig = Field(default_factory=EvalConfig)


def _deep_merge(base: dict[str, Any], override: dict[str, Any]) -> dict[str, Any]:
    """딕셔너리를 재귀적으로 병합한다 (override 우선)."""
    result = base.copy()
    for key, value in override.items():
        if key in result and isinstance(result[key], dict) and isinstance(value, dict):
            result[key] = _deep_merge(result[key], value)
        else:
            result[key] = value
    return result


def load_config(config_path: str | None = None) -> KABConfig:
    """YAML 설정 파일을 로드하여 KABConfig를 반환한다.

    Args:
        config_path: YAML 설정 파일 경로. None이면 기본 설정 사용.

    Returns:
        KABConfig 인스턴스.
    """
    data: dict[str, Any] = {}
    if config_path:
        path = Path(config_path)
        if path.exists():
            with path.open(encoding="utf-8") as f:
                data = yaml.safe_load(f) or {}

    return KABConfig.model_validate(data)
