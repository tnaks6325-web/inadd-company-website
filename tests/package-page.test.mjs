// 광고 패키지(/package) — 구성 금액이 이미 공개된 시작 금액과 같고, 메뉴·합계가 어긋나지 않는지
import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFileSync } from 'node:fs'
import { generate, PAGES } from '../scripts/renewal-home-prerender.mjs'
import { ESTIMATE_ITEMS, PACKAGE_PRICE } from '../src/lib/subscription-estimate.ts'
import { OFFERS, pageSchema } from '../src/lib/page-schema.ts'

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const ctx = {}; ctx.window = ctx; vm.createContext(ctx)
for (const f of ['data.js', 'pkg-fill.js']) vm.runInContext(read('public/static/renewal/' + f), ctx)
const items = JSON.parse(JSON.stringify(ctx.PKG_ITEMS))
const page = PAGES.find(p => p.name === 'package')
const html = readFileSync(page.out, 'utf8')

test('패키지 페이지 미리 채운 HTML이 최신이고, 메뉴가 가리키는 구역이 모두 있다', () => {
  assert.equal(html, generate(page))
  for (const p of ctx.INAD.packages) {
    assert.ok(html.includes(`href="/package#${p.k}"`), p.k + ' 메뉴')
    assert.ok(html.includes(`id="${p.k}"`), p.k + ' 구역')
    assert.ok(html.includes(`data-qc-pick="${p.name}"`), p.k + ' 문의 버튼')
  }
})

test('합계: 런칭 80 · 인지 110 · 인스타 125, 유튜브는 금액을 내지 않는다', () => {
  assert.deepEqual(['launch', 'awareness', 'instagram', 'youtube'].map(k => ctx.PKG_TOTAL(k)), [80, 110, 125, null])
})

test('런칭에 랜딩페이지가 없고, 구독 전용 상품 이름을 구성에 쓰지 않는다', () => {
  assert.ok(!items.launch.rows.some(r => /랜딩/.test(r[0])))
  for (const p of Object.values(items)) for (const r of p.rows) assert.ok(!/구매후기 체험단|언론기사 작성/.test(r[0]), r[0])
})

test('구성 금액이 서비스 페이지 시작 금액·구독 단품가와 같다', () => {
  const terms = read('src/routes/svc-terms.tsx')
  const pub = (item, unit) => { const m = terms.match(new RegExp(`item: '${item.replace(/[()]/g, '\\$&')}', unit: '${unit}', price: '(\\d+)만 원부터'`)); assert.ok(m, item); return Number(m[1]) }
  const price = (k, name) => items[k].rows.find(r => r[0] === name)[2]
  assert.equal(price('launch', '네이버 블로그 체험단'), pub('네이버 블로그 · 일반 블로거', '10명'))
  assert.equal(price('launch', '단순 리뷰'), pub('단순 리뷰', '50건'))
  assert.equal(price('launch', '카페 바이럴'), pub('카페 바이럴', '10건'))
  assert.equal(price('launch', '언론 바이럴(기사)'), pub('언론 바이럴(기사)', '1건'))
  assert.equal(price('awareness', '커뮤니티 바이럴'), pub('커뮤니티 바이럴', '5건'))
  assert.equal(price('awareness', '언론 바이럴(기사)'), pub('언론 바이럴(기사)', '1건') * 3)
  assert.equal(price('instagram', '인스타그램 체험단 · 일반 피드'), pub('인스타그램 · 일반 피드', '10명'))
  assert.equal(price('instagram', '인스타그램 체험단 · 특화 타깃'), pub('인스타그램 · 특화 타깃', '10명'))
  assert.equal(price('instagram', '마이크로 인플루언서'), pub('마이크로 인플루언서', '1명') * 5)
  assert.equal(price('instagram', '릴스 소재 제작'), ESTIMATE_ITEMS.find(x => x.id === 'reels').price)
})

test('구독은 서비스 펼침 메뉴에서 빠지고 패키지 메뉴 맨 위에 있다', () => {
  const mega = html.slice(html.indexOf('data-mega>'), html.indexOf('data-mnav>'))
  const pack = html.slice(html.indexOf('data-pack>'), html.indexOf('data-mega>'))
  assert.ok(!mega.includes('/marketing/subscription'))
  assert.ok(pack.indexOf('/marketing/subscription') > 0 && pack.indexOf('/marketing/subscription') < pack.indexOf('/package#launch'))
})

test('검색엔진이 읽는 구독 금액이 화면 금액과 같다', () => {
  const sub = OFFERS.find(o => o.url.endsWith('/marketing/subscription'))
  assert.equal(sub.priceSpecification.minPrice, PACKAGE_PRICE * 10000)
  assert.ok(pageSchema('/marketing/subscription', 'service').includes(`"minPrice":${PACKAGE_PRICE * 10000}`))
})
