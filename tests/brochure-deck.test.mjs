import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

const deck = readFileSync(new URL('../public/static/brochure/company-profile.html', import.meta.url), 'utf8')

test('회사소개서 쪽번호가 차례대로 이어진다', () => {
  const pages = [...deck.matchAll(/<!-- ═════ (\d+)쪽/g)].map(m => +m[1])
  assert.deepEqual(pages, Array.from({ length: 47 }, (_, i) => i + 1))
  assert.equal(deck.split('<section class="pg').length - 1, 47)
})

// 34·35쪽 영상은 홈페이지 파일을 불러오므로, 영상을 지우거나 이름을 바꾸면 소개서 재생이 끊긴다
test('회사소개서 34·35쪽에서 재생하는 영상이 홈페이지에 있다', () => {
  const urls = [...deck.matchAll(/data-v="https:\/\/www\.inadcompany\.co\.kr(\/static\/[^"]+)"/g)].map(m => m[1])
  assert.equal(urls.length, 11)
  for (const u of urls) assert.ok(existsSync(new URL('../public' + u, import.meta.url)), u)
})
