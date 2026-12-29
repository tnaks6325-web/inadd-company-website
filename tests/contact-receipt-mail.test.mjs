import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { createHash } from 'node:crypto'
import { createServer } from 'vite'

// 실제 라우터를 그대로 읽고 바깥 통신(fetch)만 가로챈다. 값은 모두 가짜.
const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false }, appType: 'custom' })
after(() => server.close())
const { MailRouter, contactReceiptSubject, contactReceiptTemplate, estimateReplyTemplate } = await server.ssrLoadModule('/src/routes/api-mail.ts')
const { computeEstimate, ESTIMATE_ITEMS } = await server.ssrLoadModule('/src/lib/subscription-estimate.ts')

const staff = ['staff-one@example.test']
const contact = {
  formType: 'agency', name: '가짜이름', position: '가짜직함', phone: '010-0000-0915',
  email: 'customer915@example.test', company: '가짜상사', services: '바이럴_마케팅, 체험단',
  message: '첫 줄 문의입니다\n둘째 줄 문의입니다',
}
const AT = Date.UTC(2026, 11, 29, 1, 20) // 한국시간 2026-12-29 10:20
const ADDRESS = '가짜시 가짜구 1'
const REPLY = 'reply@example.test'
const SIGN = ['본인이 문의하지 않으셨다면 이 메일은 무시하셔도 됩니다.', '감사합니다.', '(주)인애드컴퍼니 드림']
const HEAD = ['(주)인애드컴퍼니입니다.', '보내 주신 문의가 정상적으로 접수되었습니다.', '담당자가 내용을 확인한 뒤 이 메일 주소로 회신드리겠습니다.', '■ 접수하신 내용']
const FOOTER = ['인애드컴퍼니 · 대표 김수만', ADDRESS, `문의 ${REPLY} · 010-9186-9944`, '본 메일은 inadcompany.co.kr 문의 접수에 따라 자동 발송되었습니다.']

function textLines(html) {
  return html.replace(/<head>[\s\S]*?<\/head>/, '').replace(/\s*\n\s*/g, ' ')
    .replace(/<br\s*\/?>|<\/td>|<\/p>/g, '\n').replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .split('\n').map(line => line.replace(/[ \t]+/g, ' ').trim()).filter(Boolean)
}
const render = (data, at = AT) => contactReceiptTemplate(data, ADDRESS, REPLY, at)
// 목록 부분(■ 접수하신 내용 다음부터 안내 문장 앞까지)
const listOf = html => {
  const lines = textLines(html)
  return lines.slice(lines.indexOf('■ 접수하신 내용') + 1, lines.indexOf(SIGN[0]))
}

