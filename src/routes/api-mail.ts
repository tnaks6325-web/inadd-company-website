/**
 * Brevo Mail API — 상담 폼 이메일 발송
 *
 * POST /api/mail/contact   (일반 상담 - 에이전시/브랜드 → 직원 알림. withBrochure 표시가 있으면 손님에게 접수 확인 + 회사소개서 메일 1통)
 * POST /api/mail/brochure  (회사소개서 요청 — 지금 화면은 부르지 않는다. 예전 화면 스크립트를 기억한 방문자용)
 * POST /api/mail/estimate  (마케팅팀 구독 견적 조합 → 상담 신청 + 손님에게 조합 내역 메일)
 */

import { Hono } from 'hono'
import { sendBrevoEmail } from '../lib/brevo-mail.ts'
import { kvGet } from '../admin/store'
import { resolveRecipients } from './mail-recipients'
import { forwardInquiryToIntranet } from './intranet-inquiry'
import { computeEstimate, estimateText, ESTIMATE_ITEMS, ITEM_COUNT, PACKAGE_PRICE, type Estimate } from '../lib/subscription-estimate'

type Bindings = {
  BREVO_API_KEY?: string
  BREVO_FROM?: string        // 기본값: no-reply@notify.inadcompany.co.kr
  MAIL_REPLY_TO?: string     // 문의 회신용 주소(메일 본문에 노출)
  RESEND_TO?: string         // 기존 환경설정 호환용
  ADMIN_KV: KVNamespace      // home_brochure_url 등 KV 값 읽기용
  MAIL_REDIRECT_TO?: string  // 테스트 서버 전용: 모든 메일을 이 주소로만 보낸다(wrangler.jsonc env.preview)
  SITE_ENV?: string          // 'preview' = 테스트 서버(wrangler.jsonc env.preview)
  INTRANET_INQUIRY_KEY?: string // 인트라넷 문의 받기 전용 키(인트라넷 HOMEPAGE_INQUIRY_KEY 와 같은 값). 없으면 메일만 보낸다
  INTRANET_URL?: string      // 선택. 기본 https://inadd-system.pages.dev
}

const mail = new Hono<{ Bindings: Bindings }>()

mail.use('*', async (c, next) => {
  const origin = c.req.header('Origin')
  if (origin && new URL(origin).host !== new URL(c.req.url).host) {
    return c.json({ ok: false, error: '허용되지 않은 요청입니다.' }, 403)
  }
  const ip = c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For')?.split(',')[0]?.trim() || 'unknown'
  const bucket = Math.floor(Date.now() / 3600000)
  const key = 'mail_rate_' + ip + '_' + bucket
  const count = Number(await c.env.ADMIN_KV?.get(key) || 0)
  if (count >= 10) return c.json({ ok: false, error: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.' }, 429)
  await c.env.ADMIN_KV?.put(key, String(count + 1), { expirationTtl: 7200 })
  await next()
})

async function backupLead(env: Bindings, type: string, data: Record<string, string>): Promise<string> {
  const key = 'lead_' + type + '_' + Date.now() + '_' + crypto.randomUUID().slice(0, 8)
  await env.ADMIN_KV.put(key, JSON.stringify({ type, data, receivedAt: new Date().toISOString() }))
  return key
}

/* ─────────────────────────────────────────────
   공통: 지정 수신자에게 메일 발송
───────────────────────────────────────────── */
export async function sendMailTo(
  env: Bindings,
  to: string | string[],
  subject: string,
  htmlBody: string,
  idempotencyKey?: string,
): Promise<any> {
  let recipients = Array.isArray(to) ? to : [to]
  // 테스트 서버에서는 실제 고객·직원에게 메일이 나가지 않도록 시험 주소로만 보낸다.
  if (env.MAIL_REDIRECT_TO) {
    htmlBody = `<p style="margin:0;padding:12px 16px;background:#fff3cd;color:#664d03;font-size:13px;font-family:sans-serif;">[테스트 서버] 원래 받는 사람: ${recipients.map(escapeHtml).join(', ')}</p>` + htmlBody
    subject = `[테스트서버] ${subject}`
    recipients = [env.MAIL_REDIRECT_TO]
  }
  const from = env.BREVO_FROM || 'In Ad Company <no-reply@notify.inadcompany.co.kr>'
  if (!env.BREVO_API_KEY || recipients.length === 0) {
    throw new Error('메일 환경변수가 설정되지 않았습니다.')
  }
  return await sendBrevoEmail(env.BREVO_API_KEY, {
    from,
    to: recipients,
    subject,
    html: htmlBody,
    replyTo: env.MAIL_REPLY_TO || env.RESEND_TO,
    idempotencyKey,
  })
}

/* ─────────────────────────────────────────────
   편의 래퍼: 내부(관리자) 알림용 — 수신자는 관리자 페이지에서 관리
───────────────────────────────────────────── */
async function sendMail(
  env: Bindings,
  subject: string,
  htmlBody: string
): Promise<void> {
  return sendMailTo(env, await resolveRecipients(env.ADMIN_KV), subject, htmlBody)
}

/* ─────────────────────────────────────────────
   Google Drive URL → 직접 다운로드 URL 변환
   일반 업로드 PDF: /uc?export=download&id=FILE_ID
   (Google Docs /export?format=pdf 는 Docs 전용 — 일반 PDF에 사용 불가)
───────────────────────────────────────────── */
function toDriveDownloadUrl(driveUrl: string): string {
  const match = driveUrl.match(/\/file\/d\/([^/?]+)/)
  if (match) {
    return `https://drive.google.com/uc?export=download&id=${match[1]}`
  }
  try {
    const url = new URL(driveUrl)
    const id = url.searchParams.get('id')
    if (id && /drive\.google\.com$/.test(url.hostname)) {
      return 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(id)
    }
  } catch {}
  return driveUrl
}

/* ─────────────────────────────────────────────
   내부 알림용 HTML 이메일 템플릿
───────────────────────────────────────────── */
function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]!))
}

