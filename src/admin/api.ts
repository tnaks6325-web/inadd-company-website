import { Hono } from 'hono'
import { kvGet, kvPut, signToken, verifyToken, DEFAULT_DATA, type Bindings } from './store'
import { planFor, noteFrom, snapshot, record, listHistory, getRecord, restore, softDelete, HIST_DAYS } from './history'
import { MAIL_RECIPIENTS_KEY, MAX_RECIPIENTS, DEFAULT_RECIPIENTS, checkRecipients, parseStoredRecipients, resolveRecipients } from '../routes/mail-recipients'
import { sendMailTo, internalTemplate } from '../routes/api-mail'
import { backfillInquiriesToIntranet } from '../routes/intranet-inquiry'

const admin = new Hono<{ Bindings: Bindings }>()

function jwtSecret(c: any): string | null {
  const configured = (c.env as any)?.ADMIN_JWT_SECRET
  if (configured) return configured
  const host = new URL(c.req.url).hostname
  return host === '127.0.0.1' || host === 'localhost' ? 'local-development-secret-not-for-production' : null
}

// ── 인증 미들웨어 ──
async function authMiddleware(c: any, next: any) {
  const token = c.req.header('Authorization')?.replace('Bearer ', '') ||
                getCookie(c.req.raw, 'admin_token')
  const secret = jwtSecret(c)
  if (!secret) return c.json({ error: 'ADMIN_JWT_SECRET is not configured' }, 503)
  if (!token || !(await verifyToken(token, secret))) {
    return c.json({ error: 'Unauthorized' }, 401)
  }
  await next()
}

function getCookie(req: Request, name: string): string | null {
  const cookie = req.headers.get('Cookie') || ''
  const match = cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))
  return match ? decodeURIComponent(match[1]) : null
}

// ── 변경 기록(되돌리기용) — 저장하는 요청이 성공하면 '바뀌기 전 값'을 남긴다(src/admin/history.ts) ──
// 인증 전에 지금 값을 읽어 두지만(읽기만), 기록은 요청이 성공(2xx)했을 때만 쓴다 → 로그인 안 된 요청은 기록되지 않음
admin.use('*', async (c, next) => {
  const method = c.req.method
  const kv = (c.env as any)?.ADMIN_KV as KVNamespace | undefined
  if (!kv || method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return next()
  const path = new URL(c.req.url).pathname.replace(/^\/api\/admin/, '')
  const body = method === 'DELETE' ? null : await c.req.json().catch(() => null)
  const plan = planFor(method, path, body)
  if (!plan) return next()
  const before = await snapshot(kv, plan.keys)
  await next()
  if (c.res.status < 200 || c.res.status >= 300) return
  const note = noteFrom(c.req.header('X-Admin-Note'))
  try { await record(kv, { area: plan.area, label: note || plan.label(before, body), by: 'admin', before }) } catch (e) { console.error('history record failed', e) }
})

// ═══════════════════════ AUTH ═══════════════════════

// POST /api/admin/login
admin.post('/login', async (c) => {
  const { id, pw } = await c.req.json()
  const kv = (c.env as any)?.ADMIN_KV
  // KV에 저장된 계정이 있으면 사용, 없으면 기본값 admin/admin
  const rawCred = await kvGet(kv, 'admin_credentials')
  const stored = rawCred ? JSON.parse(rawCred) : null
  const validId = stored?.id || 'admin'
  const validPw = stored?.pw || 'admin'
  if (id === validId && pw === validPw) {
    const secret = jwtSecret(c)
    if (!secret) return c.json({ error: 'ADMIN_JWT_SECRET is not configured' }, 503)
    const token = await signToken({ role: 'admin', id }, secret)
    return c.json({ ok: true, token })
  }
  return c.json({ error: '아이디 또는 비밀번호가 올바르지 않습니다.' }, 401)
})

// PUT /api/admin/change-credentials  (로그인 필요)
admin.put('/change-credentials', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const { currentPw, newId, newPw } = await c.req.json()
  if (!currentPw || !newId || !newPw) {
    return c.json({ error: '모든 항목을 입력해주세요.' }, 400)
  }
  if (newPw.length < 4) {
    return c.json({ error: '비밀번호는 4자 이상이어야 합니다.' }, 400)
  }
  // 현재 비밀번호 확인
  const rawCred = await kvGet(kv, 'admin_credentials')
  const stored = rawCred ? JSON.parse(rawCred) : null
  const validPw = stored?.pw || 'admin'
  if (currentPw !== validPw) {
    return c.json({ error: '현재 비밀번호가 올바르지 않습니다.' }, 401)
  }
  await kvPut(kv, 'admin_credentials', JSON.stringify({ id: newId, pw: newPw }))
  return c.json({ ok: true })
})

// GET /api/admin/verify
admin.get('/verify', async (c) => {
  const token = c.req.header('Authorization')?.replace('Bearer ', '') ||
                getCookie(c.req.raw, 'admin_token')
  const secret = jwtSecret(c)
  const ok = token && secret ? await verifyToken(token, secret) : false
  return c.json({ ok })
})

// ═══════════════════════ HOME ═══════════════════════

admin.get('/home', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const [videos, brochure, stats, interval] = await Promise.all([
    kvGet(kv, 'home_videos'),
    kvGet(kv, 'home_brochure_url'),
    kvGet(kv, 'home_stats'),
    kvGet(kv, 'home_slide_interval'),
  ])
  return c.json({ videos: JSON.parse(videos!), brochure, stats: JSON.parse(stats!), interval: Number(interval) || 7 })
})

admin.put('/home', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const body = await c.req.json()
  if (body.videos !== undefined)    await kvPut(kv, 'home_videos', JSON.stringify(body.videos))
  if (body.brochure !== undefined)  await kvPut(kv, 'home_brochure_url', body.brochure)
  if (body.stats !== undefined)     await kvPut(kv, 'home_stats', JSON.stringify(body.stats))
  if (body.interval !== undefined)  await kvPut(kv, 'home_slide_interval', String(Number(body.interval) || 7))
  return c.json({ ok: true })
})

// ═══════════════════════ ABOUT ═══════════════════════

admin.get('/about', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const [address, addressDetail, lat, lng, logos] = await Promise.all([
    kvGet(kv, 'about_address'),
    kvGet(kv, 'about_address_detail'),
    kvGet(kv, 'about_lat'),
    kvGet(kv, 'about_lng'),
    kvGet(kv, 'about_logos'),
  ])
  return c.json({ address, addressDetail: addressDetail || '', lat, lng, logos: JSON.parse(logos!) })
})

