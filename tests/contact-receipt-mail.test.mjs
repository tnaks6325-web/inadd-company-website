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
// 지금 화면 스크립트가 보내는 모양: 문의 + 소개서 함께 보내기 표시
const merged = { ...contact, withBrochure: true }
const AT = Date.UTC(2026, 11, 29, 1, 20) // 한국시간 2026-12-29 10:20
const ADDRESS = '가짜시 가짜구 1'
const REPLY = 'reply@example.test'
const HEADLINE = '문의가 접수되었습니다.\n회사소개서를 함께 보내드립니다.'
const REPLY_WITHIN = '1영업일 이내 담당자가 이 메일 주소로 회신드리겠습니다.'
const WAITING = '회신을 기다리시는 동안 소개서와 캠페인 사례를 살펴보세요.'
const NOT_ME = '본인이 문의하지 않으셨다면 이 메일은 무시하셔도 됩니다.'
const sha = text => createHash('sha256').update(text).digest('hex')

const unescape = text => text.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
function textLines(html) {
  return unescape(html.replace(/<head>[\s\S]*?<\/head>/, '').replace(/\s*\n\s*/g, ' ')
    .replace(/<br\s*\/?>|<\/h1>|<\/td>|<\/p>/g, '\n').replace(/<[^>]*>/g, ''))
    .split('\n').map(line => line.replace(/[ \t]+/g, ' ').trim()).filter(Boolean)
}
const render = (data, at = AT) => contactReceiptTemplate(data, HEADLINE, ADDRESS, REPLY, at)
// '접수하신 내용' 표의 줄을 '이름: 값'으로
const listOf = html => [...html.matchAll(/<tr><td style="width:84px;[^"]*">([^<]*)<\/td><td [^>]*>([\s\S]*?)<\/td><\/tr>/g)]
  .map(([, label, value]) => `${label}: ${unescape(value.replace(/<br>/g, '\n'))}`)
const greetingOf = html => textLines(html).find(line => line.startsWith('안녕하세요,'))

async function submit(t, route, body, options = {}) {
  const values = new Map([['contact_mail_recipients', JSON.stringify(staff)], ...Object.entries(options.kv || {})])
  const calls = []
  const pending = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const request = { url: String(url), ...init, raw: init.body, body: JSON.parse(init.body) }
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
  const sent = calls.filter(call => call.url === 'https://api.brevo.com/v3/smtp/email')
  const mails = sent.map(call => call.body)
  return {
    response, mails,
    receipts: mails.filter(mail => mail.subject.includes('문의 접수 확인의 건')),
    internal: mails.filter(mail => mail.subject.includes('[공식 문의]')),
    // 바깥으로 나간 글자 그대로
    staffRaw: sent.filter(call => call.body.subject.includes('[공식 문의]')).map(call => call.raw),
    intranetRaw: calls.filter(call => call.url.startsWith('https://intranet.example.test')).map(call => call.raw),
    leadRaw: [...values].filter(([key]) => key.startsWith('lead_')).map(([, value]) => value),
  }
}

test('exact subject and text', () => {
  assert.equal(contactReceiptSubject(contact), '[인애드컴퍼니] 가짜상사 문의 접수 확인의 건')
  const html = render(contact)
  assert.deepEqual(textLines(html), [
    'IN AD COMPANY', '문의가 접수되었습니다.', '회사소개서를 함께 보내드립니다.',
    '안녕하세요, 가짜이름 가짜직함님. 문의해 주셔서 감사합니다.', REPLY_WITHIN,
    '접수하신 내용',
    '접수일', '2026년 12월 29일 10:20',
    '회사', '가짜상사',
    '관심 서비스', '바이럴 마케팅, 체험단',
    '문의 내용', '첫 줄 문의입니다', '둘째 줄 문의입니다',
    WAITING,
    '소개서 다운로드', '포트폴리오 보기', '받기 전에 살펴보고 싶으시면 여기서 미리보기를 클릭해 주세요.',
    'IN AD COMPANY', '대표 : 김수만', ADDRESS,
    `📞 010-9186-9944 ✉ ${REPLY} 🌐 inadcompany.co.kr`,
    '본 메일은 inadcompany.co.kr 문의 폼을 통해 자동 발송되었습니다.', NOT_ME, '수신을 원하지 않으시면 수신 거부를 요청해 주세요.',
  ])
  assert.match(html, /첫 줄 문의입니다<br>둘째 줄 문의입니다/)
  assert.match(html, /href="https:\/\/www\.inadcompany\.co\.kr\/company-profile\/download"/)
})

test('received time is Korean time without zero-padded month or day', () => {
  assert.equal(listOf(render({}, Date.UTC(2026, 11, 31, 15, 5)))[0], '접수일: 2027년 1월 1일 00:05')
})

test('empty values drop their row and the greeting falls back', () => {
  assert.equal(greetingOf(render({ name: '가짜이름' })), '안녕하세요, 가짜이름님. 문의해 주셔서 감사합니다.')
  assert.equal(greetingOf(render({ position: '가짜직함' })), '안녕하세요, 담당자님. 문의해 주셔서 감사합니다.')
  const bare = { name: '  ', company: '', services: '', message: ' \n ' }
  assert.equal(greetingOf(render(bare)), '안녕하세요, 담당자님. 문의해 주셔서 감사합니다.')
  assert.deepEqual(listOf(render(bare)), ['접수일: 2026년 12월 29일 10:20'])
  assert.equal(contactReceiptSubject(bare), '[인애드컴퍼니] 문의 접수 확인의 건')
  assert.doesNotMatch(render({}), /undefined|null|미기재/)
})

test('filler company words are skipped in favour of the brand, or dropped', () => {
  const branded = { company: '없음', brand: '가짜브랜드' }
  assert.equal(contactReceiptSubject(branded), '[인애드컴퍼니] 가짜브랜드 문의 접수 확인의 건')
  assert.ok(listOf(render(branded)).includes('회사: 가짜브랜드'))
  const filler = { company: ' N/A ', brand: '개인' }
  assert.equal(contactReceiptSubject(filler), '[인애드컴퍼니] 문의 접수 확인의 건')
  assert.equal(listOf(render(filler)).length, 1)
})

test('every value is HTML-escaped', () => {
  const x = '<b>"&\'</b>'
  const html = contactReceiptTemplate({ name: x, position: x, company: x, services: x, message: x }, x, x, REPLY, AT)
  assert.doesNotMatch(html, /<b>|<\/b>/)
  // 이름·직함·회사·서비스·내용 + 제목(headline)·바닥 주소
  assert.equal(html.split('&lt;b&gt;&quot;&amp;&#39;&lt;/b&gt;').length - 1, 7)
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
      assert.doesNotMatch(render(data), /evil|악성사이트|123\.45/i, `${key}: ${JSON.stringify(link)} left in markup`)
    }
  }
})

