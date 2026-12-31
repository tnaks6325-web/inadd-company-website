import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import vm from 'node:vm'

// 화면 파일은 빌드를 거치지 않고 그대로 나가므로, 문법이 깨져도 빌드가 통과한다
test('개편 화면 파일의 문법이 맞다', () => {
  const dir = new URL('../public/static/renewal/', import.meta.url)
  for (const f of readdirSync(dir).filter(f => f.endsWith('.js'))) assert.doesNotThrow(() => new vm.Script(readFileSync(new URL(f, dir), 'utf8'), { filename: f }), f)
})