async function submit(t, route, body, options = {}) {
  const values = new Map([['contact_mail_recipients', JSON.stringify(staff)]])
  const calls = []
  const pending = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const request = { url: String(url), ...init, body: JSON.parse(init.body) }
    calls.push(request)
    if (request.url === 'https://api.brevo.com/v3/smtp/email') {
      const toStaff = request.body.subject.includes('[공식 문의]')
      const failed = toStaff ? options.failStaff : options.failReceipt
      // 공급자 오류 문구에 주소가 섞여 돌아오는 경우까지 흉내 낸다
      return new Response(JSON.stringify({ messageId: 'fake', message: `fake failure for ${request.body.to[0].email}` }), { status: failed ? 503 : 201 })
    }
    assert.equal(request.url, 'https://intranet.example.test/api/homepage-inquiries/ingest', 'never access an unexpected endpoint')
    return new Response('{}', { status: 200 })
  })
  const env = {
    BREVO_API_KEY: 'fake-provider-key', MAIL_REPLY_TO: REPLY,
    INTRANET_INQUIRY_KEY: 'fake-intranet-key', INTRANET_URL: 'https://intranet.example.test',
    ADMIN_KV: {
      get: async key => values.get(key) ?? null,
      put: async (key, value) => {
        if (options.failBackup && key.startsWith('lead_')) throw new Error('fake backup failure')
        values.set(key, value)
      },
    },
    ...options.env,
  }
  const response = await MailRouter.request(`https://website.example.test/${route}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://website.example.test' }, body: JSON.stringify(body),
  }, env, { waitUntil: promise => pending.push(promise) })
  await Promise.all(pending)
  const mails = calls.filter(call => call.url === 'https://api.brevo.com/v3/smtp/email').map(call => call.body)
  return {
    response, mails,
    receipts: mails.filter(mail => mail.subject.includes('문의 접수 확인의 건')),
    internal: mails.filter(mail => mail.subject.includes('[공식 문의]')),
  }
}

test('exact subject and text', () => {
  assert.equal(contactReceiptSubject(contact), '[인애드컴퍼니] 가짜상사 문의 접수 확인의 건')
  const html = render(contact)
  assert.deepEqual(textLines(html), [
    '안녕하세요, 가짜이름 가짜직함님.', ...HEAD,
    '- 접수일: 2026년 12월 29일 10:20',
    '- 회사: 가짜상사',
    '- 관심 서비스: 바이럴 마케팅, 체험단',
    '- 문의 내용: 첫 줄 문의입니다', '둘째 줄 문의입니다',
    ...SIGN, ...FOOTER,
  ])
  assert.match(html, /첫 줄 문의입니다<br>둘째 줄 문의입니다/)
  assert.match(html, /background:#21306F/)
  assert.match(html, /background:#EDEDED/)
  assert.doesNotMatch(html, /border-radius:4px;">회사소개서|<a [^>]*display:inline-block/)
})

test('received time is Korean time without zero-padded month or day', () => {
  assert.equal(listOf(render({}, Date.UTC(2026, 11, 31, 15, 5)))[0], '- 접수일: 2027년 1월 1일 00:05')
})

test('empty values drop their line and the greeting falls back', () => {
  assert.equal(textLines(render({ name: '가짜이름' }))[0], '안녕하세요, 가짜이름님.')
  assert.equal(textLines(render({ position: '가짜직함' }))[0], '안녕하세요, 담당자님.')
  const bare = { name: '  ', company: '', services: '', message: ' \n ' }
  assert.equal(textLines(render(bare))[0], '안녕하세요, 담당자님.')
  assert.deepEqual(listOf(render(bare)), ['- 접수일: 2026년 12월 29일 10:20'])
  assert.equal(contactReceiptSubject(bare), '[인애드컴퍼니] 문의 접수 확인의 건')
  assert.doesNotMatch(render({}), /undefined|null|미기재/)
})

test('filler company words are skipped in favour of the brand, or dropped', () => {
  const branded = { company: '없음', brand: '가짜브랜드' }
  assert.equal(contactReceiptSubject(branded), '[인애드컴퍼니] 가짜브랜드 문의 접수 확인의 건')
  assert.ok(listOf(render(branded)).includes('- 회사: 가짜브랜드'))
  const filler = { company: ' N/A ', brand: '개인' }
  assert.equal(contactReceiptSubject(filler), '[인애드컴퍼니] 문의 접수 확인의 건')
  assert.equal(listOf(render(filler)).length, 1)
})

test('every value is HTML-escaped', () => {
  const x = '<b>"&\'</b>'
  const html = contactReceiptTemplate({ name: x, position: x, company: x, services: x, message: x }, x, REPLY, AT)
  assert.doesNotMatch(html, /<b>|<\/b>/)
  assert.equal(html.split('&lt;b&gt;&quot;&amp;&#39;&lt;/b&gt;').length - 1, 6)
})

const LINKS = [
  'https://evil.example/path?a=1', 'HTTP://EVIL.io', 'ftp://evil.net/x', 'www.evil', 'WWW.evil.com/pay',
  'evil.com', 'evil.co.kr/login', 'bit.ly/evil', 'sub.evil-site.xyz:8080/a_b', 'evil_site.shop', '피싱evil.kr',
  'evil.한국', '악성사이트.com', 'evil@evil.com', 'mailto:evil@evil.com', 'tel:01000000000evil',
  '123.45.67.89/evil', 'evil\u200b.com', 'ev\u0001il.com', 'evil。com', 'evil．com',
]

test('links are removed from every field and from the subject', () => {
  for (const link of LINKS) {
    for (const key of ['name', 'position', 'company', 'brand', 'services', 'message']) {
      // 직함은 이름이 있을 때만 인사말에 나온다
      const data = { ...(key === 'position' ? { name: '가짜이름' } : {}), [key]: `앞말 ${link} 뒷말` }
      const out = contactReceiptSubject(data) + textLines(render(data)).join('\n')
      assert.ok(out.includes('(링크 생략)'), `${key}: ${JSON.stringify(link)} not marked`)
      assert.doesNotMatch(out, /evil|악성사이트|123\.45/i, `${key}: ${JSON.stringify(link)} survived`)
    }
  }
})

test('Korean text around a link and ordinary numbers or sentences are kept', () => {
  assert.equal(listOf(render({ message: '사이트는evil.com입니다' }))[1], '- 문의 내용: 사이트는(링크 생략)입니다')
  const plain = '예산은 1.5억입니다.감사합니다 연락처 010.1234.5678 버전 v2.0, No.1 (주)가짜 Co.,Ltd. Hotel:서울'
  assert.equal(listOf(render({ message: plain }))[1], `- 문의 내용: ${plain}`)
})

test('the message shows at most 300 whole code points', () => {
  const shown = message => listOf(render({ message })).slice(1).join('\n').replace('- 문의 내용: ', '')
  const exact = 'a'.repeat(299) + '😀'
  assert.equal(shown(exact), exact)
  assert.equal(shown(exact + 'tail'), exact + '…')
  assert.ok(render({ message: exact + 'tail' }).isWellFormed())
  assert.equal(shown('가\r\n나\r다'), '가\n나\n다')
  // 링크를 지운 뒤에 자른다 — 경계에 걸린 주소 조각이 남지 않는다
  assert.doesNotMatch(render({ message: 'a'.repeat(295) + ' evil.com/long' }), /evil/)
  // 아주 긴 입력도 바로 끝나고, 잘렸다는 표시가 남는다
  const huge = 'https://evil.com/' + 'a'.repeat(200000) + ' 뒤쪽글'
  const started = performance.now()
  assert.equal(shown(huge), '(링크 생략)…')
  shown('1'.repeat(200000))
  shown('a.'.repeat(100000))
  assert.ok(performance.now() - started < 2000, 'bounded work')
})

test('other fields are bounded and the subject carries no control characters', () => {
  const long = '긴'.repeat(5000)
  const html = render({ name: long, position: long, company: long, services: long })
  assert.ok(textLines(html).join('').length < 900)
  const subject = contactReceiptSubject({ company: '가짜\r\nBcc: x\u0000\u0007 상사' })
  assert.equal(subject, '[인애드컴퍼니] 가짜 Bcc: x 상사 문의 접수 확인의 건')
  assert.equal(contactReceiptSubject({ company: '😀'.repeat(80) }), `[인애드컴퍼니] ${'😀'.repeat(60)} 문의 접수 확인의 건`)
})

test('/contact sends exactly one receipt to the customer and one staff mail', async t => {
  const { response, mails, receipts, internal } = await submit(t, 'contact', { ...contact, email: `  ${contact.email}  ` })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { ok: true })
  assert.equal(mails.length, 2)
  assert.equal(receipts.length, 1)
  assert.equal(internal.length, 1)
  assert.deepEqual(receipts[0].to, [{ email: contact.email }])
  assert.equal(receipts[0].subject, '[인애드컴퍼니] 가짜상사 문의 접수 확인의 건')
  assert.deepEqual(receipts[0].replyTo, { email: REPLY })
  assert.deepEqual(internal[0].to, staff.map(email => ({ email })))
  assert.match(receipts[0].headers.idempotencyKey, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
})

test('the receipt idempotency key follows the lead backup key', async t => {
  let now = AT
  let id = '11111111-1111-4111-8111-111111111111'
  t.mock.method(Date, 'now', () => now)
  t.mock.method(crypto, 'randomUUID', () => id)
  const key = async () => (await submit(t, 'contact', contact)).receipts[0].headers.idempotencyKey
  const first = await key()
  assert.equal(await key(), first)
  now += 1
  assert.notEqual(await key(), first)
})

test('bad, multiple or blank addresses send no receipt', async t => {
  const bad = ['', '   ', undefined, 'not-an-email', 'a@b', 'a@example.test,b@example.test', 'a@example.test;b@example.test',
    'a@example.test b@example.test', 'Name <a@example.test>', 'a@@example.test', 'a@example.test\r\nBcc:x@example.test', 12, ['a@example.test']]
  for (const email of bad) {
    const { response, mails, internal } = await submit(t, 'contact', { ...contact, email })
    assert.equal(response.status, 200, JSON.stringify(email))
    assert.equal(mails.length, 1, JSON.stringify(email))
    assert.equal(internal.length, 1, JSON.stringify(email))
  }
})

test('a failing receipt changes nothing else and logs no address or content', async t => {
  const logged = []
  t.mock.method(console, 'error', (...args) => logged.push(args.join(' ')))
  const { response, internal } = await submit(t, 'contact', contact, { failReceipt: true })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { ok: true })
  assert.equal(internal.length, 1)
  assert.equal(logged.length, 1)
  assert.match(logged[0], /\[mail\/contact\] 접수 확인 메일 실패.*503/)
  assert.doesNotMatch(logged[0], /customer915|가짜|fake failure/)
})

test('staff mail failure still returns 500', async t => {
  t.mock.method(console, 'error', () => {})
  const { response } = await submit(t, 'contact', contact, { failStaff: true })
  assert.equal(response.status, 500)
  assert.equal((await response.json()).ok, false)
})

test('no receipt when the lead backup fails', async t => {
  t.mock.method(console, 'error', () => {})
  const { response, mails } = await submit(t, 'contact', contact, { failBackup: true })
  assert.equal(response.status, 500)
  assert.equal(mails.length, 0)
})

test('/estimate sends no second receipt', async t => {
  const { response, mails, receipts } = await submit(t, 'estimate', { ...contact, items: ['reels'], privacy: true })
  assert.equal(response.status, 200)
  assert.equal(mails.length, 2)
  assert.equal(receipts.length, 0)
})

test('preview server redirects the receipt too', async t => {
  const { mails, receipts } = await submit(t, 'contact', contact, { env: { SITE_ENV: 'preview', MAIL_REDIRECT_TO: 'preview@example.test' } })
  assert.equal(mails.length, 2)
  assert.ok(mails.every(mail => mail.to.length === 1 && mail.to[0].email === 'preview@example.test'))
  assert.equal(receipts[0].subject, '[테스트서버] [인애드컴퍼니] 가짜상사 문의 접수 확인의 건')
  assert.match(receipts[0].htmlContent, /\[테스트 서버\] 원래 받는 사람: customer915@example\.test/)
})

// 공용 틀로 묶어도 견적 메일은 한 글자도 바뀌지 않아야 한다(회사·주소·메일이 빈 갈래, 상한 안내 갈래).
test('estimate mail stays byte-identical on the empty and capped branches', () => {
  const all = computeEstimate(ESTIMATE_ITEMS.map(item => item.id))
  const hash = html => createHash('sha256').update(html).digest('hex')
  assert.equal(hash(estimateReplyTemplate(all, '', '', '', 'home')), 'fb3c822c01a859097ccd5064d89eb71a3a6395cdc6236ee35510f32069353086')
  assert.equal(hash(estimateReplyTemplate(all, '<가짜>', ADDRESS, REPLY)), '828224f2e269f2ad8ec0a26c91603d2b3820383aa8394ee58d33a740edbf8ee5')
})
