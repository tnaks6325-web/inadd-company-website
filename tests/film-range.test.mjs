import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

// pages.dev 는 정적 파일을 잘라 보내지 않아(200) 아이폰이 재생하지 못한다. 다시 부르는 주소는 반드시 /film-range/ 통로여야 한다
test('영상을 다른 주소로 다시 부를 때 나눠 보내는 통로를 쓴다', () => {
  const urls = read('public/static/brochure/company-profile.html').match(/https:\/\/inadd-company-website\.pages\.dev[^'"]*/g) || []
  assert.deepEqual([...new Set(urls)], ['https://inadd-company-website.pages.dev/film-range/'])
  assert.match(read('src/index.tsx'), /app\.get\('\/film-range\/:dir\{\(\?:films\|visuals\|svc\|viral\)\}/)
})

// 화면에서 쓰는 영상마다 다른 주소가 실제 파일로 이어지는지(폴더가 늘면 src/index.tsx FILM_DIR 과 base.js alt 를 같이 고칠 것)
test('다시 부르기 주소가 영상 폴더마다 맞게 바뀐다', () => {
  const base = read('public/static/renewal/base.js'), a = base.indexOf('window.FILMS_KEEP = '), code = base.slice(a, base.indexOf('\n})();', a) + 6)
  const window = {}
  new Function('window', 'location', 'setInterval', 'clearInterval', code)(window, { hostname: 'www.inadcompany.co.kr' }, () => 1, () => {})
  const DIR = Object.fromEntries([...read('src/index.tsx').match(/FILM_DIR[^{]*\{([^}]*)\}/)[1].matchAll(/(\w+): '([^']+)'/g)].map(m => [m[1], m[2]]))
  const vid = () => { const on = {}; return { on, currentTime: 0, readyState: 0, addEventListener: (e, f) => { (on[e] ||= []).push(f) }, getAttribute: () => null, play: async () => {}, pause() {}, load() {}, removeAttribute() {} } }
  const all = ['/static/renewal/assets/films/sabon.mp4', '/static/renewal/assets/films/reel2-home.mp4', '/static/renewal/assets/visuals/tapo-reel.mp4', '/static/renewal/assets/svc-1-v.mp4', '/static/viral-products/lineup3-cafe.mp4']
  for (const u of all) {
    const v = vid(); window.FILMS_KEEP.start(v, u); assert.equal(v.src, u)
    v.error = {}; v.on.error.forEach(f => f())   // 원래 주소 오류 → 다른 주소
    const m = v.src.match(/^https:\/\/inadd-company-website\.pages\.dev\/film-range\/(\w+)\/([\w-]+\.mp4)\?r=1$/)
    assert.ok(m, v.src); assert.equal(DIR[m[1]] + m[2], u); assert.ok(existsSync(new URL('../public' + u, import.meta.url)), u)
  }
})
