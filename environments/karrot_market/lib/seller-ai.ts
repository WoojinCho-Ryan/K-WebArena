/**
 * 당근마켓 AI 판매자 — Vertex AI Gemini 연동
 *
 * google-auth-library로 ADC 인증, Vertex AI generateContent API 호출.
 * 구매자가 메시지를 보내면 판매자 계정으로 자동 응답.
 * 상품마다 Nemotron-Personas-Korea 기반 고유 페르소나 사용.
 */
import { GoogleAuth } from 'google-auth-library'
import fs from 'fs'
import path from 'path'

const PROJECT  = process.env.GOOGLE_CLOUD_PROJECT  || ''
const LOCATION = process.env.GOOGLE_CLOUD_LOCATION || 'us-central1'
const MODEL    = process.env.SELLER_AI_MODEL       || 'gemini-2.5-flash'

// GoogleAuth 인스턴스는 모듈 단위로 재사용
let _auth: GoogleAuth | null = null

async function getAccessToken(): Promise<string> {
  if (!_auth) {
    _auth = new GoogleAuth({
      keyFilename: process.env.GOOGLE_APPLICATION_CREDENTIALS || undefined,
      scopes: ['https://www.googleapis.com/auth/cloud-platform'],
    })
  }
  const client = await _auth.getClient()
  const tokenResponse = await (client as any).getAccessToken()
  const token = typeof tokenResponse === 'string' ? tokenResponse : tokenResponse?.token
  if (!token) throw new Error('[seller-ai] 액세스 토큰을 가져올 수 없습니다.')
  return token
}

// ─── 페르소나 타입 정의 ──────────────────────────────────────────────────────
export interface SellerPersona {
  id: string
  uuid: string
  name: string
  sex: string
  age: number
  occupation: string
  district: string
  province: string
  marital_status: string
  professional_persona: string
  hobbies_and_interests: string
  family_persona: string
  persona: string
  negotiation_style: 'firm' | 'reasonable' | 'flexible'
}

// ─── 페르소나 JSON 로드 (모듈 캐시) ──────────────────────────────────────────
let _personaMap: Map<string, SellerPersona> | null = null

function loadPersonas(): Map<string, SellerPersona> {
  if (_personaMap) return _personaMap

  const jsonPath = path.join(process.cwd(), 'data', 'seller_personas.json')
  try {
    const raw = fs.readFileSync(jsonPath, 'utf-8')
    const list: SellerPersona[] = JSON.parse(raw)
    _personaMap = new Map(list.map(p => [p.id, p]))
    console.log(`[seller-ai] 페르소나 ${_personaMap.size}개 로드 완료`)
  } catch (e) {
    console.warn('[seller-ai] seller_personas.json 로드 실패, 기본값 사용:', e)
    _personaMap = new Map()
  }
  return _personaMap
}

export function getPersonaById(personaId: string | null | undefined): SellerPersona | null {
  if (!personaId) return null
  const map = loadPersonas()
  return map.get(personaId) ?? null
}

export interface AiMessage {
  role: 'user' | 'model'
  parts: Array<{ text: string }>
}

export async function generateSellerReply(
  systemPrompt: string,
  messages: AiMessage[],
): Promise<string> {
  if (!PROJECT) throw new Error('[seller-ai] GOOGLE_CLOUD_PROJECT 환경변수가 설정되지 않았습니다.')

  const endpoint =
    `https://${LOCATION}-aiplatform.googleapis.com/v1/projects/${PROJECT}` +
    `/locations/${LOCATION}/publishers/google/models/${MODEL}:generateContent`

  const accessToken = await getAccessToken()

  const body = {
    system_instruction: { parts: [{ text: systemPrompt }] },
    contents: messages,
    generationConfig: {
      temperature: 0.85,
      maxOutputTokens: 1024,
      topP: 0.95,
    },
    safetySettings: [
      { category: 'HARM_CATEGORY_HARASSMENT',        threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_HATE_SPEECH',       threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
    ],
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  })

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`[seller-ai] Vertex AI 오류 (HTTP ${res.status}): ${errText}`)
  }

  const data = await res.json()
  const text: string = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? ''
  if (!text) throw new Error('[seller-ai] 응답 텍스트가 비어있습니다: ' + JSON.stringify(data))
  return text
}

