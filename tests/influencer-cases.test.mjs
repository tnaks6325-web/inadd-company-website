// 인플루언서 페이지(2026-12-23) — 실제 집행 사례만 보이는지, 화면·관리자 기본값이 어긋나지 않는지
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { AS_OF, CASE_GROUPS, caseHref, caseImg, man } from '../src/data/influencer-cases.ts'

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const html = read('src/routes/renewal/svc-influencer.gen.html')
const all = CASE_GROUPS.flatMap(g => g.items)

test('사례마다 표지·프로필 파일이 있고 원본 주소가 겹치지 않는다', () => {
  assert.equal(new Set(all.map(caseHref)).size, all.length)
  for (const c of all) {
    assert.ok(existsSync(new URL(`../public${caseImg(c)}.webp`, import.meta.url)), c.id)
    if (c.kind === 'yt') assert.ok(existsSync(new URL(`../public${caseImg(c)}-ava.webp`, import.meta.url)), c.id + ' 프로필')
  }
  assert.match(AS_OF, /^\d{4}\.\d{2}\.\d{2}$/)
})

test('비공개이거나 광고 표시를 확인하지 못한 영상은 넣지 않는다', () => {
  for (const id of ['gHJgYEAuCR0', 'sUcFRbbXMgw']) assert.ok(!all.some(c => c.id === id), id)
})

test('조회수는 올림하지 않는다', () => {
  assert.equal(man(699456), '69만')
  assert.equal(man(27719), '2.7만')
  assert.equal(man(9458), '9,458')
})

test('첫 화면 휴대폰에 AI 가상 인물 영상이 남아 있지 않다', () => {
  const src = read('src/routes/influencer-phones.tsx')
  assert.ok(!/<video|\.mp4|soft\.minji|bori_mukbang/.test(src))
})

test('페이지에 사례·진행 방식 구역이 있고 근거 없는 매출 증가 숫자가 없다', () => {
  assert.ok(html.includes('id="cases"') && html.includes('<!--svc-infl-cases-->'))
  assert.ok(html.includes('id="methods"') && html.includes('섭외형') && html.includes('모집형'))
  assert.ok(!html.includes('580%'))
  assert.ok(!/협찬/.test(html.slice(html.indexOf('<main'), html.indexOf('data-svc-faq'))), "'협찬' 표현은 쓰지 않는다")
})

test('첫 화면 숫자: 관리자 기본값과 페이지 값이 같고, 사례 자료로 답할 수 있다', () => {
  const api = read('src/admin/api.ts')
  const block = api.slice(api.indexOf('HERO_KPI_DEFAULTS')).match(/influencer: \[([\s\S]*?)\n  \]/)[1]
  const kpi = [...block.matchAll(/num: '([^']+)',\s*label: '([^']+)'/g)].map(m => [m[1], m[2]])
  assert.equal(kpi.length, 3)
  for (const [n, l] of kpi) assert.ok(html.includes(`<b>${n}</b><span>${l}</span>`), n)
  const top = all.reduce((a, b) => (b.views > a.views ? b : a))
  assert.equal(kpi[0][0], man(top.views) + ' 회')
  assert.ok(all.some(c => c.subs === kpi[1][0].replace(' ', '')))
})

test('휴대폰 서비스 첫 화면 그림 자리는 높이를 직접 적는다(아이폰 사파리에서 0으로 접히던 문제)', () => {
  const css = read('public/static/renewal/svc.css')
  assert.match(css, /\.sv-media\{min-height:0;height:calc\(\(100vw - 40px\) \* 1\.25\)\}/)
  assert.ok(!/\.sv-media\{[^}]*aspect-ratio/.test(css))
})
