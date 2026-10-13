/**
 * 세션 쿠키 이름 규칙.
 *
 * NextAuth 는 NEXTAUTH_URL 이 https 면 쿠키 이름 앞에 `__Secure-` 를 붙이고
 * secure 플래그를 켠다(useSecureCookies). 미들웨어·세션 초기화·벤치마크 로그인처럼
 * 세션 쿠키를 직접 굽거나 읽는 곳도 같은 규칙을 따라야 getServerSession 이 읽는다.
 *
 * 예전에는 세 곳 모두 'next-auth.session-token' 을 하드코딩했다. 로컬(http)에선
 * 문제가 없지만 HF Space(https)에선 NextAuth 가 `__Secure-` 이름을 찾으므로 세션이
 * 늘 비었고, 미들웨어는 옛 이름 쿠키가 있으니 로그인됐다고 보고 다시 초기화하지도
 * 않았다 → HF 데모에서 찜·채팅·상품 등록·신고·후기가 전부 막혔다.
 */
export const USE_SECURE_COOKIES = (process.env.NEXTAUTH_URL ?? '').startsWith('https://')

export const SESSION_COOKIE_NAME =
  (USE_SECURE_COOKIES ? '__Secure-' : '') + 'next-auth.session-token'
