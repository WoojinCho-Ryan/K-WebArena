"""에이전트 팩토리.

AgentConfig를 받아 알맞은 에이전트 인스턴스를 생성한다.

지원 에이전트 유형:
  claude      — Anthropic Claude (ANTHROPIC_API_KEY 필요)
  openai      — OpenAI GPT      (OPENAI_API_KEY 필요)
  gemini      — Google Gemini   (GOOGLE_API_KEY 필요, OpenAI 호환 엔드포인트 사용)
  openrouter  — OpenRouter      (OPENROUTER_API_KEY 필요, OpenAI 호환 엔드포인트 사용)
  generic     — OpenAI-compatible 로컬/기타 서버 (Ollama, vLLM 등)
"""
from __future__ import annotations

import os

import structlog

from kab.agents.base import BaseAgent
from kab.config import AgentConfig

__all__ = ["AgentFactory"]

log = structlog.get_logger(__name__)

# Gemini OpenAI-compatible 엔드포인트
_GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/"

# Ollama 기본 엔드포인트
_OLLAMA_BASE_URL = "http://localhost:11434/v1"

# OpenRouter 엔드포인트
_OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"

# 지원 에이전트 유형 목록 (오류 메시지용)
_SUPPORTED = "'claude', 'openai', 'gemini', 'openrouter', 'vertexai', 'gemma', 'generic'"


