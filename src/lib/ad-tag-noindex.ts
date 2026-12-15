// 구글 광고 클릭 꼬리표(gad_source·gad_campaignid·gbraid·gclid)가 붙은 주소는 검색에 따로 색인되지 않게 한다.
// 2026-12-15: robots.txt Disallow 는 한 달이 지나도 네이버에서 안 빠졌다(수집을 막으면 noindex·canonical 을 못 봄).
// 그래서 수집은 허용하고, 꼬리표 주소의 HTML 응답에만 noindex 를 붙인다. 주소 리다이렉트·쿼리 제거는 하지 않는다(광고 측정 유지).

const AD_TAG_KEYS = ['gad_source', 'gad_campaignid', 'gbraid', 'gclid']
const NOINDEX = 'noindex, follow'

export function hasAdTag(search: string): boolean {
  try {
    const p = new URLSearchParams(search)
    return AD_TAG_KEYS.some(k => p.has(k))
  } catch {
    return false
  }
}

// HTML 문자열에 robots meta 를 맞춘다. 이미 있으면 noindex 가 들어가도록만 고치고(중복 금지), 없으면 </head> 앞에 넣는다.
export function applyNoindexMeta(html: string): string {
  const metaRe = /<meta\b[^>]*\bname\s*=\s*["']?robots["']?[^>]*>/i
  const m = html.match(metaRe)
  if (m) {
    const tag = m[0]
    if (/noindex/i.test(tag)) return html
    const contentRe = /\bcontent\s*=\s*(["'])[^"']*\1/i
    const next = contentRe.test(tag)
      ? tag.replace(contentRe, `content="${NOINDEX}"`)
      : tag.replace(/\s*\/?>$/, ` content="${NOINDEX}">`)
    return html.replace(tag, () => next)
  }
  const add = `<meta name="robots" content="${NOINDEX}">`
  if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, m2 => `${add}${m2}`)
  return html
}

// 응답 헤더·본문에 noindex 를 붙인 새 응답을 돌려준다. 해당 없으면 원래 응답 그대로.
export async function withAdTagNoindex(req: Request, res: Response): Promise<Response> {
  if (req.method !== 'GET') return res
  let search = ''
  try { search = new URL(req.url).search } catch { return res }
  if (!hasAdTag(search)) return res
  if (res.status < 200 || res.status >= 300) return res
  if (!/text\/html/i.test(res.headers.get('Content-Type') || '')) return res

  const headers = new Headers(res.headers)
  const cur = headers.get('X-Robots-Tag') || ''
  // 이미 더 강한 값(noindex, nofollow)이 있으면 그대로 둔다
  if (!/noindex/i.test(cur)) headers.set('X-Robots-Tag', NOINDEX)
  const html = applyNoindexMeta(await res.text())
  headers.delete('Content-Length')
  return new Response(html, { status: res.status, statusText: res.statusText, headers })
}
