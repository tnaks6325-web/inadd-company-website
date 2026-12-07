import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'

import { DEFAULT_OG_IMAGE, OG_IMAGE_NAMES, ogImageFor } from '../src/lib/og-image.ts'

const SITE = 'https://www.inadcompany.co.kr'

test('서비스 페이지는 페이지별 공유 사진을 쓴다', () => {
  assert.equal(ogImageFor(`${SITE}/marketing/viral`), `${SITE}/static/og/viral.png`)
  assert.equal(ogImageFor(`${SITE}/marketing/viral/`), `${SITE}/static/og/viral.png`)
  assert.equal(ogImageFor(`${SITE}/about`), `${SITE}/static/og/about.png`)
})

test('첫 페이지·목록에 없는 페이지는 회사 공통 사진', () => {
  assert.equal(ogImageFor(SITE), DEFAULT_OG_IMAGE)
  assert.equal(ogImageFor(`${SITE}/`), DEFAULT_OG_IMAGE)
  assert.equal(ogImageFor(`${SITE}/privacy`), DEFAULT_OG_IMAGE)
  assert.equal(ogImageFor(`${SITE}/insight/admin_ins_1`), DEFAULT_OG_IMAGE)
})

test('목록에 적힌 공유 사진 파일이 모두 있다', () => {
  for (const n of OG_IMAGE_NAMES) assert.ok(existsSync(new URL(`../public/static/og/${n}.png`, import.meta.url)), n)
})

test('설명이 있는 서비스 사진은 깨지면 숨겨 설명 글이 화면에 드러나지 않는다', () => {
  for (const k of ['viral', 'seeding', 'review', 'oliveyoung', 'subscription', 'product']) {
    const html = readFileSync(new URL(`../src/routes/renewal/svc-${k}.gen.html`, import.meta.url), 'utf8')
    const imgs = html.match(/<img\b[^>]*>/g) || []
    const described = imgs.filter(t => /\balt="[^"]+"/.test(t))
    assert.ok(described.length > 0, `${k}: 설명 있는 사진 없음`)
    for (const t of described) assert.match(t, /onerror="this\.style\.visibility='hidden'"/, `${k}: ${t}`)
  }
})