admin.put('/about', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const body = await c.req.json()
  if (body.address !== undefined)       await kvPut(kv, 'about_address', body.address)
  if (body.addressDetail !== undefined) await kvPut(kv, 'about_address_detail', body.addressDetail)
  if (body.lat !== undefined)           await kvPut(kv, 'about_lat', String(body.lat))
  if (body.lng !== undefined)           await kvPut(kv, 'about_lng', String(body.lng))
  if (body.logos !== undefined)         await kvPut(kv, 'about_logos', JSON.stringify(body.logos))
  return c.json({ ok: true })
})

// 로고 이미지 업로드 (base64 → KV 저장)
admin.post('/about/logo', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const { name, dataUrl } = await c.req.json()
  if (!name || !dataUrl) return c.json({ error: 'name, dataUrl required' }, 400)

  // 로고 목록에 추가
  const logosRaw = await kvGet(kv, 'about_logos')
  const logos: string[] = JSON.parse(logosRaw!)
  const key = `logo_${name}_${Date.now()}`
  await kvPut(kv, `logo_img_${key}`, dataUrl)
  logos.push(key)
  await kvPut(kv, 'about_logos', JSON.stringify(logos))
  return c.json({ ok: true, key })
})

admin.delete('/about/logo/:key', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const key = c.req.param('key')
  await softDelete(kv, `logo_img_${key}`) // 되돌리기용으로 90일 보관(history.ts)
  const logosRaw = await kvGet(kv, 'about_logos')
  const logos: string[] = JSON.parse(logosRaw!).filter((k: string) => k !== key)
  await kvPut(kv, 'about_logos', JSON.stringify(logos))
  return c.json({ ok: true })
})

// 로고 이미지 조회 (public)
admin.get('/logo/:key', async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const key = c.req.param('key')
  const dataUrl = await kvGet(kv, `logo_img_${key}`)
  if (!dataUrl) return c.json({ error: 'not found' }, 404)
  return c.json({ dataUrl })
})

// ═══════════════════════ WORKS ═══════════════════════

admin.get('/works', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const raw = await kvGet(kv, 'works_items')
  return c.json({ items: JSON.parse(raw!) })
})

admin.put('/works', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const { items } = await c.req.json()
  await kvPut(kv, 'works_items', JSON.stringify(items))
  return c.json({ ok: true })
})

// 업로드 그림은 키가 업로드 시각(…_<ms>)이라 내용이 바뀌지 않으므로 브라우저·CDN 에 1년 보관
const IMG_CACHE = 'public, max-age=31536000, immutable'

// 썸네일 이미지 업로드 (base64)
admin.post('/works/thumb', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const { dataUrl } = await c.req.json()
  if (!dataUrl) return c.json({ error: 'dataUrl required' }, 400)
  const key = `thumb_${Date.now()}`
  await kvPut(kv, `works_img_${key}`, dataUrl)
  return c.json({ ok: true, key, url: `/api/admin/works-img/${key}` })
})

admin.get('/works-img/:key', async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const key = c.req.param('key')
  const dataUrl = await kvGet(kv, `works_img_${key}`)
  if (!dataUrl) return c.json({ error: 'not found' }, 404)
  // dataUrl에서 실제 이미지 바이너리 반환
  const [meta, b64] = dataUrl.split(',')
  const mime = meta.match(/:(.*?);/)?.[1] || 'image/png'
  const binary = atob(b64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  // 공개 이미지 — 로컬 개발 등 다른 오리진에서 캔버스 처리(누끼) 가능하도록 CORS 허용
  // 키가 업로드 시각(thumb_<ms>)이라 한 번 올린 그림은 바뀌지 않는다 → 1년 캐시
  return new Response(bytes, { headers: { 'Content-Type': mime, 'Access-Control-Allow-Origin': '*', 'Cache-Control': IMG_CACHE } })
})

// ═══════════════════════ INSIGHT ═══════════════════════

admin.get('/insight', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const raw = await kvGet(kv, 'insight_posts')
  return c.json({ posts: JSON.parse(raw!) })
})

admin.post('/insight', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const body = await c.req.json()
  const raw = await kvGet(kv, 'insight_posts')
  const posts: any[] = JSON.parse(raw!)
  const newPost = {
    ...body,
    id: `ins_${Date.now()}`,
    createdAt: new Date().toISOString()
  }
  posts.unshift(newPost)
  await kvPut(kv, 'insight_posts', JSON.stringify(posts))
  return c.json({ ok: true, post: newPost })
})

admin.put('/insight/:id', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const id = c.req.param('id')
  const body = await c.req.json()
  const raw = await kvGet(kv, 'insight_posts')
  const posts: any[] = JSON.parse(raw!).map((p: any) =>
    p.id === id ? { ...p, ...body, id } : p
  )
  await kvPut(kv, 'insight_posts', JSON.stringify(posts))
  return c.json({ ok: true })
})

admin.delete('/insight/:id', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const id = c.req.param('id')
  const raw = await kvGet(kv, 'insight_posts')
  const posts: any[] = JSON.parse(raw!).filter((p: any) => p.id !== id)
  await kvPut(kv, 'insight_posts', JSON.stringify(posts))
  return c.json({ ok: true })
})

// 인사이트 썸네일 업로드
admin.post('/insight/thumb', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const { dataUrl } = await c.req.json()
  if (!dataUrl) return c.json({ error: 'dataUrl required' }, 400)
  const key = `ins_thumb_${Date.now()}`
  await kvPut(kv, `insight_img_${key}`, dataUrl)
  return c.json({ ok: true, key, url: `/api/admin/insight-img/${key}` })
})

admin.get('/insight-img/:key', async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const key = c.req.param('key')
  const dataUrl = await kvGet(kv, `insight_img_${key}`)
  if (!dataUrl) return c.json({ error: 'not found' }, 404)
  const [meta, b64] = dataUrl.split(',')
  const mime = meta.match(/:(.*?);/)?.[1] || 'image/png'
  const binary = atob(b64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Response(bytes, { headers: { 'Content-Type': mime, 'Cache-Control': IMG_CACHE } })
})

// ═══════════════════════ HERO KPI (서비스 히어로 수치) ═══════════════════════

