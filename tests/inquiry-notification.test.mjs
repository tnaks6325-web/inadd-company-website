import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { mkdir, writeFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { createHash } from 'node:crypto'

// Load the real TypeScript router and all its dependencies; only network I/O is mocked.
const server = await createServer({ configFile: false, server: { middlewareMode: true }, appType: 'custom' })
after(() => server.close())
const { MailRouter } = await server.ssrLoadModule('/src/routes/api-mail.ts')
const staff = ['staff-one@example.test', 'staff-two@example.test']
const contact = {
  formType: 'agency', name: 'FAKE_NAME_782', position: 'FAKE_POSITION_782',
  phone: '010-0000-0782', email: 'customer782@example.test', company: 'FAKE_COMPANY_782',
  companyUrl: 'https://company782.example.test', brand: 'FAKE_BRAND_782',
  brandUrl: 'https://brand782.example.test', services: 'FAKE_SERVICE_782',
  budget: 'custom', budgetCustom: 'FAKE_BUDGET_782', message: 'FAKE_MESSAGE_782 <script>bad</script>',
}

async function submit(t, route, body, options = {}) {
  const values = new Map([['contact_mail_recipients', JSON.stringify(staff)]])
  const calls = []
  const pending = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const request = { url: String(url), ...init, body: JSON.parse(init.body) }
    calls.push(request)
    if (request.url === 'https://api.brevo.com/v3/smtp/email') {
      const customer = request.body.to.some(to => to.email === contact.email)
      return new Response(JSON.stringify({ messageId: 'fake-message', message: 'fake failure' }), { status: options.failCustomer && customer || options.failStaff && !customer ? 503 : 201 })
    }
    assert.equal(request.url, 'https://intranet.example.test/api/homepage-inquiries/ingest', 'never access an unexpected endpoint')
    return new Response('{}', { status: options.failIntranet ? 503 : 200 })
  })
  const env = {
    BREVO_API_KEY: 'fake-provider-key', MAIL_REPLY_TO: 'reply@example.test',
    INTRANET_INQUIRY_KEY: 'fake-intranet-key', INTRANET_URL: 'https://intranet.example.test',
    ADMIN_KV: { get: async key => values.get(key) ?? null, put: async (key, value) => values.set(key, value) },
    ...options.env,
  }
  const response = await MailRouter.request(`https://website.example.test/${route}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://website.example.test' }, body: JSON.stringify(body),
  }, env, { waitUntil: promise => pending.push(promise) })
  await Promise.all(pending)
  const sent = calls.filter(call => call.url === 'https://api.brevo.com/v3/smtp/email').map(call => call.body)
  // 손님 접수 확인 메일(/contact)은 따로 둔다 — 내용은 contact-receipt-mail.test.mjs 에서 본다. 직원에게는 절대 가지 않는다.
  const receipts = sent.filter(mail => mail.subject.includes('문의 접수 확인의 건'))
  assert.ok(receipts.every(mail => mail.to.every(to => !staff.includes(to.email))), 'a receipt never goes to staff')
  const mails = sent.filter(mail => !receipts.includes(mail))
  const leads = [...values].filter(([key]) => key.startsWith('lead_')).map(([key, value]) => ({ key, ...JSON.parse(value) }))
  const forwarded = calls.filter(call => call.url.startsWith('https://intranet.example.test'))
  if (process.env.MAIL_PREVIEW_DIR) {
    await mkdir(process.env.MAIL_PREVIEW_DIR, { recursive: true })
    for (const [index, mail] of mails.entries()) {
      await writeFile(`${process.env.MAIL_PREVIEW_DIR}/${route}-${body.source || body.formType || 'default'}-${index}.html`, mail.htmlContent)
    }
  }
  return { response, mails, receipts, leads, forwarded }
}

// Staff mail shares only basic metadata (사용자 결정 2026-11-25): company·brand, source, services,
// budget, receipt time. Name, position, phone, email, URLs, inquiry text and estimate items stay in the intranet.
const PRIVATE_KEYS = ['name', 'position', 'phone', 'email', 'companyUrl', 'brandUrl', 'message']
const RECEIVED = /접수 시각 (\d{4}\.\d{2}\.\d{2} \d{2}:\d{2}) \(한국시간\)/

function visibleText(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim()
}

function notification(mail, expected, sent = contact) {
  assert.equal(mail.subject, `[공식 문의] ${expected.subjectName || expected.companyBrand} · 홈페이지`)
  assert.match(mail.htmlContent, /<a\s+href="https:\/\/inadd-system\.pages\.dev\/\?tab=homepage_inquiries"[^>]*>\s*인트라넷 공식 문의 바로가기\s*<\/a>/)
  assert.equal((mail.htmlContent.match(/<a\s/g) || []).length, 1)
  const text = visibleText(mail.htmlContent)
  const received = text.match(RECEIVED)
  assert.ok(received, 'receipt time in KST')
  assert.equal(text,
    `새 문의가 접수되었습니다 회사·브랜드 ${expected.companyBrand} 유입경로 홈페이지 관심 서비스 ${expected.services} ` +
    `예상 예산 ${expected.budget} 문의 앞부분 ${expected.excerpt ?? (sent.message ? sent.message.split('\n')[0] : '미기재')} 접수 시각 ${received[1]} (한국시간) ` +
    '문의 전문과 연락처는 인트라넷에서 확인해 주세요. 광고 문의는 담당자를 배정하고, 협업 제안은 별도로 처리해 주세요. 인트라넷 공식 문의 바로가기')
  for (const key of PRIVATE_KEYS) {
    if (!sent[key] || key === 'message') continue   // 문의는 첫 글줄 앞부분만 싣는다(2026-12-01) — 둘째 줄부터는 아래에서 확인
    assert.ok(!(mail.subject + mail.htmlContent).includes(sent[key]), `private field leaked: ${key}`)
  }
  assert.doesNotMatch(mail.htmlContent, /<script>|<b>/)
  for (const line of String(sent.message || '').split('\n').slice(1).filter(l => l.trim().length > 3)) assert.ok(!visibleText(mail.htmlContent).includes(line), 'only the first line of the inquiry: ' + line)
}

const contactExpected = { companyBrand: 'FAKE_COMPANY_782 · FAKE_BRAND_782', services: 'FAKE SERVICE 782', budget: 'FAKE_BUDGET_782', excerpt: 'FAKE_MESSAGE_782 <script>bad</script>' }
const estimateExpected = { companyBrand: 'FAKE_COMPANY_782', services: '마케팅팀 구독(견적 조합)', budget: '월 90만 원(부가세 별도, 견적 조합)', excerpt: 'FAKE_MESSAGE_782 <script>bad</script>' }

test('contact handler shares only basic info with staff while preserving backup and forwarding', async t => {
  // 화면이 보내는 모양(표시 포함) — 백업·인트라넷에는 표시 없이 그대로 남는다
  const { response, mails, receipts, leads, forwarded } = await submit(t, 'contact', { ...contact, withBrochure: true })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { ok: true })
  assert.equal(mails.length, 1)
  assert.deepEqual(receipts.map(mail => mail.to), [[{ email: contact.email }]])
  assert.deepEqual(mails[0].to, staff.map(email => ({ email })))
  assert.deepEqual(mails[0].replyTo, { email: 'reply@example.test' })
  assert.equal(leads.length, 1)
  assert.equal(leads[0].type, 'contact')
  assert.deepEqual(leads[0].data, contact)
  assert.equal(forwarded.length, 1)
  assert.deepEqual(forwarded[0].body.data, contact)
  assert.equal(forwarded[0].body.external_id, leads[0].key)
  assert.equal(forwarded[0].headers['X-Inquiry-Key'], 'fake-intranet-key')
  notification(mails[0], contactExpected)
})

const estimate = {
  company: contact.company, name: contact.name, phone: contact.phone, email: contact.email,
  message: contact.message, items: ['reels', 'landing'], privacy: true,
  total: 1, // The server must still recompute, not trust the submitted total.
}

for (const source of ['home', 'subscription']) {
  test(`estimate ${source} preserves customer quote, backup and forwarding but sends staff only basic info`, async t => {
    const { response, mails, receipts, leads, forwarded } = await submit(t, 'estimate', { ...estimate, source })
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { ok: true, total: 90 })
    assert.equal(mails.length, 2)
    assert.equal(receipts.length, 0)
    const customer = mails.find(mail => mail.to[0].email === contact.email)
    const internal = mails.find(mail => mail.to[0].email === staff[0])
    assert.equal(customer.subject, `[인애드컴퍼니] ${contact.company} 마케팅 팀구독 견적 조합 내역`)
    assert.match(customer.htmlContent, /90만 원/)
    assert.match(customer.htmlContent, /릴스 소재 제작/)
    assert.ok(customer.htmlContent.includes(source === 'home' ? '/#homeEstimate' : '/marketing/subscription#estimate'))
    // SHA-256 of real handler output (fake inputs above). 2026-12-15 구독 가격 개편(항목 8가지·월 200만 원)으로 손님 메일 내용이 바뀌어 기준값을 새로 잡았다(고른 항목 reels·landing).
    const baseline = {
      home: '56d55a8e94e7b7840f7e745664d0507ce5f9eb02697f86fde50613f56a10d184',
      subscription: '858e8501307aba90b8b60c48c4c1c3f6069e4e1eeefb4feda1bd55331fe7928b',
    }
    assert.equal(createHash('sha256').update(customer.htmlContent).digest('hex'), baseline[source])
    assert.equal(leads.length, 1)
    assert.equal(leads[0].type, 'contact')
    assert.equal(leads[0].data.estimateSource, source)
    assert.equal(leads[0].data.estimateItems, 'reels,landing')
    assert.equal(leads[0].data.estimateTotal, '90')
    assert.equal(leads[0].data.company, contact.company)
    assert.ok(leads[0].data.message.includes(contact.message))
    assert.ok(leads[0].data.message.includes('90만 원'))
    assert.equal(forwarded.length, 1)
    assert.deepEqual(forwarded[0].body.data, leads[0].data)
    assert.equal(forwarded[0].body.external_id, leads[0].key)
    assert.deepEqual(internal.to, staff.map(email => ({ email })))
    notification(internal, estimateExpected, estimate)
  })
}

test('missing basic info is shown as 미기재, duplicate brand is collapsed and markup is escaped', async t => {
  const minimal = { email: 'not-an-email' }
  const first = await submit(t, 'contact', minimal)
  assert.deepEqual(await first.response.json(), { ok: true })
  notification(first.mails[0], { companyBrand: '미기재', services: '미기재', budget: '미기재' }, minimal)
  const same = { ...contact, brand: contact.company, budget: '100만_원_미만', budgetCustom: '' }
  const second = await submit(t, 'contact', same)
  notification(second.mails[0], { companyBrand: 'FAKE_COMPANY_782', services: 'FAKE SERVICE 782', budget: '100만 원 미만' }, same)
  const hostile = { ...contact, company: '<b>ACME</b> & Co', brand: '' }
  const third = await submit(t, 'contact', hostile)
  assert.ok(third.mails[0].htmlContent.includes('&lt;b&gt;ACME&lt;/b&gt; &amp; Co'))
  notification(third.mails[0], { ...contactExpected, companyBrand: '<b>ACME</b> & Co' }, hostile)
})

test('customer mail failure still accepts estimate and sends the staff notification', async t => {
  const { response, mails, leads, forwarded } = await submit(t, 'estimate', estimate, { failCustomer: true })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { ok: true, total: 90 })
  assert.equal(leads.length, 1)
  assert.equal(forwarded.length, 1)
  notification(mails.find(mail => mail.to[0].email === staff[0]), estimateExpected, estimate)
})

test('intranet failure does not prevent contact backup or notification', async t => {
  const { response, mails, leads } = await submit(t, 'contact', contact, { failIntranet: true })
  assert.equal(response.status, 200)
  assert.equal(leads.length, 1)
  notification(mails[0], contactExpected)
})

test('staff provider failure still returns 500 while preserving backup and forwarding', async t => {
  const { response, leads, forwarded } = await submit(t, 'contact', contact, { failStaff: true })
  assert.equal(response.status, 500)
  assert.equal((await response.json()).ok, false)
  assert.deepEqual(leads[0].data, contact)
  assert.deepEqual(forwarded[0].body.data, contact)
})

test('preview redirection remains intact and skips intranet forwarding', async t => {
  const { response, mails, forwarded } = await submit(t, 'contact', contact, {
    env: { SITE_ENV: 'preview', MAIL_REDIRECT_TO: 'preview@example.test' },
  })
  assert.equal(response.status, 200)
  assert.deepEqual(mails[0].to, [{ email: 'preview@example.test' }])
  assert.equal(mails[0].subject, '[테스트서버] [공식 문의] FAKE_COMPANY_782 · FAKE_BRAND_782 · 홈페이지')
  assert.match(mails[0].htmlContent, /\[테스트 서버\] 원래 받는 사람: staff-one@example.test, staff-two@example.test/)
  assert.equal(forwarded.length, 0)
})

test('brochure acknowledgement remains customer-only and keeps its backup', async t => {
  const { response, mails, leads, forwarded } = await submit(t, 'brochure', { email: contact.email })
  assert.equal(response.status, 200)
  assert.equal(mails.length, 1)
  assert.deepEqual(mails[0].to, [{ email: contact.email }])
  assert.match(mails[0].htmlContent, /소개서 다운로드/)
  assert.match(mails[0].htmlContent, /포트폴리오 보기/)
  assert.doesNotMatch(mails[0].htmlContent, /homepage_inquiries/)
  assert.equal(leads.length, 1)
  assert.equal(leads[0].type, 'brochure')
  assert.deepEqual(leads[0].data, { email: contact.email })
  assert.equal(forwarded.length, 0)
})

// 회사명이 없으면 메일 주소 뒤쪽으로 회사 이름을 짐작하고(개인 메일이면 '개인메일'), 제목에 관심 서비스도 붙인다(사용자 결정 2026-12-01).
// 메일 주소 전체·이름·문의 내용은 여전히 넣지 않는다.
test('no company: subject and company row use the mail company hint or 개인메일, never the address itself', async t => {
  const corp = { email: 'ceo782@mail.gajja-beauty.co.kr', name: 'FAKE_NAME_782', message: 'FAKE_MESSAGE_782', services: '바이럴_마케팅' }
  const a = await submit(t, 'contact', corp)
  notification(a.mails[0], { companyBrand: 'gajja-beauty (메일 주소로 추정)', subjectName: 'gajja-beauty · 바이럴 마케팅', services: '바이럴 마케팅', budget: '미기재', excerpt: 'FAKE_MESSAGE_782' }, corp)
  assert.ok(!JSON.stringify(a.mails[0]).includes('ceo782'))
  const personal = { email: 'fake782@gmail.com', name: 'FAKE_NAME_782', message: '\n  다이어트 보조제 메타 광고 문의드립니다 예산은 월 200 정도입니다  \nFAKE_SECOND_LINE_782' }
  const b = await submit(t, 'contact', personal)
  notification(b.mails[0], { companyBrand: '미기재 (개인메일)', subjectName: '개인메일 · “다이어트 보조제 메타 광고 문의드립니…”', services: '미기재', budget: '미기재', excerpt: '다이어트 보조제 메타 광고 문의드립니다 예산은 월 200 정도입니다' }, personal)
  assert.ok(!JSON.stringify(b.mails[0]).includes('FAKE_SECOND_LINE_782'))
  assert.ok(!JSON.stringify(b.mails[0]).includes('fake782'))
  const filler = { company: '문의', email: 'fake782@naver.com', services: '체험단' }
  const c = await submit(t, 'contact', filler)
  notification(c.mails[0], { companyBrand: '미기재 (개인메일)', subjectName: '개인메일 · 체험단', services: '체험단', budget: '미기재', excerpt: '미기재' }, filler)
  // 견적 조합 문의: 조합 내역이 아니라 손님이 쓴 글의 첫 줄
  const est = await submit(t, 'estimate', { company: '가짜상사', name: 'FAKE_NAME_782', phone: '010-0000-0782', email: 'e782@gajja.co.kr', message: '릴스 위주로 하고 싶어요\n둘째 줄782', items: ['reels'], privacy: true, source: 'home' })
  const staffMail = est.mails.find(m => m.subject.startsWith('[공식 문의]'))
  assert.ok(visibleText(staffMail.htmlContent).includes('문의 앞부분 릴스 위주로 하고 싶어요 접수 시각'))
  assert.ok(!staffMail.htmlContent.includes('둘째 줄782'))
  // 일반 문의에 손님이 [문의 내용] 을 적어도 첫 줄만(뒤쪽 연락처가 앞부분으로 오지 않게)
  const tricky = { email: 't782@gmail.com', message: '광고 상담 부탁드립니다\n[문의 내용]\n담당자 연락처 010-9999-0782' }
  const tr = await submit(t, 'contact', tricky)
  assert.ok(visibleText(tr.mails[0].htmlContent).includes('문의 앞부분 광고 상담 부탁드립니다 접수 시각'))
  assert.ok(!JSON.stringify(tr.mails[0]).includes('010-9999-0782'))
  // 견적 손님 글 안의 또 다른 [문의 내용] 은 그대로 손님 글(첫 표시만 뗀다)
  const est2 = await submit(t, 'estimate', { company: '가짜상사', name: 'N', phone: '010-0000-0782', email: 'e782@gajja.co.kr', message: '첫 줄 손님 글\n[문의 내용]\n010-8888-0782', items: ['reels'], privacy: true, source: 'home' })
  const sm2 = est2.mails.find(m => m.subject.startsWith('[공식 문의]'))
  assert.ok(visibleText(sm2.htmlContent).includes('문의 앞부분 첫 줄 손님 글 접수 시각'))
  assert.ok(!sm2.htmlContent.includes('010-8888-0782'))
})
