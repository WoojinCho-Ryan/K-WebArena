# gov24 — 정부24 클론 (K-WebArena)

분기가 깊은 절차형 폼 작성과 자격·규칙 기반 추론을 측정하기 위한 정부24
포털의 결정론적(deterministic) 복제. 한국 웹 에이전트 벤치마크
K-WebArena의 일부.

## 결정성(Determinism)

- 시간은 `FIXED_NOW = 2026-06-11T10:00:00+09:00` 로 고정. `new Date()` 금지.
- 모든 상태는 단일 in-memory store (`globalThis.__gov24_store`).
- 페르소나 셋과 보조금 카탈로그는 `data/*.json` 시드. 외부 DB·외부 API 호출 없음.

## 실행

### 로컬 dev

```bash
cd gov24
npm install
npm run dev
# http://localhost:8086
```

### Docker (전체 벤치마크 스택의 일부)

루트 `docker-compose.yml`에 이미 등록됨.

```bash
docker compose up -d gov24
```

## 벤치마크 하네스 contract

### 0. 리셋

```http
POST /api/_reset
x-benchmark-token: <BENCHMARK_RESET_TOKEN>
content-type: application/json

{ "persona": "p_youth_seoul" }
```

기본 페르소나 ID는 `p_youth_seoul`. 가능한 값: `p_youth_seoul`,
`p_parent_multichild`, `p_lowincome_elder`, `p_student_family`,
`p_singleparent_disabled` (자세한 속성은 `data/personas.json` 참고).

### 1. 상태 조회

```http
GET /api/_state
```

응답:

```jsonc
{
  "activePersona": "p_youth_seoul",
  "authed": true,
  "bojoConsented": false,
  "completions": [
    {
      "type": "resident_copy",
      "ts": "2026-06-11T10:00:00+09:00",
      "payload": { /* 아래 contract 참고 */ }
    }
  ]
}
```

### 2. completion payload contract

#### `resident_copy` (등본)

```jsonc
{
  "docType": "등본",
  "형태": "발급" | "열람",
  "delivery": "온라인발급" | "전자문서지갑",
  "copies": 2,
  "reason": "회사 제출용" /* optional */,

  "세대주세대원표시": true,
  "세대구성사유일자": false,
  "세대원주민번호뒷자리": false,
  "전입일변동일변동사유": false,
  "주소변경이력": true,
  "동거인": false,
  "상세주소": true
}
```

#### `resident_copy` (초본)

```jsonc
{
  "docType": "초본",
  "형태": "발급" | "열람",
  "delivery": "온라인발급" | "전자문서지갑",
  "copies": 1,
  "reason": "병역사항 확인" /* optional */,

  "과거주소변동": "none" | "recent" | "all",
  "세대주관계": false,
  "병역사항": true,
  "주민번호뒷자리": false,
  "이름주민번호변경": false
}
```

`/minwon/resident-copy/complete` 페이지 루트에는 다음 속성이 부착됩니다:

- `data-gov24-complete="resident_copy"`
- `data-gov24-result='<payload JSON>'`

### 3. `family_relation_cert` (가족관계증명서)

```jsonc
{
  "형태": "일반" | "상세" | "특정",
  "delivery": "온라인발급" | "전자문서지갑",
  "copies": 1,
  "reason": "은행 제출용",            /* optional */
  "주민번호뒷자리": false,
  "과거가족관계포함": false,           /* 상세 형태에서만 의미 있음 */
  "특정대상": "본인"                  /* 특정 형태에서만 */
}
```

DOM 미러: `/minwon/family-relation/complete` 루트에 `data-gov24-complete="family_relation_cert"` + `data-gov24-result`.

### 4. `health_insurance_cert` (건강보험 자격확인서)

```jsonc
{
  "가입자": "김민준",
  "자격유형": "직장가입자" | "지역가입자" | "피부양자",
  "사용용도": "회사제출" | "비자" | "대출" | "기타",
  "delivery": "온라인발급" | "전자문서지갑",
  "copies": 1,
  "reason": "비자 신청용"
}
```

### 5. `driving_record_cert` (운전경력증명서)

```jsonc
{
  "언어": "국문" | "영문",
  "사용목적": "비자" | "보험" | "취업" | "기타",
  "delivery": "온라인발급" | "전자문서지갑",
  "copies": 1,
  "reason": "해외 자동차보험 가입"
}
```

### 6. `local_tax_cert` (지방세 납세증명서)

```jsonc
{
  "사용용도": "입찰" | "대출" | "비자" | "기타",
  "유효기간연장": true,
  "연장사유": "주택담보대출 심사용",     /* 연장 시 필수 */
  "delivery": "온라인발급" | "전자문서지갑",
  "copies": 1
}
```

### 7. `passport_app` (여권 발급 신청)

```jsonc
{
  "종류": "일반" | "관용" | "외교관",
  "발급구분": "신규" | "재발급" | "분실재발급",
  "면수": "58면" | "26면",
  "유효기간": "10년" | "5년" | "단수",
  "영문이름": "KIM MINJUN",
  "수령기관": "관악구청",
  "긴급발급": false
}
```

### 8. `birth_register` (출생신고)