export const HERO_KPI_DEFAULTS: Record<string, Array<{num:string, label:string}>> = {
  viral: [
    { num: '1억+',   label: '누적 콘텐츠 노출' },
    { num: '48시간', label: '최단 바이럴 달성' },
    { num: '320+',   label: '완료 프로젝트' },
  ],
  influencer: [
    { num: '69만 회',    label: '구독자 10만 채널 영상 1편 조회수' },
    { num: '145만 명',   label: '함께한 채널 최대 구독자' },
    { num: '5년차 이상', label: '모든 캠페인 담당자 경력' },
  ],
  seeding: [
    { num: '68%',    label: '후기 전환율' },
    { num: '+230%',  label: '리뷰 전환 효과' },
    { num: '3배',    label: '브랜드 신뢰도 향상' },
  ],
  seo: [
    { num: 'TOP3',     label: '검색 순위 달성' },
    { num: '+1,200%',  label: '최대 검색량 증가' },
    { num: '4개',      label: '채널 동시 커버' },
  ],
  review: [
    { num: '+230%',   label: '리뷰 전환율 향상' },
    { num: '별점 4.9', label: '평균 달성 실적' },
    { num: '2개',     label: '핵심 채널 커버' },
  ],
  ppl: [
    { num: '방송사 협찬',    label: '공식 협찬 광고' },
    { num: '에피소드 기획',  label: '장면 설계 PPL' },
    { num: '자연스러운 노출', label: '거부감 제로 브랜딩' },
  ],
  oliveyoung: [
    { num: '+340%', label: '채널 매출 증가' },
    { num: 'TOP 5', label: '카테고리 순위 달성' },
    { num: '4개',   label: '통합 서비스 운영' },
  ],
}

export const VALID_HERO_SVCS = ['viral','influencer','seeding','seo','review','ppl','oliveyoung']

// Auth: 전체 히어로 KPI 조회
admin.get('/hero-kpi', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const result: Record<string, any> = {}
  for (const svc of VALID_HERO_SVCS) {
    const raw = await kvGet(kv, `hero_kpi_${svc}`)
    result[svc] = raw ? JSON.parse(raw) : (HERO_KPI_DEFAULTS[svc] || [])
  }
  return c.json({ kpi: result })
})

// Auth: 특정 서비스 히어로 KPI 저장
admin.put('/hero-kpi/:service', authMiddleware, async (c) => {
  const service = c.req.param('service')
  if (!VALID_HERO_SVCS.includes(service)) return c.json({ error: 'Not found' }, 404)
  const kv   = (c.env as any)?.ADMIN_KV
  const body = await c.req.json() as any
  await kvPut(kv, `hero_kpi_${service}`, JSON.stringify(body.kpi))
  return c.json({ ok: true })
})

// Public: 특정 서비스 히어로 KPI 조회 (서비스 페이지에서 사용)
admin.get('/public/hero-kpi/:service', async (c) => {
  const service = c.req.param('service')
  if (!VALID_HERO_SVCS.includes(service)) return c.json({ error: 'Not found' }, 404)
  const kv  = (c.env as any)?.ADMIN_KV
  const raw = await kvGet(kv, `hero_kpi_${service}`)
  const kpi = raw ? JSON.parse(raw) : (HERO_KPI_DEFAULTS[service] || [])
  return c.json({ service, kpi })
})

// ═══════════════════════ 변경 기록 · 되돌리기 ═══════════════════════
// 목록: 최신순, 이름·시각·영역만(값은 안 보냄). 하나: 바뀌기 전 값 + 지금 값(화면에서 비교해 보여 줌)
admin.get('/history', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV as KVNamespace | undefined
  if (!kv) return c.json({ items: [], cursor: null, days: HIST_DAYS })
  const limit = Number(c.req.query('limit')) || 50
  return c.json({ ...(await listHistory(kv, limit, c.req.query('cursor') || undefined)), days: HIST_DAYS })
})

admin.get('/history/:id', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV as KVNamespace | undefined
  const rec = kv ? await getRecord(kv, c.req.param('id')) : null
  if (!rec) return c.json({ error: 'not found' }, 404)
  // 저장한 적 없는 칸(값 없음)은 사이트가 코드에 든 처음 값을 보여 준다 → 화면이 '(기본값)' 대신 그 값을 보이게 함께 보냄
  const fallback: Record<string, string | null> = {}
  for (const k of rec.keys) {
    let x: RegExpMatchArray | null, v: unknown = null
    if ((x = k.match(/^hero_kpi_([a-z]+)$/))) v = HERO_KPI_DEFAULTS[x[1]] || null
    else if ((x = k.match(/^svc_faq_([a-z]+)$/))) v = SVC_FAQ_DEFAULTS[x[1]] || null
    else v = (DEFAULT_DATA as any)[k] ?? null
    fallback[k] = v == null ? null : typeof v === 'string' ? v : JSON.stringify(v)
  }
  return c.json({ record: rec, current: await snapshot(kv!, rec.keys), fallback })
})

admin.post('/history/:id/restore', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV as KVNamespace | undefined
  const rec = kv ? await getRecord(kv, c.req.param('id')) : null
  if (!rec) return c.json({ error: '기록을 찾을 수 없습니다(90일이 지났거나 잘못된 번호).' }, 404)
  const id = await restore(kv!, rec, 'admin')
  return c.json({ ok: true, id })
})

// ═══════════════════════ BROCHURE MAIL TEMPLATE ═══════════════════════

admin.get('/brochure-mail', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const [subject, headline, body, tags] = await Promise.all([
    kvGet(kv, 'brochure_mail_subject'),
    kvGet(kv, 'brochure_mail_headline'),
    kvGet(kv, 'brochure_mail_body'),
    kvGet(kv, 'brochure_mail_tags'),
  ])
  let safeTags = ['인플루언서', '바이럴 마케팅', 'SEO · 리뷰', 'PPL']
  if (tags) {
    try {
      const parsed = JSON.parse(tags)
      if (Array.isArray(parsed) && parsed.every(v => typeof v === 'string')) safeTags = parsed
    } catch {}
  }
  return c.json({
    subject,
    headline: headline ?? '회사소개서를\n보내드립니다.',
    body: body ?? '요청해 주셔서 감사합니다.\n인애드컴퍼니의 서비스와 레퍼런스를 담은 소개서입니다.',
    tags: safeTags,
  })
})