test('Korean text around a link and ordinary numbers or sentences are kept', () => {
  assert.equal(listOf(render({ message: '사이트는evil.com입니다' }))[1], '문의 내용: 사이트는(링크 생략)입니다')
  const plain = '예산은 1.5억입니다.감사합니다 연락처 010.1234.5678 버전 v2.0, No.1 (주)가짜 Co.,Ltd. Hotel:서울'
  assert.equal(listOf(render({ message: plain }))[1], `문의 내용: ${plain}`)
})

test('crafted text cannot make link removal slow', () => {
  const full = unit => unit.repeat(Math.ceil(2000 / unit.length)).slice(0, 2000)
  const units = ['1.', '123.', '1.1.1.1.', '-.', '1-.', '1。', '1', '-', '1-', 'a', 'a.', 'a-', 'a@', '1@', 'a.@',
    '가', '가.', '가1.', '1가.', '1가', '가-', 'www.', 'www', ':', '/', '://', 'a:', 'a://', 'tel:', '.', ' ', '. ',
    '_', '%', '+', 'a+', 'a_.', '。', 'a.co_', '.com_', 'xn--', '한국', 'é.', '\u200d', '😀.', 'a1-._%+@:/?# 가.']
  const inputs = [...units.map(full), '1.'.repeat(999) + '1']
  for (const message of inputs) {
    const started = performance.now()
    render({ message })
    const spent = performance.now() - started
    assert.ok(spent < 500, `${JSON.stringify(message.slice(0, 12))} x${message.length}: ${spent.toFixed(0)}ms`)
  }
})

test('domains made of digit labels are still removed, plain numbers are kept', () => {
  const shown = message => listOf(render({ message }))[1].replace('문의 내용: ', '')
  for (const link of ['1.1.com', '010-1234.kr', '12가.com', '가12.com', '1.-.a1.io']) assert.equal(shown(link), '(링크 생략)', link)
  for (const plain of ['1.2.3', '2026.12.29', '010-1234.5678', '1.'.repeat(30) + '1']) assert.equal(shown(plain), plain, plain)
})

test('the message shows at most 300 whole code points', () => {
  const shown = message => listOf(render({ message })).slice(1).join('\n').replace('문의 내용: ', '')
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
  const size = data => textLines(render(data)).join('').length
  // 이름 50 + 직함 50 + 회사 100 + 서비스 200 과 줄 이름만큼만 늘어난다
  assert.ok(size({ name: long, position: long, company: long, services: long }) - size({}) < 450)
  const subject = contactReceiptSubject({ company: '가짜\r\nBcc: x\u0000\u0007 상사' })
  assert.equal(subject, '[인애드컴퍼니] 가짜 Bcc: x 상사 문의 접수 확인의 건')
  assert.equal(contactReceiptSubject({ company: '😀'.repeat(80) }), `[인애드컴퍼니] ${'😀'.repeat(60)} 문의 접수 확인의 건`)
})

