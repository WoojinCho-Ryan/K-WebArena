"""한국어 텍스트 처리 유틸리티."""
from __future__ import annotations

import regex  # regex 패키지 (유니코드 카테고리 지원)

__all__ = ["normalize_korean_text", "is_korean", "extract_korean"]

# 정규화 시 제거할 문자: 공백, 특수문자 (한글·영문·숫자 외)
_STRIP_PATTERN = regex.compile(r"[\s\p{P}\p{S}]+")

# 한글 범위
_KOREAN_PATTERN = regex.compile(r"[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]+")


def normalize_korean_text(text: str) -> str:
    """한국어 텍스트를 정규화한다.

    공백과 특수문자를 제거하고 소문자로 변환한다.
    한글 자모·완성형 문자는 보존한다.

    Args:
        text: 원본 텍스트.

    Returns:
        정규화된 텍스트.
    """
    return _STRIP_PATTERN.sub("", text).lower()


def is_korean(text: str) -> bool:
    """텍스트에 한글이 포함되어 있는지 확인한다.

    Args:
        text: 확인할 텍스트.

    Returns:
        한글이 포함되면 True.
    """
    return bool(_KOREAN_PATTERN.search(text))


def extract_korean(text: str) -> str:
    """텍스트에서 한글 부분만 추출한다.

    Args:
        text: 원본 텍스트.

    Returns:
        한글 문자열 (공백으로 연결).
    """
    return " ".join(_KOREAN_PATTERN.findall(text))
