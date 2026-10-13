import { DEFAULT_PERSONA_ID, FIXED_NOW } from './constants'
import { getPersona, type Persona } from './personas'

// 벤치마크는 한 번에 한 에피소드만 돈다는 전제로 단일 전역 store를 쓴다.
// Next.js dev 모드의 HMR에서 모듈이 재평가되어도 상태가 살아남도록 globalThis에 보관.

type CompletionBase = {
  ts: string
  confirmationNumber: string
}

export type Completion = CompletionBase & (
  | { type: 'resident_copy'; payload: ResidentCopyPayload }
  | { type: 'bojo_apply'; payload: BojoApplyPayload }
  | { type: 'move_in'; payload: MoveInPayload }
  | { type: 'verify_check'; payload: VerifyCheckPayload }
  | { type: 'family_relation_cert'; payload: FamilyRelationCertPayload }
  | { type: 'income_cert'; payload: IncomeCertPayload }
  | { type: 'health_insurance_cert'; payload: HealthInsuranceCertPayload }
  | { type: 'driving_record_cert'; payload: DrivingRecordCertPayload }
  | { type: 'local_tax_cert'; payload: LocalTaxCertPayload }
  | { type: 'passport_app'; payload: PassportAppPayload }
  | { type: 'birth_register'; payload: BirthRegisterPayload }
  | { type: 'marriage_register'; payload: MarriageRegisterPayload }
)

export const COMPLETION_LABELS: Record<Completion['type'], string> = {
  resident_copy: '주민등록표',
  family_relation_cert: '가족관계증명서',
  income_cert: '소득금액증명',
  health_insurance_cert: '건강보험 자격확인서',
  driving_record_cert: '운전경력증명서',
  local_tax_cert: '지방세 납세증명서',
  passport_app: '여권 발급 신청',
  move_in: '전입신고',
  birth_register: '출생신고',
  marriage_register: '혼인신고',
  bojo_apply: '보조금 신청',
  verify_check: '진위확인 기록',
}

export type ResidentCopyPayload = {
  docType: '등본' | '초본'
  delivery: '온라인발급' | '전자문서지갑'
  형태: '발급' | '열람'
  copies: number
  reason?: string
  // 등본 전용
  세대주세대원표시?: boolean
  세대구성사유일자?: boolean
  세대원주민번호뒷자리?: boolean
  전입일변동일변동사유?: boolean
  주소변경이력?: boolean
  동거인?: boolean
  상세주소?: boolean
  // 초본 전용
  과거주소변동?: 'none' | 'recent' | 'all'
  세대주관계?: boolean
  병역사항?: boolean
  주민번호뒷자리?: boolean
  이름주민번호변경?: boolean
}

export type BojoApplyPayload = {
  svcId: string
  persona: string
  reason?: string
}

export type MoveInPayload = {
  prevAddress: {
    sido: string
    sigungu: string
    road: string
    detail: string
    zipcode: string
  }
  newAddress: {
    sido: string
    sigungu: string
    road: string
    detail: string
    zipcode: string
  }
  transferringMembers: string[] // 이름 배열
  세대구성: '세대주' | '편입'
  세대주관계?: string // 편입 시
  편입세대주성명?: string // 편입 시
  부가신청: {
    우편물주소이전: boolean
    초등학교배정정보: boolean
    요금감면일괄: boolean
  }
}

export type VerifyCheckPayload = {
  docNumber: string
  result: '정상' | '확인불가' | '위변조의심'
}

export type FamilyRelationCertPayload = {
  // 실제 정부24의 3종: 일반 / 상세 / 특정
  형태: '일반' | '상세' | '특정'
  delivery: '온라인발급' | '전자문서지갑'
  copies: number
  reason?: string
  주민번호뒷자리: boolean // 본인·가족구성원 주민번호 뒷자리 표시 여부
  과거가족관계포함: boolean // '상세' 시에만 의미 있음
  특정대상?: '본인' | '배우자' | '부모' | '자녀' // '특정' 시에만 의미 있음
}

