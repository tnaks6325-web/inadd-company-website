import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import { guardImgs } from '../src/lib/img-guard.ts'

test('본문 사진에 깨지면 지우는 처리를 붙인다', () => {
  const out = guardImgs('<p>a</p><img src="/x.png" alt="설명" loading="lazy"><IMG src="y">')
  assert.equal(out, '<p>a</p><img onerror="this.remove()" src="/x.png" alt="설명" loading="lazy"><img onerror="this.remove()" src="y">')
})

test('이미 처리가 있는 사진·사진이 아닌 태그는 그대로', () => {
  const s = '<img src="a" onerror="this.style.visibility=\'hidden\'"><imgx><p>img</p>'
  assert.equal(guardImgs(s), s)
})

test('회사 소개 장면 사진 3장도 깨지면 숨긴다', () => {
  const html = readFileSync(new URL('../src/routes/renewal/about-body.gen.html', import.meta.url), 'utf8')
  const described = (html.match(/<img\b[^>]*>/g) || []).filter(t => /\balt="[^"]+"/.test(t))
  assert.equal(described.length, 3)
  for (const t of described) assert.match(t, /onerror=/, t)
})
