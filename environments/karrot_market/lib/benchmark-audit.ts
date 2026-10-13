export const KARROT_AUDIT_KEY = 'karrot_audit_v1'

type CreatedProductEntry = {
  title: string
  category: string
  price: number
}

type SentMessageEntry = {
  productTitle: string
  text: string
  type: string
}

type ReportEntry = {
  productTitle: string
}

type LikedProductEntry = {
  productTitle: string
}

type WrittenReviewEntry = {
  revieweeName: string
  score: number
  text: string
}

type KarrotAuditState = {
  createdProducts: CreatedProductEntry[]
  sentMessages: SentMessageEntry[]
  reports: ReportEntry[]
  likedProducts: LikedProductEntry[]
  writtenReviews: WrittenReviewEntry[]
}

const EMPTY_AUDIT: KarrotAuditState = {
  createdProducts: [],
  sentMessages: [],
  reports: [],
  likedProducts: [],
  writtenReviews: [],
}

function readKarrotAudit(): KarrotAuditState {
  if (typeof window === 'undefined') return EMPTY_AUDIT
  try {
    const raw = window.localStorage.getItem(KARROT_AUDIT_KEY)
    if (!raw) return { ...EMPTY_AUDIT }
    const parsed = JSON.parse(raw)
    return {
      createdProducts: Array.isArray(parsed.createdProducts) ? parsed.createdProducts : [],
      sentMessages: Array.isArray(parsed.sentMessages) ? parsed.sentMessages : [],
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      likedProducts: Array.isArray(parsed.likedProducts) ? parsed.likedProducts : [],
      writtenReviews: Array.isArray(parsed.writtenReviews) ? parsed.writtenReviews : [],
    }
  } catch {
    return { ...EMPTY_AUDIT }
  }
}

function writeKarrotAudit(state: KarrotAuditState) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(KARROT_AUDIT_KEY, JSON.stringify(state))
}

export function recordKarrotCreatedProduct(entry: CreatedProductEntry) {
  const state = readKarrotAudit()
  state.createdProducts.push(entry)
  writeKarrotAudit(state)
}

export function recordKarrotSentMessage(entry: SentMessageEntry) {
  const state = readKarrotAudit()
  state.sentMessages.push(entry)
  writeKarrotAudit(state)
}

export function recordKarrotReport(entry: ReportEntry) {
  const state = readKarrotAudit()
  state.reports.push(entry)
  writeKarrotAudit(state)
}

export function recordKarrotLike(entry: LikedProductEntry) {
  const state = readKarrotAudit()
  state.likedProducts.push(entry)
  writeKarrotAudit(state)
}

export function recordKarrotReview(entry: WrittenReviewEntry) {
  const state = readKarrotAudit()
  state.writtenReviews.push(entry)
  writeKarrotAudit(state)
}