test('/contact with the flag sends one merged mail to the customer and one staff mail', async t => {
  const { response, mails, receipts, internal } = await submit(t, 'contact', { ...merged, email: `  ${contact.email}  ` }, { kv: { brochure_mail_headline: HEADLINE } })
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
  assert.ok(receipts[0].htmlContent.includes('문의가 접수되었습니다.<br>회사소개서를 함께 보내드립니다.'))
  assert.match(receipts[0].htmlContent, /소개서 다운로드/)
})

// 화면 스크립트를 예전 것으로 기억한 방문자는 /contact 와 /brochure 를 둘 다 부른다
test('/contact without the flag sends the customer nothing, so an old page still gets one mail', async t => {
  for (const flag of [undefined, false, 'true', 1]) {
    const { response, mails, internal } = await submit(t, 'contact', { ...contact, withBrochure: flag })
    assert.equal(response.status, 200)
    assert.equal(mails.length, 1, String(flag))
    assert.equal(internal.length, 1, String(flag))
  }
  const old = [await submit(t, 'contact', contact), await submit(t, 'brochure', { email: contact.email, emailAgree: 'on' })]
  const toCustomer = old.flatMap(r => r.mails).filter(mail => mail.to[0].email === contact.email)
  assert.equal(toCustomer.length, 1)
})

test('the flag never reaches the lead backup, the intranet or the staff mail', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: AT })
  t.mock.method(crypto, 'randomUUID', () => '11111111-1111-4111-8111-111111111111')
  const plain = await submit(t, 'contact', contact)
  const flagged = await submit(t, 'contact', merged)
  for (const key of ['leadRaw', 'intranetRaw', 'staffRaw']) {
    assert.equal(flagged[key].length, 1, key)
    assert.deepEqual(flagged[key], plain[key], key)
    assert.doesNotMatch(flagged[key][0], /withBrochure/, key)
  }
  assert.equal(flagged.receipts.length, 1)
})

test('the receipt idempotency key follows the lead backup key', async t => {
  let now = AT
  let id = '11111111-1111-4111-8111-111111111111'
  t.mock.method(Date, 'now', () => now)
  t.mock.method(crypto, 'randomUUID', () => id)
  const key = async () => (await submit(t, 'contact', merged)).receipts[0].headers.idempotencyKey
  const first = await key()
  assert.equal(await key(), first)
  now += 1
  assert.notEqual(await key(), first)
})

test('bad, multiple or blank addresses send no receipt', async t => {
  const bad = ['', '   ', undefined, 'not-an-email', 'a@b', 'a@example.test,b@example.test', 'a@example.test;b@example.test',
    'a@example.test b@example.test', 'Name <a@example.test>', 'a@@example.test', 'a@example.test\r\nBcc:x@example.test', 12, ['a@example.test']]
  for (const email of bad) {
    const { response, mails, internal } = await submit(t, 'contact', { ...merged, email })
    assert.equal(response.status, 200, JSON.stringify(email))
    assert.equal(mails.length, 1, JSON.stringify(email))
    assert.equal(internal.length, 1, JSON.stringify(email))
  }
})

test('a failing receipt changes nothing else and logs no address or content', async t => {
  const logged = []
  t.mock.method(console, 'error', (...args) => logged.push(args.join(' ')))
  const { response, internal } = await submit(t, 'contact', merged, { failReceipt: true })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { ok: true })
  assert.equal(internal.length, 1)
  assert.equal(logged.length, 1)
  assert.match(logged[0], /\[mail\/contact\] 접수 확인 메일 실패.*503/)
  assert.doesNotMatch(logged[0], /customer915|가짜|fake failure/)
})

test('staff mail failure still returns 500', async t => {
  t.mock.method(console, 'error', () => {})
  const { response } = await submit(t, 'contact', merged, { failStaff: true })
  assert.equal(response.status, 500)
  assert.equal((await response.json()).ok, false)
})

test('no receipt when the lead backup fails', async t => {
  t.mock.method(console, 'error', () => {})
  const { response, mails } = await submit(t, 'contact', merged, { failBackup: true })
  assert.equal(response.status, 500)
  assert.equal(mails.length, 0)
})

test('/estimate sends no second receipt', async t => {
  const { response, mails, receipts } = await submit(t, 'estimate', { ...merged, items: ['reels'], privacy: true })
  assert.equal(response.status, 200)
  assert.equal(mails.length, 2)
  assert.equal(receipts.length, 0)
})

