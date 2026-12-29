import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

// pages.dev 는 정적 파일을 잘라 보내지 않아(200) 아이폰이 재생하지 못한다. 다시 부르는 주소는 반드시 /film-range/ 통로여야 한다
test('영상을 다른 주소로 다시 부를 때 나눠 보내는 통로를 쓴다', () => {
  for (const p of ['public/static/renewal/films.js', 'public/static/brochure/company-profile.html']) {
    const urls = read(p).match(/https:\/\/inadd-company-website\.pages\.dev[^'"]*/g) || []
    assert.deepEqual([...new Set(urls)], ['https://inadd-company-website.pages.dev/film-range/'], p)
  }
  assert.match(read('src/index.tsx'), /app\.get\('\/film-range\/:dir\{\(\?:films\|visuals\)\}/)
})