// 직원 알림 메일에는 기본정보(회사·브랜드, 유입경로, 관심 서비스, 예상 예산, 접수 시각)만 싣는다(사용자 결정 2026-11-25).
// 2026-12-01 사용자 결정으로 문의 내용 앞부분(첫 글줄 60자)과 메일 주소 뒤쪽 회사 이름(추정)을 더한다.
// 이름·직함·연락처·메일 주소·URL·문의 전문·견적 항목은 넣지 않는다 — 인증된 인트라넷에서 확인하고 담당자를 배정한다.
type InquiryBasics = { companyBrand: string; services: string; budget: string; received: string; subjectName: string; excerpt: string }

// 회사명이 없을 때 메일 주소 뒤쪽으로 회사 이름을 짐작한다(ptkorea.co.kr → ptkorea). 개인 메일이면 '개인메일'.
// 메일 주소 전체·이름·문의 내용은 계속 넣지 않는다(사용자 결정 2026-12-01). 인트라넷 알림(inquiryNotifText)과 같은 규칙.
const PERSONAL_MAIL = ['gmail.com', 'googlemail.com', 'naver.com', 'daum.net', 'hanmail.net', 'nate.com', 'kakao.com', 'hotmail.com', 'outlook.com', 'outlook.kr', 'live.com', 'msn.com', 'icloud.com', 'me.com', 'yahoo.com', 'yahoo.co.kr', 'korea.com', 'empas.com', 'paran.com', 'hanmir.com', 'dreamwiz.com', 'chol.com', 'freechal.com', 'lycos.co.kr', 'hitel.net', 'proton.me', 'protonmail.com']
// 회사명 칸에 회사가 아닌 말만 적은 경우 — 없는 것으로 본다
const FILLER_COMPANY = ['문의', '문의드립니다', '미기재', '없음', '무', '개인', '-', '.', 'x', 'na', 'n/a', 'none']
export function mailCompanyHint(email: unknown): string {
  const m = String(email ?? '').trim().toLowerCase().match(/@([a-z0-9.-]+\.[a-z]{2,})$/)
  if (!m) return ''
  const domain = m[1].replace(/^www\./, '')
  if (PERSONAL_MAIL.includes(domain)) return '개인메일'
  const parts = domain.split('.')
  const kr2 = parts.length >= 3 && parts[parts.length - 1] === 'kr' && ['co', 'or', 'ne', 'ac', 'go', 're', 'pe', 'ms', 'hs', 'es', 'sc', 'kg'].includes(parts[parts.length - 2])
  return parts[parts.length - (kr2 ? 3 : 2)] || ''
}

function readableValue(value: unknown, max = 200, codeLabel = false): string {
  const raw = String(value ?? '')
  // 선택지 값(예: 100만_원_미만)만 사람이 읽는 말로 바꾼다. 회사·브랜드명은 적은 그대로 둔다.
  return (codeLabel ? raw.replace(/_/g, ' ') : raw).replace(/\s+/g, ' ').trim().slice(0, max)
}

function inquiryBasics(data: Record<string, unknown>, receivedAt = Date.now()): InquiryBasics {
  const names = [readableValue(data.company, 100), readableValue(data.brand, 100)].filter(v => v && !FILLER_COMPANY.includes(v.toLowerCase()))
  const named = [...new Set(names)].join(' · ')
  const hint = named ? '' : mailCompanyHint(data.email)
  const services = readableValue(data.services, 200, true)
  // 문의 내용 앞부분(첫 글줄 60자) — 메일에서도 무슨 문의인지 보이게(사용자 결정 2026-12-01). 전문·연락처는 인트라넷에서.
  // 견적 조합 문의만: 서버가 앞에 붙인 조합 내역을 떼고 처음 나오는 「[문의 내용]」 아래(손님 글)부터 본다.
  // 일반 문의에 손님이 [문의 내용] 을 적어도 건너뛰지 않는다(첫 줄 원칙 유지).
  const msgText = String(data.message ?? '')
  const mark = '\n\n[문의 내용]\n'
  const isEstimate = data.formType === 'estimate' && msgText.startsWith('[견적 조합')
  const own = isEstimate ? (msgText.includes(mark) ? msgText.slice(msgText.indexOf(mark) + mark.length) : '') : msgText
  const firstLine = own.split(/\r?\n/).map(x => x.replace(/\s+/g, ' ').trim()).find(Boolean) || ''
  const excerpt = firstLine.length > 60 ? firstLine.slice(0, 60).trimEnd() + '…' : firstLine
  const short = firstLine.length > 20 ? `“${firstLine.slice(0, 20).trimEnd()}…”` : firstLine ? `“${firstLine}”` : ''
  const budget = data.budget === 'custom' ? readableValue(data.budgetCustom) : readableValue(data.budget || data.budgetCustom, 200, true)
  const k = new Date(receivedAt + 9 * 60 * 60 * 1000).toISOString()
  return {
    companyBrand: named || (hint === '개인메일' ? '미기재 (개인메일)' : hint ? `${hint} (메일 주소로 추정)` : '미기재'),
    // 회사명이 없으면 제목에 관심 서비스(없으면 문의 앞부분)도 붙여 메일함에서 구분되게 한다
    subjectName: named || [hint || '미기재', services.slice(0, 30) || short].filter(Boolean).join(' · '),
    excerpt: excerpt || '미기재',
    services: services || '미기재',
    budget: budget || '미기재',
    received: `${k.slice(0, 4)}.${k.slice(5, 7)}.${k.slice(8, 10)} ${k.slice(11, 16)} (한국시간)`,
  }
}