class AgentFactory:
    """에이전트 인스턴스를 생성하는 팩토리."""

    @staticmethod
    def create(config: AgentConfig, agent_type: str = "claude") -> BaseAgent:
        """설정과 에이전트 유형으로 에이전트를 생성한다.

        Args:
            config: AgentConfig 인스턴스.
            agent_type: 에이전트 유형.
                - 'claude' / 'anthropic'  → ClaudeAgent  (ANTHROPIC_API_KEY)
                - 'openai' / 'gpt'        → OpenAIAgent  (OPENAI_API_KEY)
                - 'gemini' / 'google'     → OpenAIAgent  (GOOGLE_API_KEY, Gemini 엔드포인트)
                - 'generic' / 'ollama' / 'vllm' / 'local' → GenericAgent

        Returns:
            BaseAgent 인스턴스.

        Raises:
            ValueError: 알 수 없는 에이전트 유형일 때.
        """
        agent_type = agent_type.lower().strip()

        if agent_type in ("claude", "anthropic"):
            from kab.agents.claude_agent import ClaudeAgent
            agent = ClaudeAgent(config)
            log.info("ClaudeAgent 생성", model=config.model)
            return agent

        elif agent_type in ("openai", "gpt"):
            from kab.agents.openai_agent import OpenAIAgent
            agent = OpenAIAgent(config)
            log.info("OpenAIAgent 생성", model=config.model)
            return agent

        elif agent_type in ("openrouter",):
            # OpenRouter: OpenAI SDK + OpenRouter 호환 엔드포인트
            # API 키: config.api_key > OPENROUTER_API_KEY 환경변수
            from kab.agents.openai_agent import OpenAIAgent

            or_key = config.api_key or os.environ.get("OPENROUTER_API_KEY", "")
            if not or_key:
                raise ValueError(
                    "OpenRouter 에이전트를 사용하려면 아래 중 하나를 설정하세요.\n"
                    "  $env:OPENROUTER_API_KEY='sk-or-...'  (PowerShell)\n"
                    "  export OPENROUTER_API_KEY='sk-or-...' (bash/zsh)"
                )

            base_url = config.base_url or _OPENROUTER_BASE_URL
            or_config = config.model_copy(update={"api_key": or_key})
            agent = OpenAIAgent(or_config, base_url=base_url)
            log.info("OpenRouterAgent 생성 (OpenAI 호환)", model=config.model, base_url=base_url)
            return agent

        elif agent_type in ("gemini", "google"):
            # Google Gemini: OpenAI SDK + Gemini 호환 엔드포인트
            # API 키: config.api_key > GOOGLE_API_KEY 환경변수
            from kab.agents.openai_agent import OpenAIAgent

            gemini_key = (
                config.api_key
                or os.environ.get("GEMINI_API_KEY", "")
                or os.environ.get("GOOGLE_API_KEY", "")
            )
            if not gemini_key:
                raise ValueError(
                    "Gemini 에이전트를 사용하려면 아래 중 하나를 설정하세요.\n"
                    "  $env:GEMINI_API_KEY='AI...'   (PowerShell)\n"
                    "  $env:GOOGLE_API_KEY='AI...'   (PowerShell)\n"
                    "  export GEMINI_API_KEY='AI...' (bash/zsh)"
                )

            # api_key를 Gemini 키로 교체한 새 config 생성
            gemini_config = config.model_copy(update={"api_key": gemini_key})
            agent = OpenAIAgent(gemini_config, base_url=_GEMINI_BASE_URL)
            log.info("GeminiAgent 생성 (OpenAI 호환)", model=config.model, base_url=_GEMINI_BASE_URL)
            return agent

        elif agent_type in ("vertexai", "vertex"):
            # Vertex AI: google-auth로 ADC 토큰을 가져와 Bearer로 사용
            return AgentFactory._create_vertexai(config)

        elif agent_type in ("gemma",):
            # Gemma: Ollama 로컬 서버를 OpenAI 호환 엔드포인트로 사용
            from kab.agents.openai_agent import OpenAIAgent

            base_url = config.base_url or _OLLAMA_BASE_URL
            # Ollama는 API 키가 필요 없으므로 더미값 사용
            ollama_config = config.model_copy(update={"api_key": config.api_key or "ollama"})
            agent = OpenAIAgent(ollama_config, base_url=base_url)
            log.info("GemmaAgent 생성 (Ollama)", model=config.model, base_url=base_url)
            return agent

        elif agent_type in ("generic", "local", "ollama", "vllm"):
            from kab.agents.generic_agent import GenericAgent
            agent = GenericAgent(config)
            log.info("GenericAgent 생성", model=config.model, base_url=config.base_url)
            return agent

        else:
            raise ValueError(
                f"알 수 없는 에이전트 유형: {agent_type!r}.\n"
                f"허용: {_SUPPORTED}\n\n"
                "사용 예시:\n"
                "  kab run --agent claude      --model claude-sonnet-4-20250514\n"
                "  kab run --agent openai      --model gpt-4o\n"
                "  kab run --agent gemini      --model gemini-2.5-flash-lite\n"
                "  kab run --agent openrouter  --model anthropic/claude-sonnet-4-5\n"
                "  kab run --agent openrouter  --model google/gemini-2.5-flash\n"
                "  kab run --agent vertexai    --model google/gemini-2.0-flash-001\n"
                "  kab run --agent gemma       --model gemma3:4b\n"
                "  kab run --agent generic     --model llama3.2  # Ollama 등"
            )

    @staticmethod
    def _create_vertexai(config: AgentConfig) -> "BaseAgent":
        """Vertex AI OpenAI-compatible 엔드포인트로 에이전트를 생성한다."""
        # 1. API 키 확인 (config.api_key 또는 VERTEXAI_API_KEY)
        vertex_api_key = (
            config.api_key
            or os.environ.get("VERTEXAI_API_KEY", "")
        )

        # 환경변수 또는 config에서 프로젝트/리전 읽기
        project = os.environ.get("GOOGLE_CLOUD_PROJECT", "")
        location = os.environ.get("GOOGLE_CLOUD_LOCATION", "us-central1")

        access_token = ""
        if not vertex_api_key:
            # API 키가 없으면 ADC(Application Default Credentials)로 토큰 발급 시도
            try:
                import google.auth
                import google.auth.transport.requests
                credentials, project_id = google.auth.default(
                    scopes=["https://www.googleapis.com/auth/cloud-platform"]
                )
                credentials.refresh(google.auth.transport.requests.Request())
                access_token = credentials.token
                project = project or project_id or ""
            except ImportError:
                raise ImportError(
                    "Vertex AI ADC 인증을 위해 google-auth 패키지가 필요합니다:\n"
                    "  pip install google-auth\n"
                    "또는 API 키를 사용하려면 $env:VERTEXAI_API_KEY를 설정하세요."
                )
            except Exception as e:
                raise ValueError(
                    f"ADC 인증 실패: {e}\n"
                    "Vertex AI를 사용하려면 'gcloud auth application-default login'을 실행하거나 "
                    "$env:VERTEXAI_API_KEY를 설정하세요."
                )

        if not project:
            raise ValueError(
                "Vertex AI 프로젝트 ID를 찾을 수 없습니다.\n"
                "  $env:GOOGLE_CLOUD_PROJECT='your-project-id' 를 설정하세요."
            )

        # API 키를 사용하는 경우 base_url에 ?key=... 추가
        if vertex_api_key:
            base_url = (
                config.base_url
                or f"https://{location}-aiplatform.googleapis.com/v1beta1/projects/{project}/locations/{location}/endpoints/openapi?key={vertex_api_key}"
            )
            # OpenAI 클라이언트는 api_key를 Bearer로 보내는데, 
            # ?key= 가 있으면 Bearer를 무시하거나 오류가 날 수 있음. 
            # 일단 더미값 또는 키 중복 사용 시도
            api_key = "none" 
        else:
            base_url = (
                config.base_url
                or f"https://{location}-aiplatform.googleapis.com/v1beta1/projects/{project}/locations/{location}/endpoints/openapi"
            )
            api_key = access_token

        from kab.agents.openai_agent import OpenAIAgent
        vertex_config = config.model_copy(update={"api_key": api_key})
        agent = OpenAIAgent(vertex_config, base_url=base_url)
        log.info(
            "VertexAIAgent 생성",
            model=config.model,
            project=project,
            location=location,
            auth_type="API_KEY" if vertex_api_key else "ADC_TOKEN",
        )
        return agent