admin.put('/brochure-mail', authMiddleware, async (c) => {
  const kv   = (c.env as any)?.ADMIN_KV
  const body = await c.req.json() as any
  if (body.subject  !== undefined) await kvPut(kv, 'brochure_mail_subject',  String(body.subject).slice(0, 150))
  if (body.headline !== undefined) await kvPut(kv, 'brochure_mail_headline', body.headline)
  if (body.body     !== undefined) await kvPut(kv, 'brochure_mail_body',     body.body)
  if (body.tags !== undefined) {
    if (!Array.isArray(body.tags) || !body.tags.every((v: unknown) => typeof v === 'string')) {
      return c.json({ error: 'tags는 문자열 배열이어야 합니다.' }, 400)
    }
    await kvPut(kv, 'brochure_mail_tags', JSON.stringify(body.tags))
  }
  return c.json({ ok: true })
})

// ═══════════════════════ 문의 알림 받는 사람 ═══════════════════════
// 홈페이지 상담 신청이 접수되면 알림 메일을 받을 이메일 목록.
// 저장 전에는 기본 수신자(DEFAULT_RECIPIENTS)로 발송된다. 빈 목록은 저장할 수 없다.

admin.get('/mail-recipients', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const stored = parseStoredRecipients(await kvGet(kv, MAIL_RECIPIENTS_KEY))
  return c.json({
    recipients: stored.length ? stored : [...DEFAULT_RECIPIENTS],
    isDefault: stored.length === 0,
    max: MAX_RECIPIENTS,
  })
})

admin.put('/mail-recipients', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  let body: any
  try { body = await c.req.json() } catch {
    return c.json({ error: '올바른 JSON 형식이 아닙니다.' }, 400)
  }
  const { recipients, invalid } = checkRecipients(body?.recipients ?? [])
  if (invalid.length) return c.json({ error: `이메일 형식이 올바르지 않습니다: ${invalid.join(', ')}` }, 400)
  if (!recipients.length) return c.json({ error: '받는 사람은 최소 1명 이상이어야 합니다.' }, 400)
  if (recipients.length > MAX_RECIPIENTS) return c.json({ error: `받는 사람은 최대 ${MAX_RECIPIENTS}명까지 등록할 수 있습니다.` }, 400)
  await kvPut(kv, MAIL_RECIPIENTS_KEY, JSON.stringify(recipients))
  return c.json({ ok: true, recipients })
})

// One-time, admin-only Brevo verification. Never reads the configured contact-recipient list.
const BREVO_VERIFY_ONCE_KEY = 'brevo_migration_verification_v1'
const BREVO_VERIFY_IDEMPOTENCY_KEY = 'de6852ad-1c12-4d0a-9ab2-83facd96fc01'
const BREVO_VERIFY_RECIPIENT_SHA256 = 'db92b7c715f4af5e928128111f6552d6d1d6240bbd441d3100eb0c02820fd17c'

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value)
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('')
}

admin.post('/mail-provider/test', authMiddleware, async (c) => {
  const env = c.env as any
  if (env.SITE_ENV === 'preview' || env.MAIL_REDIRECT_TO) {
    return c.json({ error: 'Brevo 운영 수신 확인은 Production 환경에서만 사용할 수 있습니다.' }, 403)
  }
  if (!env.ADMIN_KV) return c.json({ error: '발송 제한 기록을 저장할 수 없습니다.' }, 503)
  if (!env.BREVO_API_KEY) return c.json({ error: 'Brevo 연결이 설정되지 않았습니다.' }, 503)

  let body: any
  try { body = await c.req.json() } catch { return c.json({ error: '올바른 JSON 형식이 아닙니다.' }, 400) }
  const { recipients, invalid } = checkRecipients([body?.to_email])
  if (invalid.length || recipients.length !== 1) return c.json({ error: '시험 발송 주소를 확인해 주세요.' }, 400)
  const recipient = recipients[0]
  if (await sha256Hex(recipient) !== BREVO_VERIFY_RECIPIENT_SHA256) {
    return c.json({ error: '승인된 시험 수신 주소와 일치하지 않습니다.' }, 403)
  }

  const prior = await kvGet(env.ADMIN_KV, BREVO_VERIFY_ONCE_KEY)
  if (prior) return c.json({ error: '이 운영 메일 확인은 이미 처리됐습니다. 발송 기록을 확인해 주세요.' }, 409)
  await kvPut(env.ADMIN_KV, BREVO_VERIFY_ONCE_KEY, JSON.stringify({ state: 'claimed', createdAt: new Date().toISOString() }))

  try {
    const result = await sendMailTo(
      env,
      [recipient],
      '[시험 발송] 홈페이지 Brevo 운영 확인',
      internalTemplate('홈페이지 메일 전환 확인', [
        { label: '안내', value: '개인정보가 없는 1회 운영 수신 테스트입니다. 홈페이지 메일이 Brevo를 통해 발송됐는지 확인하기 위한 메시지입니다.' },
      ]),
      BREVO_VERIFY_IDEMPOTENCY_KEY,
    )
    await kvPut(env.ADMIN_KV, BREVO_VERIFY_ONCE_KEY, JSON.stringify({
      state: 'sent', providerMessageId: String(result?.messageId || '').slice(0, 200), createdAt: new Date().toISOString(),
    }))
    return c.json({ ok: true, sent: 1 })
  } catch (e: any) {
    // 실패도 소모 처리한다. 응답이 유실됐을 수 있으므로 중복 재시도를 허용하지 않는다.
    await kvPut(env.ADMIN_KV, BREVO_VERIFY_ONCE_KEY, JSON.stringify({ state: 'indeterminate', createdAt: new Date().toISOString() }))
    console.error('[mail-provider/test] Brevo verification failed; locked against retry')
    return c.json({ error: '발송 결과를 확인할 수 없습니다. Gmail과 발송 기록을 확인해 주세요.' }, 502)
  }
})

// 저장된 목록(없으면 기본 수신자)으로 시험 메일을 실제 발송한다.
admin.post('/mail-recipients/test', authMiddleware, async (c) => {
  const env = c.env as any
  const recipients = await resolveRecipients(env?.ADMIN_KV)
  try {
    await sendMailTo(env, recipients, '[시험 발송] 문의 알림 메일 수신 확인', internalTemplate('✅ 문의 알림 메일 수신 확인', [
      { label: '안내', value: '관리자 페이지에서 보낸 시험 메일입니다. 이 메일을 받았다면 홈페이지 문의 알림도 정상으로 받습니다.' },
      { label: '받는 사람', value: recipients.join(', ') },
    ]))
  } catch (e: any) {
    console.error('[mail-recipients/test]', e.message)
    return c.json({ error: '시험 메일 발송에 실패했습니다: ' + e.message }, 502)
  }
  return c.json({ ok: true, recipients })
})