function inquiryNotificationSubject(b: InquiryBasics): string {
  return `[공식 문의] ${b.subjectName} · 홈페이지`.replace(/[\r\n]+/g, ' ').slice(0, 200)
}

function inquiryNotificationTemplate(b: InquiryBasics): string {
  const rows = [['회사·브랜드', b.companyBrand], ['유입경로', '홈페이지'], ['관심 서비스', b.services], ['예상 예산', b.budget], ['문의 앞부분', b.excerpt], ['접수 시각', b.received]]
    .map(([label, value]) => `<tr><td style="width:90px;padding:10px 12px 10px 0;border-bottom:1px solid #e8e8ed;vertical-align:top;color:#666;font-size:13px;line-height:1.6;">${escapeHtml(label)}</td><td style="padding:10px 0;border-bottom:1px solid #e8e8ed;color:#222;font-size:14px;line-height:1.6;overflow-wrap:anywhere;word-break:break-word;">${escapeHtml(value)}</td></tr>`)
    .join('')
  return `<!DOCTYPE html>
<html lang="ko">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f1f3f5;font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff;border-radius:12px;">
        <tr><td style="padding:32px;">
          <h1 style="margin:0 0 20px;font-size:22px;color:#212529;">새 문의가 접수되었습니다</h1>
          <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px;border-top:1px solid #e8e8ed;table-layout:fixed;">${rows}</table>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.7;color:#555;">문의 전문과 연락처는 인트라넷에서 확인해 주세요.<br>광고 문의는 담당자를 배정하고, 협업 제안은 별도로 처리해 주세요.</p>
          <a href="https://inadd-system.pages.dev/?tab=homepage_inquiries" style="display:inline-block;padding:14px 24px;background:#21306f;color:#fff;font-size:15px;font-weight:700;text-decoration:none;border-radius:6px;">인트라넷 공식 문의 바로가기</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

export function internalTemplate(title: string, rows: { label: string; value: string }[]): string {
  const rowsHtml = rows
    .filter(r => r.value && r.value.trim())
    .map(r => `
      <tr>
        <td style="padding:10px 16px;background:#f8f9fa;font-size:13px;color:#555;white-space:nowrap;width:120px;border-bottom:1px solid #e9ecef;">${escapeHtml(r.label)}</td>
        <td style="padding:10px 16px;font-size:14px;color:#212529;border-bottom:1px solid #e9ecef;">${escapeHtml(r.value).replace(/\n/g, '<br>')}</td>
      </tr>`).join('')

  return `<!DOCTYPE html>
<html lang="ko">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f1f3f5;font-family:'Apple SD Gothic Neo',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f3f5;padding:40px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.08);">
        <tr>
          <td style="background:linear-gradient(135deg,#1a6bff,#0d47d6);padding:28px 32px;">
            <p style="margin:0 0 4px;font-size:12px;color:rgba(255,255,255,0.7);letter-spacing:0.1em;text-transform:uppercase;">IN AD COMPANY</p>
            <h1 style="margin:0;font-size:20px;font-weight:700;color:#fff;">${escapeHtml(title)}</h1>
          </td>
        </tr>
        <tr>
          <td style="padding:24px 32px 8px;">
            <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e9ecef;border-radius:8px;overflow:hidden;">
              ${rowsHtml}
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 32px 28px;">
            <p style="margin:0;font-size:12px;color:#adb5bd;text-align:center;">
              본 메일은 <strong>inadcompany.co.kr</strong> 상담 폼에서 자동 발송되었습니다.<br>
              ${new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

/* ─────────────────────────────────────────────
   광고주용 소개서 회신 이메일 템플릿
   headline : "회사소개서를\n보내드립니다." (줄바꿈 \n → <br>)
   bodyText : 헤더 서브 문구 (줄바꿈 \n → <br>)
   tags     : 서비스 태그 배열
   inquiry  : 문의를 남긴 손님에게 보낼 때만 — 인사말이 bodyText 를 대신하고 '접수하신 내용' 표가 붙는다
              (intro·table 은 부르는 쪽에서 escape 한 HTML). 없으면 소개서만 보내는 메일 그대로다.
───────────────────────────────────────────── */
/* 소개서는 자체 호스팅 페이지 사용 — 드라이브 권한/HTML 소스 노출 문제 회피 */
const PROFILE_URL = 'https://www.inadcompany.co.kr/company-profile'

function brochureReplyTemplate(
  pdfUrl: string,
  downloadUrl: string,
  headline: string,
  bodyText: string,
  tags: string[],
  footerAddress: string,
  contactEmail: string,
  inquiry?: { intro: string; table: string }
): string {
  const safePdfUrl = /^https?:\/\//i.test(pdfUrl) ? escapeHtml(pdfUrl) : '#'
  const safeDownloadUrl = /^https?:\/\//i.test(downloadUrl) ? escapeHtml(downloadUrl) : '#'
  const safeFooterAddress = escapeHtml(footerAddress)
  const safeContactEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail) ? escapeHtml(contactEmail) : ''
  tags = tags.map(escapeHtml)
  const buttonSide = inquiry ? 18 : 26
  const links = [
    `<a href="tel:010-9186-9944" style="font-size:12px;color:#285CCC;text-decoration:none;">📞 010-9186-9944</a>`,
    `<a href="mailto:${safeContactEmail}" style="font-size:12px;color:#285CCC;text-decoration:none;">✉ ${safeContactEmail}</a>`,
    `<a href="https://www.inadcompany.co.kr" style="font-size:12px;color:#285CCC;text-decoration:none;">🌐 inadcompany.co.kr</a>`,
  ]
  // 접수 메일은 좁은 화면에서 줄이 넘어가게, 소개서 메일은 원래 표 그대로
  const contacts = inquiry
    ? `<p style="margin:0;font-size:12px;line-height:1.9;">${links.map(a => `<span style="display:inline-block;margin-right:14px;white-space:nowrap;">${a}</span>`).join(' ')}</p>`
    : `<table cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding-right:16px;">
                    ${links[0]}
                  </td>
                  <td style="padding-right:16px;">
                    ${links[1]}
                  </td>
                  <td>
                    ${links[2]}
                  </td>
                </tr>
              </table>`
  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0">
  <title>인애드컴퍼니 회사소개서</title>
</head>
<body style="margin:0;padding:0;background:#F1F1F1;font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif;${inquiry ? 'word-break:keep-all;' : ''}">

  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F1F1F1;padding:40px 16px;">
  <tr><td align="center">
  <table width="600" cellpadding="0" cellspacing="0"
         style="max-width:600px;width:100%;border-radius:16px;overflow:hidden;box-shadow:0 4px 20px rgba(26,31,46,0.08);">

    <!-- 상단 블루 액센트 -->
    <tr><td style="height:4px;background:linear-gradient(90deg,#285CCC 0%,rgba(40,92,204,0.35) 100%);font-size:0;line-height:0;">&nbsp;</td></tr>

    <!-- ── 헤더 ── -->
    <tr>
      <td style="background:#FFFFFF;padding:44px 40px 24px;text-align:center;border-bottom:0;">
        <p style="margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:0.25em;color:#285CCC;text-transform:uppercase;">IN AD COMPANY</p>
        <h1 style="margin:0;font-size:31px;font-weight:800;color:#1A1F2E;letter-spacing:-0.03em;line-height:1.32;">
          ${escapeHtml(headline).replace(/\n/g, '<br>')}
        </h1>
        <p style="margin:16px 0 0;font-size:14px;color:#6E6E6E;line-height:1.7;">
          ${inquiry ? inquiry.intro : escapeHtml(bodyText).replace(/\n/g, '<br>')}
        </p>
      </td>
    </tr>

${inquiry ? inquiry.table : ''}    <!-- ── 로고 마크 (헤더와 액션 사이 여백을 채우는 시각 앵커) ── -->
    <tr>
      <td style="background:#FFFFFF;padding:26px 40px 24px;text-align:center;">
        <img src="https://www.inadcompany.co.kr/static/logo.png" alt="인애드컴퍼니"
             width="64" height="64"
             style="display:inline-block;width:64px;height:64px;border:0;outline:none;text-decoration:none;">
      </td>
    </tr>

    <!-- ── 액션 버튼 2종 (소개서 다운로드 / 포트폴리오) ── -->
    <tr>
      <td style="background:#FFFFFF;padding:0 40px 36px;text-align:center;">
        <p style="margin:0 0 22px;font-size:13px;color:#6E6E6E;line-height:1.7;">${inquiry ? '회신을 기다리시는 동안 소개서와 캠페인 사례를 살펴보세요.' : '담당자가 확인 후 회신드릴 예정입니다.<br>그동안 소개서와 캠페인 사례를 살펴보세요.'}</p>

        <table cellpadding="0" cellspacing="0" align="center">
          <tr>
            <td style="padding-right:10px;">
              <a href="${PROFILE_URL}/download"
                 style="display:inline-block;padding:14px ${buttonSide}px;background:linear-gradient(180deg,#33343A 0%,#1D1E22 100%);color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;border-radius:10px;white-space:nowrap;">
                소개서 다운로드
              </a>
            </td>
            <td style="padding-left:10px;">
              <a href="https://www.inadcompany.co.kr/works"
                 style="display:inline-block;padding:13px ${buttonSide}px;background:#FFFFFF;border:1px solid rgba(26,31,46,0.18);color:#33343A;font-size:14px;font-weight:600;text-decoration:none;border-radius:10px;white-space:nowrap;">
                포트폴리오 보기
              </a>
            </td>
          </tr>
        </table>

        <p style="margin:20px 0 0;font-size:12px;color:#9A9AA0;">
          받기 전에 살펴보고 싶으시면
          <a href="${PROFILE_URL}" style="color:#285CCC;text-decoration:underline;">여기서 미리보기</a>를 클릭해 주세요.
        </p>
      </td>
    </tr>


    <!-- ── 연락처 / 푸터 ── -->
    <tr>
      <td style="background:#EDEDED;padding:28px 40px;border-top:1px solid rgba(26,31,46,0.08);">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="vertical-align:top;padding-right:20px;">
              <p style="margin:0 0 4px;font-size:11px;font-weight:700;letter-spacing:0.15em;color:#A5A5AB;text-transform:uppercase;">IN AD COMPANY</p>
              <p style="margin:0 0 12px;font-size:12px;color:#8A8A90;line-height:1.7;">
                대표 : 김수만<br>
                ${safeFooterAddress}
              </p>
              ${contacts}
            </td>
          </tr>
        </table>
        <hr style="border:none;border-top:1px solid rgba(26,31,46,0.09);margin:20px 0 16px;">
        <p style="margin:0;font-size:11px;color:#A5A5AB;line-height:1.7;text-align:center;">
          본 메일은 inadcompany.co.kr 문의 폼을 통해 자동 발송되었습니다.<br>${inquiry ? '\n          본인이 문의하지 않으셨다면 이 메일은 무시하셔도 됩니다.<br>' : ''}
          수신을 원하지 않으시면 <a href="mailto:${safeContactEmail}?subject=수신거부" style="color:#9A9AA0;text-decoration:underline;">수신 거부</a>를 요청해 주세요.
        </p>
      </td>
    </tr>

  </table>
  </td></tr>
  </table>

</body>
</html>`
}

/* ─────────────────────────────────────────────
   API 라우트 — 일반 상담 (에이전시 / 브랜드)
───────────────────────────────────────────── */
mail.post('/contact', async (c) => {
  try {
    // withBrochure 는 화면과 이 길 사이의 신호일 뿐이다 — 백업·인트라넷·직원 메일에는 넘기지 않는다
    const { withBrochure, ...data } = await c.req.json() as Record<string, any>
    const leadKey = await backupLead(c.env, 'contact', data)
    // 인트라넷에도 쌓는다(회신 담당자 배치·리드 관리). 응답·메일을 기다리게 하지 않고, 실패해도 접수는 그대로 진행한다.
    const toIntranet = forwardInquiryToIntranet(c.env, leadKey, data)
    try { c.executionCtx.waitUntil(toIntranet) } catch { await toIntranet }
    // 표시가 없으면 손님 메일을 보내지 않는다 — 예전 화면 스크립트를 기억한 방문자는 /brochure 를 따로 부르므로 두 통이 된다
    if (withBrochure === true) {
      const toCustomer = sendContactReceipt(c.env, leadKey, data)
      try { c.executionCtx.waitUntil(toCustomer) } catch { await toCustomer }
    }
    const basics = inquiryBasics(data)
    await sendMail(
      c.env,
      inquiryNotificationSubject(basics),
      inquiryNotificationTemplate(basics)
    )
    return c.json({ ok: true })
  } catch (e: any) {
    console.error('[mail/contact]', e.message)
    return c.json({ ok: false, error: e.message }, 500)
  }
})

/* ─────────────────────────────────────────────
   API 라우트 — 회사소개서 요청
   광고주 이메일로 소개서를 발송한다. 내부 관리자 알림은 보내지 않는다.
───────────────────────────────────────────── */
mail.post('/brochure', async (c) => {
  try {
    const data = await c.req.json() as Record<string, string>
    await backupLead(c.env, 'brochure', data)
    const toEmail = (data.email || '').trim()

    if (!toEmail) {
      return c.json({ ok: false, error: '이메일 주소가 없습니다.' }, 400)
    }

    // KV에서 PDF URL + 메일 템플릿 내용 읽기
    const [rawPdfUrl, rawSubject, rawHeadline, rawBodyText, rawTags, rawAddress, rawAddressDetail] = await Promise.all([
      kvGet(c.env.ADMIN_KV, 'home_brochure_url'),
      kvGet(c.env.ADMIN_KV, 'brochure_mail_subject'),
      kvGet(c.env.ADMIN_KV, 'brochure_mail_headline'),
      kvGet(c.env.ADMIN_KV, 'brochure_mail_body'),
      kvGet(c.env.ADMIN_KV, 'brochure_mail_tags'),
      kvGet(c.env.ADMIN_KV, 'about_address'),
      kvGet(c.env.ADMIN_KV, 'about_address_detail'),
    ])
    const pdfUrl = rawPdfUrl!
    const mailSubject = rawSubject!
    const headline = rawHeadline!
    const bodyText = rawBodyText!
    let tags: string[] = ['인플루언서', '바이럴 마케팅', '리뷰', 'PPL']
    if (rawTags) {
      try {
        const parsed = JSON.parse(rawTags)
        if (Array.isArray(parsed) && parsed.every(v => typeof v === 'string')) tags = parsed
      } catch {}
    }
    const downloadUrl = toDriveDownloadUrl(pdfUrl)

    await sendMailTo(
      c.env,
      toEmail,
      mailSubject,
      brochureReplyTemplate(pdfUrl, downloadUrl, headline, bodyText, tags, [rawAddress, rawAddressDetail].filter(Boolean).join(', '), c.env.MAIL_REPLY_TO || c.env.RESEND_TO || '')
    )
    return c.json({ ok: true })
  } catch (e: any) {
    console.error('[mail/brochure]', e.message)
    return c.json({ ok: false, error: e.message }, 500)
  }
})

/* ─────────────────────────────────────────────
   손님용 견적 조합 내역 메일 (합쇼체 — 고객 메일 규칙)
───────────────────────────────────────────── */
export function estimateReplyTemplate(est: Estimate, company: string, footerAddress: string, contactEmail: string, source: 'home' | 'subscription' = 'subscription'): string {
  const againUrl = source === 'home' ? 'https://www.inadcompany.co.kr/#homeEstimate' : 'https://www.inadcompany.co.kr/marketing/subscription#estimate'
  const safeContactEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail) ? escapeHtml(contactEmail) : ''
  const won = (n: number) => n.toLocaleString('ko-KR') + '만 원'
  const rows = ESTIMATE_ITEMS
    .filter(it => it.fixed || est.picked.includes(it))
    .map(it => `
      <tr>
        <td style="padding:12px 0;border-bottom:1px solid #E6E8EE;font-size:15px;color:#111318;font-weight:700;">${escapeHtml(it.name)}</td>
        <td style="padding:12px 0;border-bottom:1px solid #E6E8EE;font-size:14px;color:#21306F;text-align:right;white-space:nowrap;">${it.free ? '' : escapeHtml(it.amount)}</td>
        <td style="padding:12px 0 12px 16px;border-bottom:1px solid #E6E8EE;font-size:14px;color:#5B5F6B;text-align:right;white-space:nowrap;">${it.fixed ? (it.free ? '무료' : '포함') : won(it.price)}</td>
      </tr>`).join('')
  return `<!DOCTYPE html>
<html lang="ko">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>마케팅 팀구독 견적 조합 내역</title></head>
<body style="margin:0;padding:0;background:#F1F1F1;font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F1F1F1;padding:40px 16px;">
  <tr><td align="center">
  <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#FFFFFF;border-radius:4px;overflow:hidden;">
    <tr><td style="height:4px;background:#21306F;font-size:0;line-height:0;">&nbsp;</td></tr>
    <tr><td style="padding:40px 40px 8px;font-size:15px;line-height:1.8;color:#111318;">
      ${company ? escapeHtml(company) + ' 담당자님, 안녕하세요.<br>' : '안녕하세요.<br>'}
      인애드컴퍼니입니다.<br>
      홈페이지에서 고르신 마케팅 팀구독 조합을 정리해 보내 드립니다.<br>
      담당자가 확인한 뒤 연락드리겠습니다.
    </td></tr>
    <tr><td style="padding:24px 40px 0;">
      <p style="margin:0 0 8px;font-size:18px;font-weight:800;color:#111318;">고르신 조합</p>
      <table width="100%" cellpadding="0" cellspacing="0" style="border-top:2px solid #21306F;">${rows}</table>
    </td></tr>
    <tr><td style="padding:20px 40px 0;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#F8F7F4;border-radius:4px;">
        <tr><td style="padding:18px 20px 4px;font-size:14px;color:#5B5F6B;">단품가로 따로 맡기면</td><td style="padding:18px 20px 4px;font-size:14px;color:#5B5F6B;text-align:right;text-decoration:line-through;">${won(est.listTotal)}</td></tr>
        <tr><td style="padding:4px 20px 18px;font-size:16px;font-weight:800;color:#21306F;">예상 월 금액</td><td style="padding:4px 20px 18px;font-size:22px;font-weight:900;color:#21306F;text-align:right;white-space:nowrap;">${won(est.total)} <span style="font-size:13px;font-weight:600;color:#5B5F6B;">부가세 별도</span></td></tr>
      </table>
      ${est.capped ? `<p style="margin:12px 0 0;font-size:14px;line-height:1.7;color:#111318;">단품가 합계가 ${won(PACKAGE_PRICE)} 이상이라 팀구독 ${won(PACKAGE_PRICE)}으로 계산했습니다.<br>같은 금액으로 ${ITEM_COUNT}가지 항목을 모두 받으실 수 있습니다.</p>` : ''}
      <p style="margin:12px 0 0;font-size:13px;line-height:1.7;color:#5B5F6B;">홈페이지에서 계산한 예상 금액입니다. 최종 금액은 상담에서 브랜드 상황에 맞춰 확정됩니다.<br>광고비, 체험단 제품·배송비, 촬영 모델·장소 비용은 별도입니다.</p>
    </td></tr>
    <tr><td style="padding:28px 40px 36px;">
      <a href="${PROFILE_URL}/download" style="display:inline-block;padding:14px 24px;background:#21306F;color:#FFFFFF;font-size:14px;font-weight:700;text-decoration:none;border-radius:4px;">회사소개서 받기</a>
      <a href="${againUrl}" style="display:inline-block;margin-left:8px;padding:13px 24px;border:1px solid #CDD1DA;color:#21306F;font-size:14px;font-weight:700;text-decoration:none;border-radius:4px;">조합 다시 해 보기</a>
      <p style="margin:28px 0 0;font-size:15px;color:#111318;">인애드컴퍼니 드림</p>
    </td></tr>
    <tr><td style="background:#EDEDED;padding:20px 40px;font-size:12px;line-height:1.7;color:#8A8A90;">
      인애드컴퍼니 · 대표 김수만${footerAddress ? '<br>' + escapeHtml(footerAddress) : ''}<br>
      문의 ${safeContactEmail ? `<a href="mailto:${safeContactEmail}" style="color:#21306F;">${safeContactEmail}</a> · ` : ''}010-9186-9944<br>
      본 메일은 inadcompany.co.kr 견적 조합에서 상담을 신청하셔서 자동 발송되었습니다.
    </td></tr>
  </table>
  </td></tr>
  </table>
</body>
</html>`
}

async function readFooterAddress(kv: KVNamespace): Promise<string> {
  const parts = await Promise.all([kvGet(kv, 'about_address'), kvGet(kv, 'about_address_detail')])
  return parts.filter(Boolean).join(', ')
}

/* ─────────────────────────────────────────────
   손님용 문의 접수 + 회사소개서 메일 1통 (/contact) — 모양·문구는 대표 승인본 그대로
   누구나 남의 주소를 적어 보낼 수 있으므로, 적어 낸 글은 링크를 지우고 길이를 잘라 싣는다.
───────────────────────────────────────────── */
const LINK_OMITTED = '(링크 생략)'
const DOT = '[.。．｡]'
// 도메인 한 마디. 한글 마디와 그 밖의 글자 마디를 나눠, 주소 앞에 붙여 쓴 한글("사이트는abc.com")은 남긴다.
// 앞 갈래는 한글이 꼭 있어야 한다 — 숫자·하이픈만인 마디가 두 갈래에 다 맞으면 '1.1.1.…' 같은 글에서 서버가 멈춘다.
const HOST_LABEL = '(?:[0-9-]*\\p{Script=Hangul}[\\p{Script=Hangul}0-9-]*|(?:(?!\\p{Script=Hangul})[\\p{L}\\p{M}\\p{N}_\\u200C\\u200D-])+)'
const LINK_PATTERN = new RegExp([
  '[a-z][a-z0-9+.-]*:\\/\\/\\S*',
  '(?<![a-z])(?:mailto|tel|sms):\\S+', // 'Hotel:서울' 같은 평범한 말은 남긴다
  `www${DOT}\\S+`,
  // 주소만 적은 도메인(메일 주소 포함)
  `(?:[a-z0-9._%+-]+@)?(?:${HOST_LABEL}${DOT})+(?:xn--[a-z0-9-]+|[a-z]{2,24}|(?:한국|닷컴|닷넷)(?!\\p{L}))(?![a-z0-9_-])(?::\\d+)?(?:[/?#]\\S*)?`,
  '(?<![\\d.])(?:\\d{1,3}\\.){3}\\d{1,3}(?!\\.?\\d)(?::\\d+)?(?:[/?#]\\S*)?',
].join('|'), 'giu')

// 링크를 찾기 전에 읽는 최대 글자 수 — 아주 긴 입력에 서버 시간을 쓰지 않게
const RECEIPT_SCAN = 2000
const firstChars = (text: string, max: number) => Array.from(text).slice(0, max).join('')

function receiptText(value: unknown): { text: string; cut: boolean } {
  const raw = String(value ?? '')
  const head = firstChars(raw.slice(0, RECEIPT_SCAN * 2), RECEIPT_SCAN)
  const text = head
    .replace(/\r\n?|[\u2028\u2029]/g, '\n')
    .replace(/\t/g, ' ')
    // 제어 문자와 보이지 않는 문자를 먼저 빼야 그 사이에 숨긴 주소도 잡힌다
    .replace(/(?!\n)\p{Cc}|[\u00AD\u200B\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/gu, '')
    .replace(LINK_PATTERN, LINK_OMITTED)
    .trim()
  return { text, cut: head.length < raw.length }
}

const receiptLine = (value: unknown, max: number) => firstChars(receiptText(value).text.replace(/\s+/g, ' '), max).trim()

function receiptCompany(data: Record<string, unknown>): string {
  return [data.company, data.brand].map(v => receiptLine(v, 100)).find(v => v && !FILLER_COMPANY.includes(v.toLowerCase())) || ''
}

export function contactReceiptSubject(data: Record<string, unknown>): string {
  const company = firstChars(receiptCompany(data), 60).trim()
  return `[인애드컴퍼니] ${company ? company + ' ' : ''}문의 접수 확인의 건`
}

// 회사소개서 메일과 같은 틀에 인사말과 '접수하신 내용' 표를 얹는다
export function contactReceiptTemplate(data: Record<string, unknown>, headline: string, footerAddress: string, contactEmail: string, receivedAt: number): string {
  const name = receiptLine(data.name, 50)
  const position = receiptLine(data.position, 50)
  const greeting = name ? [name, position].filter(Boolean).join(' ') + '님' : '담당자님'
  const services = firstChars(readableValue(receiptText(data.services).text, RECEIPT_SCAN * 2, true), 200)
  const { text, cut } = receiptText(data.message)
  const shown = firstChars(text, 300)
  const message = shown && (cut || shown.length < text.length) ? shown.trimEnd() + '…' : shown
  const k = new Date(receivedAt + 9 * 60 * 60 * 1000)
  const received = `${k.getUTCFullYear()}년 ${k.getUTCMonth() + 1}월 ${k.getUTCDate()}일 ${k.toISOString().slice(11, 16)}`
  const rows = [['접수일', received], ['회사', receiptCompany(data)], ['관심 서비스', services], ['문의 내용', message]]
    .filter(([, value]) => value)
  const cells = rows.map(([label, value], i) => {
    const bottom = i === rows.length - 1 ? 18 : 6
    return `<tr><td style="width:84px;padding:6px 0 ${bottom}px 20px;font-size:13px;line-height:1.7;color:#6E6E6E;vertical-align:top;">${label}</td><td style="padding:6px 20px ${bottom}px 8px;font-size:13px;line-height:1.7;color:#1A1F2E;overflow-wrap:anywhere;word-break:break-word;">${escapeHtml(value).replace(/\n/g, '<br>')}</td></tr>`
  }).join('')
  const table = `
    <!-- 접수하신 내용 -->
    <tr>
      <td style="background:#FFFFFF;padding:4px 40px 8px;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background:#F6F7F9;border-radius:10px;">
          <tr><td colspan="2" style="padding:18px 20px 6px;font-size:14px;font-weight:700;color:#1A1F2E;">접수하신 내용</td></tr>
          ${cells}
        </table>
      </td>
    </tr>

`
  const intro = `안녕하세요, ${escapeHtml(greeting)}. 문의해 주셔서 감사합니다.<br>1영업일 이내 담당자가 이 메일 주소로 회신드리겠습니다.`
  // 소개서 주소·본문·태그는 틀이 화면에 쓰지 않거나 인사말이 대신하므로 비워 둔다
  return brochureReplyTemplate('', '', headline, '', [], footerAddress, contactEmail, { intro, table })
}

// 받는 사람은 정확히 한 명 — 쉼표·세미콜론·공백·꺾쇠가 섞이면 보내지 않는다
const SINGLE_EMAIL = /^[^\s,;<>@\p{Cc}]+@[^\s,;<>@\p{Cc}]+\.[^\s,;<>@\p{Cc}]+$/u

// 접수 백업 키에서 만든 UUID 모양의 중복 발송 방지 키
async function idempotencyKeyFrom(seed: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(seed))
  const h = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`
}

// 실패해도 접수에는 영향이 없다. 로그에는 주소·내용을 남기지 않는다(공급자 오류 문구에 주소가 섞일 수 있어 상태 번호만).
async function sendContactReceipt(env: Bindings, leadKey: string, data: Record<string, unknown>): Promise<void> {
  try {
    const receivedAt = Date.now()
    const email = typeof data.email === 'string' ? data.email.trim() : ''
    if (email.length > 254 || !SINGLE_EMAIL.test(email)) return
    // 큰 제목은 관리자 '소개서 메일'의 값을 그대로 쓴다
    const [headline, footerAddress] = await Promise.all([kvGet(env.ADMIN_KV, 'brochure_mail_headline'), readFooterAddress(env.ADMIN_KV)])
    await sendMailTo(
      env,
      email,
      contactReceiptSubject(data),
      contactReceiptTemplate(data, headline!, footerAddress, env.MAIL_REPLY_TO || env.RESEND_TO || '', receivedAt),
      await idempotencyKeyFrom(leadKey),
    )
  } catch (e: any) {
    console.error('[mail/contact] 접수 확인 메일 실패', String(e?.message).match(/^메일 발송 실패: (\d{3})/)?.[1] || '')
  }
}

/* ─────────────────────────────────────────────
   API 라우트 — 마케팅팀 구독 견적 조합 상담 신청
   금액은 손님 화면 값을 믿지 않고 고른 항목으로 다시 계산한다.
   일반 상담과 같은 길(백업 lead_contact_* · 인트라넷 · 회사 알림 메일)로 접수하고, 손님에게 조합 내역 메일을 보낸다.
───────────────────────────────────────────── */
mail.post('/estimate', async (c) => {
  let body: any
  try { body = await c.req.json() } catch { return c.json({ ok: false, error: '요청 형식이 올바르지 않습니다.' }, 400) }
  const str = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max)
  const company = str(body?.company, 100)
  const name = str(body?.name, 50)
  const phone = str(body?.phone, 30)
  const email = str(body?.email, 120)
  const message = str(body?.message, 2000)
  const est = computeEstimate(body?.items)
  // 어느 화면의 조합기에서 왔는지(구독 페이지·홈 하단) — 백업·인트라넷 문의 내용에 적는다
  const source = body?.source === 'home' ? 'home' : 'subscription'
  const sourceLabel = source === 'home' ? '홈 화면 하단' : '마케팅팀 구독 페이지'
  if (!est.picked.length) return c.json({ ok: false, error: '항목을 하나 이상 골라 주세요.' }, 400)
  if (!company || !name || !phone || !email) return c.json({ ok: false, error: '별표(*) 칸을 모두 채워 주세요.' }, 400)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return c.json({ ok: false, error: '이메일 주소를 확인해 주세요.' }, 400)
  if (body?.privacy !== true) return c.json({ ok: false, error: '개인정보 수집 및 이용에 동의해 주세요.' }, 400)

  try {
    const summary = estimateText(est)
    // 일반 상담 폼과 같은 칸 이름을 써서 인트라넷·백업이 그대로 읽게 한다. 조합 내역은 '문의 내용' 앞에 붙인다.
    const data: Record<string, string> = {
      formType: 'estimate',
      company, name, phone, email,
      services: '마케팅팀 구독(견적 조합)',
      budget: `월 ${est.total.toLocaleString('ko-KR')}만 원(부가세 별도, 견적 조합)`,
      message: `[견적 조합 · ${sourceLabel}]\n${summary}` + (message ? `\n\n[문의 내용]\n${message}` : ''),
      estimateItems: est.picked.map(it => it.id).join(','),
      estimateTotal: String(est.total),
      estimateSource: source,
    }
    const leadKey = await backupLead(c.env, 'contact', data)
    const toIntranet = forwardInquiryToIntranet(c.env, leadKey, data)
    try { c.executionCtx.waitUntil(toIntranet) } catch { await toIntranet }

    // 손님 메일은 실패해도 접수는 성공으로 둔다(회사 알림·백업이 우선)
    const toCustomer = (async () => {
      const footerAddress = await readFooterAddress(c.env.ADMIN_KV)
      await sendMailTo(
        c.env,
        email,
        `[인애드컴퍼니] ${company} 마케팅 팀구독 견적 조합 내역`,
        estimateReplyTemplate(est, company, footerAddress, c.env.MAIL_REPLY_TO || c.env.RESEND_TO || '', source)
      )
    })().catch((e: any) => console.error('[mail/estimate] 손님 메일 실패', e?.message || e))
    try { c.executionCtx.waitUntil(toCustomer) } catch { await toCustomer }

    const basics = inquiryBasics(data)
    await sendMail(
      c.env,
      inquiryNotificationSubject(basics),
      inquiryNotificationTemplate(basics)
    )
    return c.json({ ok: true, total: est.total })
  } catch (e: any) {
    console.error('[mail/estimate]', e.message)
    return c.json({ ok: false, error: e.message }, 500)
  }
})

export { mail as MailRouter }
