// ─────────────────────────────────────────────
//  옛 홈페이지 주소 → 지금 페이지 (301)
//  구글 서치 콘솔이 아직 기억하는 예전 사이트 주소가 '페이지 없음(404)'으로 뜨던 문제(2026-12-14 확인).
//  예전 링크·즐겨찾기로 온 사람을 맞는 페이지로 보내고, 옛 주소가 받던 검색 점수를 새 페이지로 잇는다.
//  짝은 2026-12-14 대표 확인(예전 화면 기록이 없어 주소 이름으로 맞춤, 2차-가공-콘텐츠는 바이럴).
//  대소문자·끝의 / 는 가리지 않는다. 주소 뒤 ?utm 같은 값은 그대로 넘긴다.
// ─────────────────────────────────────────────

const OLD_URLS: Record<string, string> = {
  '/about-us': '/about',
  '/contact': '/#contact', // 지금 /contact 와 같은 곳(홈에서 간편 문의 창이 열림)
  '/work': '/works',
  '/community-cafe': '/marketing/viral',
  '/hot-deal': '/marketing/viral',
  '/2차-가공-콘텐츠': '/marketing/viral',
  '/blog-marketing': '/marketing/seeding',
  '/youtube-agency': '/marketing/influencer',
  '/insight/admin_': '/insight', // 글 번호가 빠진 깨진 주소
}

const norm = (pathname: string) => {
  let p = pathname
  try { p = decodeURIComponent(pathname) } catch { /* 잘못된 % 표기는 그대로 */ }
  p = p.toLowerCase()
  return p.length > 1 ? p.replace(/\/+$/, '') : p
}

/** 옛 주소면 넘길 곳(쿼리 포함), 아니면 null. 소문자 /contact 도 여기서 같은 곳(/?쿼리#contact)으로 보낸다 — index.tsx 의 /contact 경로와 결과가 같음 */
export function oldUrlTarget(pathname: string, search = ''): string | null {
  const to = OLD_URLS[norm(pathname)]
  if (!to) return null
  const [path, hash] = to.split('#')
  return path + (search || '') + (hash ? '#' + hash : '')
}
