// 광고 패키지(/package) — 구성 금액이 이미 공개된 시작 금액과 같고, 메뉴·합계가 어긋나지 않는지
import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFileSync } from 'node:fs'
import { generate, PAGES } from '../scripts/renewal-home-prerender.mjs'
import { PACKAGE_PRICE } from '../src/lib/subscription-estimate.ts'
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

test('시작 금액: 런칭 80 · 인지 110 · 인스타 100 · 유튜브 200', () => {
  assert.deepEqual(['launch', 'awareness', 'instagram', 'youtube'].map(k => ctx.PKG_TOTAL(k)), [80, 110, 100, 200])
})

test('인스타·유튜브 올인원은 기본형 N번 값·인원과 정확히 같고, 상품표 금액이 화면과 AI 안내 글에 나온다', () => {
  const llms = read('public/llms.txt')
  const want = { instagram: [100, 3, 500, 15], youtube: [200, 1, 600, 3] }
  for (const [k, w] of Object.entries(want)) {
    const { single, set, bonus } = items[k].plan
    assert.deepEqual([single.price, single.qty, set.price, set.qty], w)
    assert.equal(set.price, single.price * set.times, k + ' 값')
    assert.equal(set.qty, single.qty * set.times, k + ' 인원')
    const sec = html.slice(html.indexOf(`<section class="sec wrap pk-sec" id="${k}"`)).split('</section>')[0]
    for (const v of [`${single.price}만 원`, `${set.price}만 원`, ...bonus.map(b => '+ ' + b[2])]) assert.ok(sec.includes(v), `${k} ${v}`)
    assert.ok(!/진행 기간|3~6주/.test(sec), k + ' 기간 약속 없음')
    assert.ok(sec.includes('기본형') && sec.includes('올인원') && !/단품|세트/.test(sec), k + ' 상품 이름')
    assert.ok(llms.includes(`기본형 ${single.price}만 원`) && llms.includes(`올인원 ${set.price}만 원`), k + ' llms')
  }
  assert.ok(!/125만 원|상담 후 견적/.test(html.slice(html.indexOf('data-pkg'), html.indexOf('data-site-end'))))
})

test('런칭에 랜딩페이지가 없고, 구독 전용 상품 이름을 구성에 쓰지 않는다', () => {
  assert.ok(!items.launch.rows.some(r => /랜딩/.test(r[0])))
  for (const p of Object.values(items)) for (const r of p.rows || p.plan.bonus) assert.ok(!/구매후기 체험단|언론기사 작성/.test(r[0]), r[0])
})

test('런칭·인지 구성 금액이 서비스 페이지 시작 금액과 같다', () => {
  const terms = read('src/routes/svc-terms.tsx')
  const pub = (item, unit) => { const m = terms.match(new RegExp(`item: '${item.replace(/[()]/g, '\\$&')}', unit: '${unit}', price: '(\\d+)만 원부터'`)); assert.ok(m, item); return Number(m[1]) }
  const price = (k, name) => items[k].rows.find(r => r[0] === name)[2]
  assert.equal(price('launch', '네이버 블로그 체험단'), pub('네이버 블로그 · 일반 블로거', '10명'))
  assert.equal(price('launch', '단순 리뷰'), pub('단순 리뷰', '50건'))
  assert.equal(price('launch', '카페 바이럴'), pub('카페 바이럴', '10건'))
  assert.equal(price('launch', '언론 바이럴(기사)'), pub('언론 바이럴(기사)', '1건'))
  assert.equal(price('awareness', '커뮤니티 바이럴'), pub('커뮤니티 바이럴', '5건'))
  assert.equal(price('awareness', '언론 바이럴(기사)'), pub('언론 바이럴(기사)', '1건') * 3)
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