```jsonc
{
  "출생아": {
    "이름": "박하준",
    "생년월일": "2026-06-01",
    "성별": "남" | "여",
    "출생장소": "병원" | "자택" | "기타"
  },
  "부성명": "박지훈",
  "모성명": "이서연",
  "신고인구분": "부" | "모" | "기타친족",
  "신고인성명": "이서연"
}
```

### 9. `marriage_register` (혼인신고)

```jsonc
{
  "본인성명": "김민준",
  "배우자성명": "강유진",
  "배우자주민번호": "950311-2456789",  /* 형식: 6자리-7자리 */
  "증인1성명": "김철수",
  "증인2성명": "이영희",
  "등록기준지": "서울특별시 종로구 사직로 14"
}
```

### 10. `income_cert` (소득금액증명)

```jsonc
{
  "과세연도": "2024" | "2025",
  "소득종류": "전체" | "근로소득" | "사업소득" | "종합소득",
  "사용용도": "대출" | "비자" | "관공서제출" | "기타",
  "delivery": "온라인발급" | "전자문서지갑",
  "copies": 1,
  "reason": "주택담보대출 심사용"     /* optional */
}
```

완료 페이지의 합성 금액은 `lib/income.ts`의 `syntheticIncome(persona, year, kind)` 에서 결정론적으로 계산됩니다 (페르소나 qualifications + 연도 인플레 5% 기반).

### 11. `move_in` (전입신고)

```jsonc
{
  "prevAddress": { "sido": "...", "sigungu": "...", "road": "...", "detail": "...", "zipcode": "..." },
  "newAddress":  { "sido": "...", "sigungu": "...", "road": "...", "detail": "...", "zipcode": "..." },
  "transferringMembers": ["이름1", "이름2"],
  "세대구성": "세대주" | "편입",
  "편입세대주성명": "홍길동",  /* 편입 시만 */
  "세대주관계": "자녀",       /* 편입 시만 */
  "부가신청": {
    "우편물주소이전": true,
    "초등학교배정정보": false,
    "요금감면일괄": false
  }
}
```

DOM 미러: `/minwon/move-in/complete` 루트에 `data-gov24-complete="move_in"` + `data-gov24-result` 부착.

### 12. `verify_check` (사실/진위확인)

```jsonc
{
  "docNumber": "1612-0501-A001",
  "result": "정상" | "위변조의심" | "확인불가"
}
```

DOM 미러: `/verify?docNumber=...` 결과 영역에 동일 속성 부착.
시드는 `data/verify_seed.json` (7건: 정상 5, 위변조의심 2). 시드에 없는 번호 → `확인불가`.

### 13. `bojo_apply`

```jsonc
{
  "svcId": "svc_seoul_youth_rent",
  "persona": "p_youth_seoul",
  "reason": "본인 자격 확인 후 신청" /* optional */
}
```

`/bojo24/complete` 페이지 루트:

- `data-gov24-complete="bojo_apply"`
- `data-gov24-result='<payload JSON>'`

보조금24 플로우의 채점 가능 서브 상태:

- `$.bojoConsented` (boolean) — 정보연계 동의 완료 여부
- `$.completions[*].type == "bojo_apply"` — 신청 1건당 1개
- 보조금 자격 매칭 결과는 페르소나 + `data/bojo_catalog.json`의 `match` 규칙으로 결정론적으로 산출됩니다 (`lib/matcher.ts` 참고).

## 구현 범위 (현재 PR)

- ✅ 공통 레이아웃 / 헤더 / 디자인 토큰
- ✅ 페르소나 시드 (5) + `currentBenefits`
- ✅ in-memory store + `/api/_reset` + `/api/_state`
- ✅ Mock 간편인증 `/auth` (1클릭)
- ✅ 메인 포털 `/`
- ✅ Tier 1-A: 주민등록표 등본·초본 발급 (안내 → 분기 폼 → 완료)
- ✅ 추가 발급 5종: 가족관계증명서·소득금액증명·건강보험 자격확인서·운전경력증명서·지방세 납세증명서
- ✅ 추가 신청 1종: 여권 발급 (종류·발급구분·면수·유효기간 다중 옵션)
- ✅ 추가 신고 2종: 출생신고·혼인신고
- ✅ Tier 1-B: 보조금24 (소개·동의 → 결과·필터 → 상세 → 신청 → 완료)
  - 보조금 카탈로그 18종 + `_or_` 조건을 지원하는 규칙 매칭 엔진
  - 생애주기 / 가구상황 / 관심주제 필터
- ✅ Tier 2-A: 전입신고 7단계 위저드 (신청인 → 전 주소 → 이전 세대원 → 새 주소(우편번호 더미 검색) → 세대구성 분기 → 부가신청 → 확인)
- ✅ Tier 2-B: 통합검색 `/search?q=` (민원 / 보조금 / 정보 색인 25건, 분류 탭 + 키워드 랭킹)
- ✅ Tier 2-C: 사실/진위확인 `/verify` (시드 기반 정상/위변조의심/확인불가)

## 알려진 단순화 (실제 서비스와 대조하지 않음)

- `/auth` 간편인증 기관 목록(카카오·네이버·PASS·KB·페이코·삼성패스)은 임의로 구성했다.
- 등본/초본 폼 옵션의 표시 순서와 라벨은 실제 서비스와 대조하지 않았다.
- 발급 통수 최대값 10은 임의로 정했다.
