"""KAB 태스크 스키마 정의.

task_examples.json의 각 항목에 대한 Pydantic 모델을 정의한다.
evaluation 타입별 필수 필드를 model_validator로 검증한다.
"""
from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field, model_validator

__all__ = [
    "StringMatchAnswers",
    "Evaluation",
    "SetupDataItem",
    "TaskDefinition",
]

# 허용된 평가 타입
EvalType = Literal[
    "string_match",
    "sql_check",
    "local_storage_check",
    "llm_judge",
    "state_assert",
    "local_storage_and_string_match",
]

# 허용된 난이도
Difficulty = Literal["easy", "normal", "medium", "hard"]


class StringMatchAnswers(BaseModel):
    """string_match 평가의 기준 답안 구조."""

    model_config = {"extra": "forbid"}

    must_contain: list[str] = Field(
        default_factory=list,
        description="에이전트 답변에 반드시 포함되어야 하는 문자열 목록",
    )
    must_not_contain: list[str] = Field(
        default_factory=list,
        description="에이전트 답변에 포함되면 즉시 실패 처리되는 문자열 목록",
    )
    fuzzy_match: list[str] = Field(
        default_factory=list,
        description="퍼지 매칭 후보 목록 (하나 이상 임계값 이상이면 통과)",
    )

    @model_validator(mode="after")
    def validate_not_empty(self) -> "StringMatchAnswers":
        """must_contain 또는 fuzzy_match 중 하나는 비어있지 않아야 한다."""
        if not self.must_contain and not self.fuzzy_match:
            raise ValueError("must_contain 또는 fuzzy_match 중 하나 이상 지정해야 합니다.")
        return self


class Evaluation(BaseModel):
    """태스크 평가 설정."""

    model_config = {"extra": "forbid"}

    type: EvalType = Field(description="평가 방식 유형")

    # string_match 전용 (local_storage_and_string_match에서도 사용)
    reference_answers: StringMatchAnswers | None = Field(
        default=None,
        description="[string_match, local_storage_and_string_match] 기준 답안",
    )

    # sql_check 전용
    sql_query: str | None = Field(
        default=None,
        description="[sql_check] 실행할 SQL 쿼리",
    )
    expected_result: str | None = Field(
        default=None,
        description="[sql_check] 기대 결과 표현식 (e.g. '> 0', '>= 1', '== 5')",
    )

    # local_storage_check 전용 (local_storage_and_string_match에서도 사용)
    key: str | None = Field(
        default=None,
        description="[local_storage_check, local_storage_and_string_match] localStorage 키",
    )
    eval_function: str | None = Field(
        default=None,
        description="[local_storage_check, local_storage_and_string_match] 평가 함수 호출 문자열 (e.g. \"check_timetable('운영체제', '컴퓨터공학부')\")",
    )

    # llm_judge 전용
    criteria: str | None = Field(
        default=None,
        description="[llm_judge] LLM 심판에게 전달할 평가 기준",
    )

    # state_assert 전용 (gov24 등 서버 사이드 상태 기록형 사이트)
    reset_endpoint: str | None = Field(
        default=None,
        description="[state_assert] 태스크 수행 전 초기화할 reset 엔드포인트 URL",
    )
    reset_body: dict[str, Any] | None = Field(
        default=None,
        description="[state_assert] reset 시 함께 POST할 본문 (예: {\"persona\": \"p_youth_seoul\"})",
    )
    state_endpoint: str | None = Field(
        default=None,
        description="[state_assert] 태스크 수행 후 상태를 조회할 GET 엔드포인트 URL",
    )
    jsonpath_match: dict[str, Any] | None = Field(
        default=None,
        description="[state_assert] state JSON에서 (jsonpath, 기대값) 쌍이 모두 일치해야 통과",
    )

    @model_validator(mode="after")
    def validate_type_fields(self) -> "Evaluation":
        """평가 타입별 필수 필드를 검증한다."""
        if self.type == "string_match":
            if self.reference_answers is None:
                raise ValueError("string_match 평가에는 reference_answers가 필요합니다.")

        elif self.type == "sql_check":
            if not self.sql_query:
                raise ValueError("sql_check 평가에는 sql_query가 필요합니다.")
            if not self.expected_result:
                raise ValueError("sql_check 평가에는 expected_result가 필요합니다.")

        elif self.type == "local_storage_check":
            if not self.key:
                raise ValueError("local_storage_check 평가에는 key가 필요합니다.")
            if not self.eval_function:
                raise ValueError("local_storage_check 평가에는 eval_function이 필요합니다.")

        elif self.type == "llm_judge":
            if not self.criteria:
                raise ValueError("llm_judge 평가에는 criteria가 필요합니다.")

        elif self.type == "state_assert":
            if not self.state_endpoint:
                raise ValueError("state_assert 평가에는 state_endpoint가 필요합니다.")
            if not self.jsonpath_match:
                raise ValueError("state_assert 평가에는 jsonpath_match가 필요합니다.")

        elif self.type == "local_storage_and_string_match":
            if not self.key:
                raise ValueError("local_storage_and_string_match 평가에는 key가 필요합니다.")
            if not self.eval_function:
                raise ValueError("local_storage_and_string_match 평가에는 eval_function이 필요합니다.")
            if self.reference_answers is None:
                raise ValueError("local_storage_and_string_match 평가에는 reference_answers가 필요합니다.")

        return self


class SetupDataItem(BaseModel):
    """시간표 등 사전 데이터 주입 항목."""

    model_config = {"extra": "allow"}  # 필드가 태스크마다 다양함

    id: int = Field(description="과목 고유 ID")
    course_name: str = Field(description="과목명")
    time_info: str | None = Field(default=None, description="시간 정보 텍스트")
    time_json: str | None = Field(default=None, description="시간 정보 JSON 문자열")
    dept: str | None = Field(default=None, description="개설 학과")

    def extra_fields(self) -> dict[str, Any]:
        """Pydantic 정의 외의 추가 필드를 반환한다."""
        defined = {"id", "course_name", "time_info", "time_json", "dept"}
        return {k: v for k, v in self.__dict__.items() if k not in defined}


class TaskDefinition(BaseModel):
    """단일 벤치마크 태스크 정의."""

    model_config = {"extra": "forbid"}

    task_id: int = Field(description="태스크 고유 번호")
    intent: str = Field(description="에이전트에게 전달할 한국어 지시문")
    sites: list[str] = Field(description="태스크가 속한 사이트 목록 (e.g. ['alltime'])")
    start_url: str = Field(description="에이전트가 시작할 URL")
    require_login: bool = Field(default=False, description="로그인 필요 여부")
    difficulty: Difficulty | None = Field(default=None, description="optional; not provided in this release")
    evaluation: Evaluation = Field(description="평가 설정")
    image_path: str | None = Field(default=None, description="참고 이미지 경로 (시각적 태스크)")
    setup_data: list[SetupDataItem] | None = Field(
        default=None,
        description="태스크 시작 전 주입할 데이터 (시간표 등)",
    )

    @property
    def category(self) -> str:
        """태스크 카테고리 (task_id 앞 자리 기반)."""
        prefix = self.task_id // 1000
        mapping = {
            1: "course_platform",
            2: "shopping",
            3: "seller_admin",
            4: "maps",
            5: "marketplace",
            6: "civil_service",
        }
        return mapping.get(prefix, "other")

    @property
    def requires_image(self) -> bool:
        """참고 이미지가 필요한 태스크인지 여부."""
        return self.image_path is not None

    @property
    def requires_setup(self) -> bool:
        """사전 데이터 주입이 필요한 태스크인지 여부."""
        return bool(self.setup_data)