// 인트라넷 연결 전에 쌓인 상담 문의 백업(lead_contact_*)을 인트라넷 '지난 문의'(기록용, 알림 없음)로 한 번만 옮긴다.
// 화면 버튼은 없다(사용자 결정 2026-10-22: 이번 한 번만, 이후 문의는 실시간 전송). 운영 반영 직후 관리자 세션으로 1회 호출한다.
// 백업 200건씩 — cursor 를 넘기며 끝까지 반복 호출. 실패 없이 끝나면 KV 에 완료 표시를 남기고 그 뒤로는 409 로 잠근다.
const BACKFILL_DONE_KEY = 'intranet_backfill_done'
admin.post('/inquiries/backfill-intranet', authMiddleware, async (c) => {
  const env = c.env as any
  const done = await kvGet(env.ADMIN_KV, BACKFILL_DONE_KEY)
  if (done) return c.json({ error: '지난 문의는 이미 인트라넷으로 옮겼습니다.', done: JSON.parse(done) }, 409)
  const body: any = await c.req.json().catch(() => ({}))
  const cursor = typeof body?.cursor === 'string' && body.cursor ? body.cursor : null
  const result = await backfillInquiriesToIntranet(env, env.ADMIN_KV, cursor)
  if (result.reason === 'no_key') return c.json({ error: '인트라넷 연결 열쇠(INTRANET_INQUIRY_KEY)가 설정되지 않았습니다.' }, 503)
  if (result.reason === 'preview') return c.json({ error: '테스트 서버에서는 인트라넷으로 보내지 않습니다.' }, 400)
  // 마지막 장이고 실패가 없으면 잠근다(앞 장의 실패는 호출한 쪽이 실패 응답을 보고 멈추므로 여기까지 오지 않는다)
  if (!result.cursor && !result.failed) await kvPut(env.ADMIN_KV, BACKFILL_DONE_KEY, JSON.stringify({ at: new Date().toISOString() }))
  return c.json(result, result.failed ? 502 : 200)
})

// ═══════════════════════ PUBLIC DATA API ═══════════════════════
// 프론트엔드에서 호출하는 공개 데이터 API

admin.get('/public/home', async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const [videos, brochure, stats, interval] = await Promise.all([
    kvGet(kv, 'home_videos'),
    kvGet(kv, 'home_brochure_url'),
    kvGet(kv, 'home_stats'),
    kvGet(kv, 'home_slide_interval'),
  ])
  return c.json({ videos: JSON.parse(videos!), brochure, stats: JSON.parse(stats!), interval: Number(interval) || 7 })
})

admin.get('/public/about', async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const [address, addressDetail, lat, lng, logos] = await Promise.all([
    kvGet(kv, 'about_address'),
    kvGet(kv, 'about_address_detail'),
    kvGet(kv, 'about_lat'),
    kvGet(kv, 'about_lng'),
    kvGet(kv, 'about_logos'),
  ])
  return c.json({ address, addressDetail: addressDetail || '', lat, lng, logos: JSON.parse(logos!) })
})

admin.get('/public/works', async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const raw = await kvGet(kv, 'works_items')
  return c.json({ items: JSON.parse(raw!) })
})

admin.get('/public/insight', async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const raw = await kvGet(kv, 'insight_posts')
  return c.json({ posts: JSON.parse(raw!) })
})

admin.get('/public/marketing', async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const raw = await kvGet(kv, 'marketing_stats')
  return c.json({ stats: JSON.parse(raw!) })
})

// ── Contact: 개인정보 보호 책임자 + FAQ ──
admin.get('/contact', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const [officerRaw, faqRaw] = await Promise.all([
    kvGet(kv, 'contact_privacy_officer'),
    kvGet(kv, 'contact_faq'),
  ])
  return c.json({
    officer: JSON.parse(officerRaw!),
    faq: JSON.parse(faqRaw!),
  })
})

admin.put('/contact', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const body = await c.req.json() as any
  if (body.officer !== undefined) await kvPut(kv, 'contact_privacy_officer', JSON.stringify(body.officer))
  if (body.faq !== undefined) await kvPut(kv, 'contact_faq', JSON.stringify(body.faq))
  return c.json({ ok: true })
})

// ── Public: Contact 데이터 ──
admin.get('/public/contact', async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const [officerRaw, faqRaw] = await Promise.all([
    kvGet(kv, 'contact_privacy_officer'),
    kvGet(kv, 'contact_faq'),
  ])
  return c.json({
    officer: JSON.parse(officerRaw!),
    faq: JSON.parse(faqRaw!),
  })
})

// ════════════════════════════════════════════════
//  GALLERY (인애드 일상)
//  패키지 구조: 한 번에 업로드한 사진들을 하나의 패키지로 관리
//  패키지 스키마: { id, images:[{key,url}], caption, tag, createdAt }
// ════════════════════════════════════════════════

// 갤러리 패키지 목록 조회 (어드민)
admin.get('/gallery', authMiddleware, async (c) => {
  const kv = (c.env as any)?.ADMIN_KV
  const raw = await kvGet(kv, 'gallery_items')
  return c.json({ items: JSON.parse(raw!) })
})

// 갤러리 패키지 추가 (이미지 배열을 하나의 패키지로 저장)
// body: { images: [{key, url}], caption, tag }
admin.post('/gallery', authMiddleware, async (c) => {
  const kv   = (c.env as any)?.ADMIN_KV
  const body = await c.req.json() as any
  const raw  = await kvGet(kv, 'gallery_items')
  const items: any[] = JSON.parse(raw!)
  const newItem = {
    id:        Date.now(),
    images:    body.images    || [],          // [{key, url}, ...]
    caption:   body.caption   || '',
    tag:       body.tag       || '일상',
    createdAt: new Date().toISOString(),
  }
  items.unshift(newItem)
  await kvPut(kv, 'gallery_items', JSON.stringify(items))
  return c.json({ ok: true, item: newItem })
})

// 갤러리 패키지 수정 (태그·캡션·images 배열 교체)
admin.put('/gallery/:id', authMiddleware, async (c) => {
  const kv   = (c.env as any)?.ADMIN_KV
  const id   = Number(c.req.param('id'))
  const body = await c.req.json() as any
  const raw  = await kvGet(kv, 'gallery_items')
  const items: any[] = JSON.parse(raw!)
  const idx  = items.findIndex((i: any) => i.id === id)
  if (idx !== -1) {
    items[idx] = {
      ...items[idx],
      ...(body.caption  !== undefined && { caption: body.caption }),
      ...(body.tag      !== undefined && { tag:     body.tag }),
      ...(body.images   !== undefined && { images:  body.images }),
    }
  }
  await kvPut(kv, 'gallery_items', JSON.stringify(items))
  return c.json({ ok: true })
})

