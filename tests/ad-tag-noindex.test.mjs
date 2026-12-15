import assert from 'node:assert/strict'
import test from 'node:test'

import { hasAdTag, applyNoindexMeta, withAdTagNoindex } from '../src/lib/ad-tag-noindex.ts'

const html = (head) => `<!doctype html><html><head><title>t</title>${head}</head><body>x</body></html>`
const count = (s) => (s.match(/<meta[^>]*name=["']?robots/gi) || []).length

test('광고 꼬리표 4종 중 하나라도 있으면 true', () => {
  assert.equal(hasAdTag('?gad_source=1&gbraid=x'), true)
  assert.equal(hasAdTag('?x=1&gad_campaignid=2'), true)
  assert.equal(hasAdTag('?gclid=abc'), true)
  assert.equal(hasAdTag('?gbraid=a'), true)
  assert.equal(hasAdTag(''), false)
  assert.equal(hasAdTag('?utm_source=x&x=1'), false)
})

test('robots meta 가 없으면 </head> 앞에 1개 넣는다', () => {
  const out = applyNoindexMeta(html(''))
  assert.equal(count(out), 1)
  assert.match(out, /<meta name="robots" content="noindex, follow"><\/head>/)
})

test('index meta 가 있으면 새로 넣지 않고 content 만 noindex 로 고친다', () => {
  const out = applyNoindexMeta(html('<meta name="robots" content="index, follow" />'))
  assert.equal(count(out), 1)
  assert.match(out, /content="noindex, follow"/)
  assert.doesNotMatch(out, /content="index, follow"/)
})

test('이미 noindex 가 있는 meta 는 그대로 둔다(nofollow 포함)', () => {
  const src = html('<meta name="robots" content="noindex, nofollow">')
  assert.equal(applyNoindexMeta(src), src)
})

const mk = (url, body, type, init = {}) => [new Request(url, init.req), new Response(body, { status: init.status || 200, headers: { 'Content-Type': type, ...(init.headers || {}) } })]

test('꼬리표 + GET + text/html 이면 헤더와 meta 를 붙인다', async () => {
  const [req, res] = mk('https://x.kr/?gad_source=1&gbraid=x', html(''), 'text/html; charset=utf-8')
  const out = await withAdTagNoindex(req, res)
  assert.equal(out.headers.get('X-Robots-Tag'), 'noindex, follow')
  assert.equal(count(await out.text()), 1)
})

test('더 강한 X-Robots-Tag(noindex, nofollow)는 그대로 둔다', async () => {
  const [req, res] = mk('https://x.kr/?gclid=1', html(''), 'text/html', { headers: { 'X-Robots-Tag': 'noindex, nofollow' } })
  const out = await withAdTagNoindex(req, res)
  assert.equal(out.headers.get('X-Robots-Tag'), 'noindex, nofollow')
})

test('꼬리표 없음·HTML 아님·리다이렉트·GET 아님은 그대로', async () => {
  const cases = [
    mk('https://x.kr/marketing/viral', html(''), 'text/html'),
    mk('https://x.kr/sitemap.xml?gclid=1', '<urlset/>', 'application/xml'),
    mk('https://x.kr/a.png?gclid=1', 'png', 'image/png'),
    mk('https://x.kr/api?gclid=1', '{}', 'application/json'),
    mk('https://x.kr/?gclid=1', '', 'text/html', { status: 301 }),
    mk('https://x.kr/?gclid=1', html(''), 'text/html', { req: { method: 'POST' } }),
  ]
  for (const [req, res] of cases) {
    const out = await withAdTagNoindex(req, res)
    assert.equal(out, res)
    assert.equal(out.headers.get('X-Robots-Tag'), null)
  }
})
