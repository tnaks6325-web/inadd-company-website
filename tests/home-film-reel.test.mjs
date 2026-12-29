import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import vm from 'node:vm'

const R = new URL('../public/static/renewal/', import.meta.url)
const read = f => readFileSync(new URL(f, R), 'utf8')

test('홈·머리 메뉴의 제품 콘텐츠 제작 영상: 파일이 있고 자체 제작 견본임을 함께 적는다', () => {
  const ctx = { window: {} }
  vm.runInNewContext(read('data.js'), ctx)
  const D = Object.values(ctx.window).find(x => x && x.services)
  const p = D.services.find(s => s.k === 'product')
  for (const src of [p.reel, p.reelMenu]) for (const ext of ['.mp4', '.webp']) assert.ok(existsSync(new URL('../public' + src + ext, import.meta.url)), src + ext)
  assert.match(p.note, /자체 제작 견본/)
  assert.ok(read('home.js').includes('D.services[i].note') && read('base.js').includes('D.services[i].note'))
  assert.equal(D.services.filter(s => s.reel).length, 1, '다른 서비스 영상은 그대로')
})