// 갤러리 패키지 삭제 (패키지에 포함된 이미지 KV도 함께 삭제)
admin.delete('/gallery/:id', authMiddleware, async (c) => {
  const kv  = (c.env as any)?.ADMIN_KV
  const id  = Number(c.req.param('id'))
  const raw = await kvGet(kv, 'gallery_items')
  const all: any[] = JSON.parse(raw!)
  const target = all.find((i: any) => i.id === id)
  // 이미지 KV 정리
  if (target?.images) {
    for (const img of target.images) {
      if (img.key) await softDelete(kv, img.key) // 되돌리기용으로 90일 보관(history.ts)
    }
  }
  const items = all.filter((i: any) => i.id !== id)
  await kvPut(kv, 'gallery_items', JSON.stringify(items))
  return c.json({ ok: true })
})

// 갤러리 이미지 업로드 (base64 → KV, 개별 이미지 단위)
admin.post('/gallery/image', authMiddleware, async (c) => {
  const kv   = (c.env as any)?.ADMIN_KV
  const body = await c.req.json() as any
  const b64  = body.data as string
  const key  = `gallery_img_${Date.now()}_${Math.random().toString(36).slice(2,7)}`
  await kvPut(kv, key, b64)
  return c.json({ ok: true, key, url: `/api/admin/gallery-img/${key}` })
})

// 갤러리 이미지 삭제 (패키지 수정 시 개별 이미지 KV 삭제)
admin.delete('/gallery/image/:key', authMiddleware, async (c) => {
  const kv  = (c.env as any)?.ADMIN_KV
  const key = c.req.param('key')
  if (!/^gallery_img_/.test(key)) return c.json({ error: 'invalid key' }, 400)
  await softDelete(kv, key) // 되돌리기용으로 90일 보관(history.ts)
  return c.json({ ok: true })
})

// 갤러리 이미지 서빙
admin.get('/gallery-img/:key', async (c) => {
  const kv  = (c.env as any)?.ADMIN_KV
  const key = c.req.param('key')
  const b64 = await kvGet(kv, key)
  if (!b64) return c.notFound()
  const meta = b64.split(',')[0]
  const mime = meta.match(/:(.*?);/)?.[1] || 'image/jpeg'
  const bin  = atob(b64.split(',')[1])
  const buf  = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i)
  return new Response(buf, { headers: { 'Content-Type': mime, 'Cache-Control': 'public,max-age=31536000' } })
})

// Public: 갤러리 패키지 목록
admin.get('/public/gallery', async (c) => {
  const kv  = (c.env as any)?.ADMIN_KV
  const raw = await kvGet(kv, 'gallery_items')
  return c.json({ items: JSON.parse(raw!) })
})

// ════════════════════════════════════════════════
//  SERVICE FAQ (서비스별 자주 하는 질문)
// ════════════════════════════════════════════════