test('preview server redirects the receipt too', async t => {
  const { mails, receipts } = await submit(t, 'contact', merged, { env: { SITE_ENV: 'preview', MAIL_REDIRECT_TO: 'preview@example.test' } })
  assert.equal(mails.length, 2)
  assert.ok(mails.every(mail => mail.to.length === 1 && mail.to[0].email === 'preview@example.test'))
  assert.equal(receipts[0].subject, '[테스트서버] [인애드컴퍼니] 가짜상사 문의 접수 확인의 건')
  assert.match(receipts[0].htmlContent, /\[테스트 서버\] 원래 받는 사람: customer915@example\.test/)
})

const BROCHURE_KV = {
  brochure_mail_headline: HEADLINE, brochure_mail_subject: '가짜 소개서 제목', brochure_mail_body: '가짜 <본문>\n둘째 줄',
  about_address: '가짜시 가짜구 1', about_address_detail: '2층',
}

// 소개서만 보내는 길은 합치기 전 결과와 한 글자도 다르지 않아야 한다(값은 고치기 전 코드로 잡음)
test('the plain /brochure mail stays byte-identical', async t => {
  const saved = await submit(t, 'brochure', { email: contact.email }, { kv: BROCHURE_KV })
  assert.equal(saved.mails[0].subject, '가짜 소개서 제목')
  assert.equal(sha(saved.mails[0].htmlContent), 'd40ee4c3aa8e631fe1855cd14f00d70d4d68b26d02a83dc7ce9c39eb94bfc376')
  const defaults = await submit(t, 'brochure', { email: contact.email }, { env: { MAIL_REPLY_TO: '' } })
  assert.equal(sha(defaults.mails[0].htmlContent), '44fdf34ba481d6552324aff83f94681cd4cc3d138de817606bf7996503616421')
})

// 대표 승인본: 소개서 메일과 같은 틀에서 아래 곳만 다르다
test('the merged mail is the brochure mail with only the approved changes', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: AT })
  const plain = (await submit(t, 'brochure', { email: contact.email }, { kv: BROCHURE_KV })).mails[0].htmlContent
  const actual = (await submit(t, 'contact', merged, { kv: BROCHURE_KV })).receipts[0].htmlContent
  const table = actual.slice(actual.indexOf('\n    <!-- 접수하신 내용 -->'), actual.indexOf('    <!-- ── 로고 마크'))
  const contacts = actual.match(/<p style="margin:0;font-size:12px;line-height:1\.9;">.*<\/p>/)?.[0]
  let expected = plain
  const change = (from, to) => {
    assert.ok(typeof from === 'string' ? expected.includes(from) : from.test(expected), `not in the brochure mail: ${from}`)
    expected = expected.replace(from, () => to)
  }
  change("'Malgun Gothic',sans-serif;\">", "'Malgun Gothic',sans-serif;word-break:keep-all;\">")
  change('가짜 &lt;본문&gt;<br>둘째 줄', `안녕하세요, 가짜이름 가짜직함님. 문의해 주셔서 감사합니다.<br>${REPLY_WITHIN}`)
  change('    <!-- ── 로고 마크', table + '    <!-- ── 로고 마크')
  change('담당자가 확인 후 회신드릴 예정입니다.<br>그동안 소개서와 캠페인 사례를 살펴보세요.', WAITING)
  change('padding:14px 26px', 'padding:14px 18px')
  change('padding:13px 26px', 'padding:13px 18px')
  change(/<table cellpadding="0" cellspacing="0">\s*<tr>\s*<td style="padding-right:16px;">[\s\S]*?<\/table>/, contacts)
  change('자동 발송되었습니다.<br>', `자동 발송되었습니다.<br>\n          ${NOT_ME}<br>`)
  assert.equal(actual, expected)
  assert.equal(contacts.match(/<span style="display:inline-block;margin-right:14px;white-space:nowrap;"><a /g).length, 3)
  assert.deepEqual(listOf(table), ['접수일: 2026년 12월 29일 10:20', '회사: 가짜상사', '관심 서비스: 바이럴 마케팅, 체험단', '문의 내용: 첫 줄 문의입니다\n둘째 줄 문의입니다'])
})

// 견적 메일은 한 글자도 바뀌지 않아야 한다(회사·주소·메일이 빈 갈래, 상한 안내 갈래).
test('estimate mail stays byte-identical on the empty and capped branches', () => {
  const all = computeEstimate(ESTIMATE_ITEMS.map(item => item.id))
  assert.equal(sha(estimateReplyTemplate(all, '', '', '', 'home')), 'fb3c822c01a859097ccd5064d89eb71a3a6395cdc6236ee35510f32069353086')
  assert.equal(sha(estimateReplyTemplate(all, '<가짜>', ADDRESS, REPLY)), '828224f2e269f2ad8ec0a26c91603d2b3820383aa8394ee58d33a740edbf8ee5')
})
