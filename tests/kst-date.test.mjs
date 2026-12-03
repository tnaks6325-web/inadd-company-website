import assert from 'node:assert/strict'
import test from 'node:test'

import { kstDay } from '../src/lib/kst-date.ts'

test('한국 시간 0~9시에 올린 글은 한국 날짜로 보인다(UTC 앞 10글자면 하루 전)', () => {
  assert.equal(kstDay('2026-12-03T15:41:38.002Z'), '2026-12-04')
  assert.equal(kstDay('2026-12-03T23:59:59.000Z'), '2026-12-04')
})

test('한국 시간 9시 이후에 올린 글은 날짜가 그대로다', () => {
  assert.equal(kstDay('2026-11-30T01:00:11.613Z'), '2026-11-30')
  assert.equal(kstDay('2026-11-30T14:59:59.999Z'), '2026-11-30')
})

test('시각이 없거나 이상한 값은 예전처럼 앞 10글자', () => {
  assert.equal(kstDay('2026-11-20'), '2026-11-20')
  assert.equal(kstDay(''), '')
  assert.equal(kstDay(undefined), '')
  assert.equal(kstDay('2026-99-99T99:99'), '2026-99-99')
})
