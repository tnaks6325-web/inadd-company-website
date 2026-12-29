import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

// 문의 창의 '보내기'를 실제 화면 스크립트로 눌러 본다. 화면(DOM)·움직임 도구만 흉내 내고 바깥 통신은 없다.
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const noop = () => {}

function element() {
  const found = new Map()
  const el = {
    listeners: {}, style: { setProperty: noop }, dataset: {}, value: '', textContent: '', innerHTML: '', hidden: false, disabled: false,
    classList: { add: noop, remove: noop, toggle: () => false, contains: () => false },
    addEventListener(type, fn) { (el.listeners[type] ||= []).push(fn) },
    querySelector(selector) {
      if (selector === 'main[data-svc]') return null
      if (!found.has(selector)) found.set(selector, element())
      return found.get(selector)
    },
    querySelectorAll: () => [],
    getBoundingClientRect: () => ({ top: 0, left: 0, height: 0 }),
  }
  for (const name of ['setAttribute', 'removeAttribute', 'insertAdjacentHTML', 'appendChild', 'scrollIntoView', 'reset', 'focus', 'before']) el[name] = noop
  return el
}

// 화면 스크립트가 읽는 전역만 갖춘 빈 창. entries = 손님이 적은 칸, ok = 접수 응답
function page(entries, ok) {
  const seen = { requests: [], leads: 0 }
  const document = element()
  const ids = new Map()
  Object.assign(document, {
    body: element(), documentElement: element(), createElement: element,
    getElementById: id => { if (!ids.has(id)) ids.set(id, element()); return ids.get(id) },
  })
  const ctx = {
    document, location: { hash: '', pathname: '/', search: '' }, history: { state: null }, URLSearchParams,
    addEventListener: noop, matchMedia: () => ({ matches: false }), setTimeout: noop, requestAnimationFrame: noop, alert: noop, scrollY: 0,
    FormData: class { forEach(fn) { entries.forEach(([key, value]) => fn(value, key)) } },
    fetch: async (url, init) => {
      if (url === '/api/admin/public/home') return { ok: true, json: async () => ({}) }
      seen.requests.push({ url, method: init.method, body: JSON.parse(init.body) })
      return { ok }
    },
    trackNaverLead: () => { seen.leads++ },
  }
  ctx.window = ctx
  vm.createContext(ctx)
  return { ctx, document, seen }
}

const ENTRIES = [['email', 'customer915@example.test'], ['message', '가짜 문의'], ['service', '체험단'], ['service', 'PPL'], ['privacy', 'on'], ['company', '']]
const SENT = [{ url: '/api/mail/contact', method: 'POST', body: { email: 'customer915@example.test', message: '가짜 문의', services: '체험단, PPL', withBrochure: true } }]
const conversions = ctx => Array.from(ctx.dataLayer || [], e => e.event)

// 개편 페이지의 간편 문의 창(public/static/renewal/base.js)
async function submitQuick(ok) {
  const { ctx, document, seen } = page(ENTRIES, ok)
  ctx.INAD_LIVE = true
  ctx.gsap = { registerPlugin: noop, to: noop, from: noop, fromTo: noop, set: noop, ticker: { add: noop, lagSmoothing: noop, time: 0 } }
  ctx.ScrollTrigger = { config: noop, update: noop, create: noop, sort: noop, refresh: noop }
  ctx.SplitText = {}
  ctx.Lenis = class { on() {} raf() {} stop() {} start() {} scrollTo() {} }
  for (const f of ['data.js', 'base.js']) vm.runInContext(read('public/static/renewal/' + f), ctx, { filename: f })
  ctx.SITE.boot()
  const form = document.querySelector('[data-qc-form]')
  await form.listeners.submit[0]({ preventDefault: noop })
  return { ctx, seen, form, error: document.querySelector('[data-qc-err]') }
}

// 옛 틀 페이지의 문의 팝업(public/static/main.js 의 해당 구역만)
async function submitPopup(ok) {
  const { ctx, document, seen } = page(ENTRIES, ok)
  const source = read('public/static/main.js')
  const from = source.indexOf('전역 간편 문의 팝업'), to = source.indexOf('이메일 도메인 추천 칩')
  assert.ok(from > 0 && to > from, 'popup section found')
  vm.runInContext(source.slice(source.indexOf('(function()', from), source.lastIndexOf('/*', to)), ctx, { filename: 'main.js' })
  const form = document.getElementById('cmForm')
  await form.listeners.submit[0]({ preventDefault: noop })
  return { ctx, seen, form, error: document.getElementById('cmError') }
}

for (const [name, submit] of [['base.js', submitQuick], ['main.js', submitPopup]]) {
  test(`${name}: one request carries the brochure flag and nothing goes to /brochure`, async () => {
    const { ctx, seen, error } = await submit(true)
    assert.deepEqual(seen.requests, SENT)
    assert.equal(seen.leads, 1)
    assert.deepEqual(conversions(ctx), ['generate_lead'])
    assert.equal(error.hidden, true)
  })

  test(`${name}: a refused inquiry shows the error and counts no conversion`, async () => {
    const { ctx, seen, error } = await submit(false)
    assert.equal(seen.requests.length, 1)
    assert.equal(seen.leads, 0)
    assert.deepEqual(conversions(ctx), [])
    assert.equal(error.hidden, false)
  })
}