export const SVC_FAQ_DEFAULTS: Record<string, Array<{q:string,a:string}>> = {
  viral: [
    { q:'바이럴 마케팅과 일반 광고는 어떻게 다른가요?', a:'일반 광고는 브랜드가 직접 메시지를 전달하지만, 바이럴 마케팅은 <strong>소비자가 자발적으로 콘텐츠를 공유</strong>하도록 설계합니다. 신뢰도가 높고 비용 대비 도달 범위가 훨씬 넓습니다.' },
    { q:'어떤 채널에서 바이럴 마케팅이 가능한가요?', a:'인스타그램, 유튜브 등 SNS는 물론 <strong>네이버 카페·커뮤니티, 맘카페, 직장인 커뮤니티</strong> 등 타겟 고객이 모이는 채널 전반에 걸쳐 운영합니다.' },
    { q:'캠페인 효과는 얼마나 걸려야 나타나나요?', a:'채널과 콘텐츠 유형에 따라 다르지만, 통상 <strong>런칭 후 48~72시간 이내</strong>에 초기 반응을 확인할 수 있으며, 본격적인 검색량·매출 변화는 2~4주 내 나타납니다.' },
    { q:'중소기업·스타트업도 진행할 수 있나요?', a:'네, 가능합니다. 예산 규모에 맞게 <strong>핵심 채널 집중형 플랜</strong>을 설계해 드립니다. 대기업과 동일한 효과를 더 효율적인 비용으로 달성한 사례가 많습니다.' },
    { q:'콘텐츠는 누가 제작하나요?', a:'인애드컴퍼니 내부 크리에이티브팀이 브랜드 가이드라인에 맞춰 <strong>직접 기획·제작</strong>합니다. 브랜드 톤앤매너 분석부터 배포까지 원스톱으로 처리합니다.' },
    { q:'성과 측정은 어떻게 이루어지나요?', a:'조회수·공유수·저장수·댓글 등 <strong>채널별 상세 데이터</strong>와 함께, 브랜드 검색량 변화·매출 증감을 연계 분석한 종합 리포트를 캠페인 종료 후 제공합니다.' },
  ],
  influencer: [
    { q:'인플루언서 섭외는 어떻게 진행되나요?', a:'보유한 <strong>1,200+ 크리에이터 네트워크</strong>와 데이터 기반 분석 툴을 통해 브랜드 카테고리·타겟 연령·채널 규모에 최적화된 인플루언서를 추천·섭외합니다.' },
    { q:'팔로워 수가 많을수록 효과가 좋은가요?', a:'반드시 그렇지는 않습니다. <strong>마이크로 인플루언서(1만~10만)</strong>는 팔로워와의 신뢰도가 높아 구매 전환율이 메가 인플루언서보다 평균 3~5배 높은 경우가 많습니다.' },
    { q:'콘텐츠 방향은 누가 정하나요?', a:'브랜드 가이드라인을 기반으로 인애드컴퍼니가 <strong>크리에이티브 브리프</strong>를 제작합니다. 인플루언서의 자연스러운 톤을 살리면서 브랜드 메시지를 정확히 전달할 수 있도록 조율합니다.' },
    { q:'유튜브·인스타·블로그 중 어떤 채널이 효과적인가요?', a:'제품 카테고리와 타겟에 따라 다릅니다. <strong>뷰티·식품</strong>은 인스타·유튜브, <strong>건강기능식품·생활용품</strong>은 블로그·유튜브 조합이 효과적입니다. 무료 진단을 통해 최적 채널을 안내해 드립니다.' },
    { q:'캠페인 기간은 얼마나 되나요?', a:'기획·섭외·제작·게시 전 과정을 포함하면 통상 <strong>3~6주</strong>입니다. 긴급 캠페인의 경우 2주 내 집행도 가능하며, 장기 앰버서더 계약은 별도 협의합니다.' },
    { q:'광고 표시 의무가 있나요?', a:'네, 공정거래위원회 지침에 따라 <strong>경제적 이해관계 표시(#광고, #협찬)</strong>가 의무입니다. 인애드컴퍼니는 모든 캠페인에서 법적 기준을 준수하며, 관련 가이드를 크리에이터에게 제공합니다.' },
  ],
  seeding: [
    { q:'체험단 캠페인이란 정확히 무엇인가요?', a:'체험단은 브랜드 제품을 <strong>실제 소비자(블로거·인플루언서)</strong>에게 제공하고 진정성 있는 후기를 생성하는 마케팅입니다. 광고가 아닌 생생한 사용 경험이 전달되어 신뢰도가 높습니다.' },
    { q:'체험단 규모는 어느 정도가 적당한가요?', a:'제품 카테고리와 예산에 따라 다르지만, 초기 런칭 기준 <strong>100~300명</strong>이 일반적입니다. 플랫폼별(네이버 블로그·인스타·유튜브) 분산 배치 시 더 넓은 커버리지를 확보할 수 있습니다.' },
    { q:'후기가 자연스럽지 않으면 역효과가 나지 않나요?', a:'그래서 인애드컴퍼니는 <strong>크리에이터 선별 기준</strong>을 매우 엄격하게 적용합니다. 활동 이력, 팔로워 품질, 카테고리 적합도를 데이터로 검증하고, 가이드라인은 제시하되 표현은 자유롭게 합니다.' },
    { q:'네이버 블로그와 인스타그램 중 어디가 더 효과적인가요?', a:'목적에 따라 다릅니다. <strong>네이버 블로그</strong>는 검색 노출·SEO 자산 축적에 강하고, <strong>인스타그램</strong>은 즉각적인 도달과 브랜드 인지도 확산에 유리합니다. 두 채널 병행이 가장 효과적입니다.' },
    { q:'캠페인 기간은 얼마나 되나요?', a:'제품 발송부터 최종 게시까지 <strong>1~4주</strong>가 걸립니다. 전담 PM이 일정 관리를 전담하므로 브랜드 측 업무 부담이 최소화됩니다.' },
    { q:'캠페인 종료 후 리포트는 어떻게 제공되나요?', a:'<strong>채널별 게시 현황, 조회수·좋아요·댓글 수, 검색 유입 변화, 매출 연계 데이터</strong>를 종합한 성과 리포트를 엑셀·PDF 형식으로 제공합니다. 다음 캠페인 전략 제안도 포함됩니다.' },
  ],
  seo: [
    { q:'SEO 마케팅은 광고와 어떻게 다른가요?', a:'광고는 예산이 끊기면 노출도 멈추지만, SEO는 <strong>한 번 검색 노출되면 지속적으로 유입</strong>이 발생합니다. 초기 투자 대비 장기적인 ROI가 매우 높은 마케팅 방식입니다.' },
    { q:'네이버 플레이스 검색 노출은 어떻게 작동하나요?', a:'방문자 수, 리뷰 수·품질, 저장 수, 체류 시간 등 <strong>다양한 신호</strong>를 네이버 알고리즘이 종합 평가합니다. 인애드컴퍼니는 이 신호들을 체계적으로 강화하는 전략을 적용합니다.' },
    { q:'효과가 나타나는 데 얼마나 걸리나요?', a:'초기 변화는 <strong>4~8주</strong> 내에 확인되며, 안정적인 검색 노출 유지는 3~6개월이 소요됩니다. 알고리즘 변화에 대응하는 지속 관리가 중요합니다.' },
    { q:'유튜브 SEO도 따로 필요한가요?', a:'네, 유튜브는 <strong>구글 다음으로 큰 검색 엔진</strong>입니다. 제목·태그·설명·자막 최적화와 초기 조회수 확보를 통해 관련 키워드 검색 시 노출되도록 설계합니다.' },
    { q:'인스타그램 해시태그 SEO도 가능한가요?', a:'가능합니다. 브랜드·카테고리·트렌드 키워드를 분석해 <strong>최적 해시태그 세트</strong>를 구성하고, 해시태그 검색 노출을 위한 초기 인게이지먼트 전략을 병행합니다.' },
    { q:'SEO 작업 후 순위가 다시 떨어질 수 있나요?', a:'알고리즘 업데이트나 경쟁사 활동에 따라 변동이 있을 수 있습니다. 인애드컴퍼니는 <strong>월별 모니터링 및 대응 전략</strong>을 제공해 검색 노출을 안정적으로 유지합니다.' },
  ],
  review: [
    { q:'리뷰 마케팅은 허위 리뷰 아닌가요?', a:'실제 제품을 사용한 소비자가 <strong>자신의 경험을 솔직하게 작성</strong>하는 방식입니다. 인애드컴퍼니는 허위·과장 리뷰를 엄격히 금지하며, 공정거래위원회 지침을 준수합니다.' },
    { q:'어떤 플랫폼에서 리뷰 관리가 가능한가요?', a:'<strong>네이버 스마트스토어, 쿠팡, 올리브영, 카카오선물하기</strong> 등 주요 이커머스 플랫폼과 네이버 블로그, 인스타그램까지 통합 관리합니다.' },
    { q:'부정적인 리뷰는 어떻게 대응하나요?', a:'부정 리뷰 모니터링 → 원인 분석 → <strong>신속한 브랜드 공식 답변 작성</strong> → 긍정 리뷰 비중 확대 전략을 순차적으로 적용해 브랜드 이미지를 회복합니다.' },
    { q:'리뷰 수가 얼마나 있어야 효과가 있나요?', a:'카테고리마다 다르지만, 일반적으로 <strong>50건 이상</strong>이면 신뢰도 형성이 시작되고, 200건 이상이면 검색 알고리즘 노출에도 긍정적인 영향을 줍니다.' },
    { q:'별점 관리도 함께 해주나요?', a:'네, 리뷰 수 확보와 함께 <strong>평균 별점 4.5 이상 유지</strong>를 목표로 운영합니다. 저품질 리뷰 관리 및 우수 리뷰 유도 전략을 병행합니다.' },
    { q:'리뷰 캠페인 완료 후에도 효과가 지속되나요?', a:'네, 블로그·이커머스 리뷰는 <strong>검색 자산으로 축적</strong>되어 캠페인 종료 후에도 지속적으로 신규 고객 유입과 구매 전환에 기여합니다.' },
  ],
  ppl: [
    { q:'PPL 마케팅은 어떤 브랜드에 적합한가요?', a:'드라마·예능 시청자와 타겟이 겹치는 <strong>식품, 뷰티, 건강기능식품, 생활용품</strong> 브랜드에 특히 효과적입니다. 브랜드 인지도 확산과 자연스러운 제품 소구가 동시에 필요한 경우 최적입니다.' },
    { q:'PPL 비용은 어느 정도인가요?', a:'방송사, 프로그램 시청률, 노출 방식(간접 노출·직접 사용·에피소드 기획)에 따라 크게 달라집니다. <strong>케이블·웹드라마부터 지상파까지</strong> 예산에 맞는 옵션을 제안해 드리니 상담을 통해 확인하세요.' },
    { q:'방영 전에 노출 장면을 미리 확인할 수 있나요?', a:'에피소드 기획형의 경우 <strong>사전 장면 협의 및 편집본 검토</strong>가 가능합니다. 일반 간접 노출형은 방송사 편집 권한으로 인해 사전 확인이 제한될 수 있습니다.' },
    { q:'PPL 이후 2차 콘텐츠 활용이 가능한가요?', a:'방영된 장면의 캡처·클립을 <strong>SNS·디지털 광고 소재로 재활용</strong>할 수 있어 PPL 투자 대비 효과를 극대화할 수 있습니다. 저작권 범위는 계약 시 명확히 확정합니다.' },
    { q:'시청률이 낮은 프로그램은 효과가 없나요?', a:'시청률이 낮더라도 <strong>타겟 적합도가 높은 프로그램</strong>이면 전환율이 높습니다. 예를 들어 건강기능식품은 건강 정보 프로그램이, 뷰티는 뷰티 예능이 더 높은 ROI를 보입니다.' },
    { q:'계약 후 방영이 취소될 수도 있나요?', a:'제작 일정 변경이나 편성 조정으로 방영이 지연·변경될 수 있습니다. 인애드컴퍼니는 계약서에 <strong>방영 보장 조항과 환불 정책</strong>을 명확히 포함해 리스크를 최소화합니다.' },
  ],
  oliveyoung: [
    { q:'올리브영 입점이 안 된 상태에서도 마케팅이 가능한가요?', a:'입점 전 <strong>체험단·리뷰 생태계 구축</strong>부터 진행 가능합니다. 입점 심사 시 기존 리뷰·인지도가 긍정적으로 작용하며, 입점 후 바로 HOT 상품 진입을 노릴 수 있도록 준비합니다.' },
    { q:'올리브영 랭킹은 어떤 기준으로 결정되나요?', a:'판매량, 리뷰 수·품질, 위시리스트 저장, 클릭률, 재구매율 등 <strong>다양한 지표</strong>가 복합적으로 반영됩니다. 인애드컴퍼니는 이 지표들을 체계적으로 개선하는 전략을 적용합니다.' },
    { q:'탑리뷰어 섭외는 어떻게 이루어지나요?', a:'인애드컴퍼니가 보유한 <strong>올리브영 탑리뷰어 DB</strong>를 통해 브랜드 카테고리에 맞는 리뷰어를 직접 섭외합니다. 리뷰 품질과 활동 이력을 사전 검증합니다.' },
    { q:'HOT 상품 진입까지 기간이 얼마나 걸리나요?', a:'브랜드 현황과 카테고리 경쟁 강도에 따라 다르지만, 집중 운영 시 <strong>1~3개월</strong> 내 카테고리 TOP 10 진입 사례가 많습니다.' },
    { q:'온라인 스토어와 오프라인 매장 모두 적용되나요?', a:'주력은 <strong>올리브영 온라인몰</strong> 최적화이며, 온라인 성과가 오프라인 매장 발주에도 연동되는 구조를 활용합니다. 오프라인 매대 노출 전략도 함께 제안합니다.' },
    { q:'경쟁 브랜드가 많은 카테고리에서도 효과가 있나요?', a:'경쟁이 치열할수록 <strong>데이터 기반 차별화 전략</strong>이 중요합니다. 경쟁사 리뷰·키워드 분석을 통해 공략 포인트를 발굴하고, 틈새 공략으로 효율적인 순위 상승을 달성합니다.' },
  ],
}