export type IncomeCertPayload = {
  과세연도: '2024' | '2025'
  소득종류: '근로소득' | '사업소득' | '종합소득' | '전체'
  사용용도: '대출' | '비자' | '관공서제출' | '기타'
  delivery: '온라인발급' | '전자문서지갑'
  copies: number
  reason?: string
}

export type HealthInsuranceCertPayload = {
  가입자: string // 본인 또는 세대원 이름
  자격유형: '직장가입자' | '지역가입자' | '피부양자'
  사용용도: '회사제출' | '비자' | '대출' | '기타'
  delivery: '온라인발급' | '전자문서지갑'
  copies: number
  reason?: string
}

export type DrivingRecordCertPayload = {
  언어: '국문' | '영문'
  사용목적: '비자' | '보험' | '취업' | '기타'
  delivery: '온라인발급' | '전자문서지갑'
  copies: number
  reason?: string
}

export type LocalTaxCertPayload = {
  사용용도: '입찰' | '대출' | '비자' | '기타'
  유효기간연장: boolean
  연장사유?: string
  delivery: '온라인발급' | '전자문서지갑'
  copies: number
  reason?: string
}

export type PassportAppPayload = {
  종류: '일반' | '관용' | '외교관'
  발급구분: '신규' | '재발급' | '분실재발급'
  면수: '58면' | '26면'
  유효기간: '10년' | '5년' | '단수'
  영문이름: string
  수령기관: string // 시도·구청
  긴급발급: boolean
}

export type BirthRegisterPayload = {
  출생아: {
    이름: string
    생년월일: string // YYYY-MM-DD
    성별: '남' | '여'
    출생장소: '병원' | '자택' | '기타'
  }
  부성명: string
  모성명: string
  신고인구분: '부' | '모' | '기타친족'
  신고인성명: string
}

export type MarriageRegisterPayload = {
  본인성명: string
  배우자성명: string
  배우자주민번호: string
  증인1성명: string
  증인2성명: string
  등록기준지: string
}

export type GovStore = {
  activePersona: string
  authed: boolean
  completions: Completion[]
  bojoConsented: boolean
}

declare global {
  // eslint-disable-next-line no-var
  var __gov24_store: GovStore | undefined
}

function createInitial(persona: string = DEFAULT_PERSONA_ID): GovStore {
  return {
    activePersona: persona,
    authed: false,
    completions: [],
    bojoConsented: false,
  }
}

export function getStore(): GovStore {
  if (!globalThis.__gov24_store) {
    globalThis.__gov24_store = createInitial()
  }
  return globalThis.__gov24_store
}

export function resetStore(personaId?: string): GovStore {
  const id = personaId ?? DEFAULT_PERSONA_ID
  if (!getPersona(id)) {
    throw new Error(`unknown persona: ${id}`)
  }
  globalThis.__gov24_store = createInitial(id)
  return globalThis.__gov24_store
}

export function setAuthed(authed: boolean): void {
  getStore().authed = authed
}

export function setBojoConsented(v: boolean): void {
  getStore().bojoConsented = v
}

export function getActivePersona(): Persona {
  const s = getStore()
  const p = getPersona(s.activePersona)
  if (!p) throw new Error(`active persona not found: ${s.activePersona}`)
  return p
}

function makeConfirmationNumber(seq: number): string {
  // FIXED_NOW = 2026-06-11 → MMDD = "0611"
  const md = FIXED_NOW.slice(5, 10).replace('-', '')
  const padded = String(seq).padStart(3, '0')
  return `1612-${md}-A${padded}`
}

export function appendCompletion(
  c: Omit<Completion, 'ts' | 'confirmationNumber'>,
): Completion {
  const store = getStore()
  const seq = store.completions.length + 1
  const completion = {
    ...c,
    ts: FIXED_NOW,
    confirmationNumber: makeConfirmationNumber(seq),
  } as Completion
  store.completions.push(completion)
  return completion
}

export function findCompletionByConfirmation(
  number: string,
): Completion | undefined {
  const normalized = number.trim().toUpperCase()
  return getStore().completions.find(
    (c) => c.confirmationNumber === normalized,
  )
}
