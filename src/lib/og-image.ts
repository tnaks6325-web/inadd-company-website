// ─────────────────────────────────────────────
//  페이지별 공유 미리보기 사진(카톡·SNS 에 링크를 붙이면 뜨는 1200×630 사진).
//  사진은 scripts/og-images.py 로 만든다(public/static/og/<이름>.png). 여기 없는 페이지는 회사 공통 사진.
//  인사이트 글은 글 썸네일을 쓴다(src/main.tsx 가 나중에 바꿔 넣음).
// ─────────────────────────────────────────────

export const SITE_URL = 'https://www.inadcompany.co.kr'
export const DEFAULT_OG_IMAGE = `${SITE_URL}/static/og-image.png`

const OG_BY_PATH: Record<string, string> = {
  '/about': 'about',
  '/works': 'works',
  '/insight': 'insight',
  '/package': 'package',
  '/marketing/subscription': 'subscription',
  '/marketing/performance': 'performance',
  '/marketing/viral': 'viral',
  '/marketing/influencer': 'influencer',
  '/marketing/seeding': 'seeding',
  '/marketing/review': 'review',
  '/marketing/oliveyoung': 'oliveyoung',
  '/marketing/ppl': 'ppl',
  '/marketing/product': 'product',
  '/development': 'development',
}

export function ogImageFor(canonicalUrl: string): string {
  const path = canonicalUrl.startsWith(SITE_URL) ? canonicalUrl.slice(SITE_URL.length).replace(/\/+$/, '') : ''
  const name = OG_BY_PATH[path]
  return name ? `${SITE_URL}/static/og/${name}.png` : DEFAULT_OG_IMAGE
}

export const OG_IMAGE_NAMES = Object.values(OG_BY_PATH)
