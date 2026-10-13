// 결정성 보장용 고정 시각. 절대 new Date()를 사용하지 말 것.
export const FIXED_NOW = '2026-06-11T10:00:00+09:00'

export const RESET_TOKEN =
  process.env.BENCHMARK_RESET_TOKEN ?? 'benchmark-reset-2024'

export const DEFAULT_PERSONA_ID = 'p_youth_seoul'