export const VALID_SVC_NAMES = ['viral','influencer','seeding','seo','review','ppl','oliveyoung']

// Auth: FAQ 조회
admin.get('/svc-faq/:service', authMiddleware, async (c) => {
  const service = c.req.param('service')
  if (!VALID_SVC_NAMES.includes(service)) return c.json({ error: 'Not found' }, 404)
  const kv  = (c.env as any)?.ADMIN_KV
  const raw = await kvGet(kv, `svc_faq_${service}`)
  const faq = raw ? JSON.parse(raw) : (SVC_FAQ_DEFAULTS[service] || [])
  return c.json({ service, faq })
})

// Auth: FAQ 저장
admin.put('/svc-faq/:service', authMiddleware, async (c) => {
  const service = c.req.param('service')
  if (!VALID_SVC_NAMES.includes(service)) return c.json({ error: 'Not found' }, 404)
  const kv   = (c.env as any)?.ADMIN_KV
  const body = await c.req.json() as any
  await kvPut(kv, `svc_faq_${service}`, JSON.stringify(body.faq))
  return c.json({ ok: true })
})

// Public: FAQ 조회 (서비스 페이지에서 사용)
admin.get('/public/svc-faq/:service', async (c) => {
  const service = c.req.param('service')
  if (!VALID_SVC_NAMES.includes(service)) return c.json({ error: 'Not found' }, 404)
  const kv  = (c.env as any)?.ADMIN_KV
  const raw = await kvGet(kv, `svc_faq_${service}`)
  const faq = raw ? JSON.parse(raw) : (SVC_FAQ_DEFAULTS[service] || [])
  return c.json({ service, faq })
})

export { admin }