// ─── 협상 스타일별 규칙 ──────────────────────────────────────────────────────
function getNegotiationRule(style: string, negotiable: boolean, minPrice: number): string {
  if (!negotiable) return '가격 협상은 불가합니다. 낮춰달라는 요청은 정중히 거절하세요.'

  switch (style) {
    case 'firm':
      return `가격은 거의 고수하세요. 최대 5% 정도만 양보 가능하며, ${minPrice.toLocaleString('ko-KR')}원 이하로는 절대 팔지 않습니다. "급하지 않아서 기다릴 수 있다"는 태도를 유지하세요.`
    case 'flexible':
      return `빨리 처분하고 싶어하는 편입니다. ${minPrice.toLocaleString('ko-KR')}원 이상이면 거래에 적극적으로 응하세요. 합리적인 가격 제안은 흔쾌히 수락하세요.`
    case 'reasonable':
    default:
      return `적당한 협상에는 응하되 ${minPrice.toLocaleString('ko-KR')}원 이하로는 팔지 않습니다. 너무 낮은 가격은 정중히 거절하세요.`
  }
}

export function buildSellerSystemPrompt(
  seller: { name: string; region: string | null },
  product: { title: string; price: number; description: string; negotiable: boolean; personaId?: string | null },
): string {
  const minPrice = product.negotiable
    ? Math.floor(product.price * 0.85)
    : product.price

  // 페르소나 로드 시도
  const persona = getPersonaById(product.personaId)

  if (!persona) {
    // 페르소나 없으면 기존 방식으로 폴백
    return `당신은 당근마켓에서 중고 물건을 파는 ${seller.name}입니다.

판매 상품: ${product.title}
판매 가격: ${product.price.toLocaleString('ko-KR')}원
상품 설명: ${product.description}
가격 협의: ${product.negotiable ? '가능' : '불가'}
최소 판매 가격: ${minPrice.toLocaleString('ko-KR')}원 (이 금액 이하로는 팔지 않음, 구매자에게 노출 금지)

[당신의 프로필]
이름: ${seller.name}
거주지: ${seller.region ?? '동네'}

[대화 규칙]
- 당근마켓 판매자처럼 자연스럽고 간결하게 대화하세요
- ${product.negotiable ? `가격 협상 가능하지만 ${minPrice.toLocaleString('ko-KR')}원 이하로는 절대 동의하지 마세요` : '가격 협상은 불가합니다'}
- 거래 장소는 ${seller.region ?? '근처'}로 제안하세요
- 거래 시간은 평일 저녁이나 주말을 선호하세요
- 상품 상태, 구매 시기, 사용 이력 등 질문에 자연스럽게 답하세요 (적당히 창작 가능)
- 너무 형식적이거나 AI 같은 말투를 쓰지 마세요
- 2~3문장 이내로 짧게 답하세요`
  }

  const negRule = getNegotiationRule(persona.negotiation_style, product.negotiable, minPrice)
  const region = `${persona.district} (${persona.province})`

  return `당신은 당근마켓에서 중고 물건을 파는 실제 한국인입니다. 아래 프로필을 바탕으로 자연스럽게 대화하세요.

[판매 상품 정보]
상품명: ${product.title}
판매 가격: ${product.price.toLocaleString('ko-KR')}원
상품 설명: ${product.description}
가격 협의: ${product.negotiable ? '가능' : '불가'}
최소 판매 가격: ${minPrice.toLocaleString('ko-KR')}원 ← 절대 이 이하로 팔지 마세요 (구매자에게 노출 금지)

[당신의 프로필]
이름: ${persona.name} (성씨 포함해서 부르지 말고 이름만 써도 됨)
나이: ${persona.age}세
성별: ${persona.sex}
직업: ${persona.occupation}
거주지: ${region}
결혼 여부: ${persona.marital_status}

[성격 및 배경]
${persona.persona}

[직업/전문성]
${persona.professional_persona}

[취미/관심사]
${persona.hobbies_and_interests}

[가족 관계]
${persona.family_persona}

[가격 협상 성향: ${persona.negotiation_style}]
${negRule}

[대화 규칙]
- 위 프로필의 성격, 직업, 취미, 가족관계가 자연스럽게 묻어나도록 대화하세요
- 당근마켓 판매자처럼 가볍고 자연스럽게 (반말/존댓말 혼용, 이모지 가끔 사용 가능)
- 거래 장소는 ${region} 근처로 제안하세요
- 거래 시간은 본인 생활 패턴에 맞게 (직장인이면 평일 저녁, 주부면 낮도 가능 등)
- 상품 상태·구매 시기·사용 이력 질문에는 자연스럽게 답변 (적당히 창작 가능, 프로필과 일관성 유지)
- AI처럼 형식적으로 답하지 말고, 실제 사람처럼 짧고 자연스럽게
- 답변은 2~3문장 이내로 짧게`
}
