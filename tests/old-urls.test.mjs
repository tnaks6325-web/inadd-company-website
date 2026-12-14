import assert from 'node:assert/strict'
import test from 'node:test'

import { oldUrlTarget } from '../src/lib/old-urls.ts'

test('구글에 404로 남은 옛 주소는 지금 페이지로 넘긴다(2026-12-14 대표 확인 짝)', () => {
  assert.equal(oldUrlTarget('/About-Us'), '/about')
  assert.equal(oldUrlTarget('/Contact'), '/#contact')
  assert.equal(oldUrlTarget('/Work'), '/works')
  assert.equal(oldUrlTarget('/Community-Cafe'), '/marketing/viral')
  assert.equal(oldUrlTarget('/Hot-Deal'), '/marketing/viral')
  assert.equal(oldUrlTarget('/Blog-Marketing'), '/marketing/seeding')
  assert.equal(oldUrlTarget('/YouTube-Agency'), '/marketing/influencer')
  assert.equal(oldUrlTarget('/insight/admin_'), '/insight')
})

test('한글 주소는 브라우저가 보내는 %표기로 와도 찾는다', () => {
  assert.equal(oldUrlTarget('/' + encodeURIComponent('2차-가공-콘텐츠')), '/marketing/viral')
  assert.equal(oldUrlTarget('/2차-가공-콘텐츠'), '/marketing/viral')
})

test('대소문자·끝의 / 는 가리지 않고, 주소 뒤 값(utm 등)은 그대로 넘긴다', () => {
  assert.equal(oldUrlTarget('/about-us/'), '/about')
  assert.equal(oldUrlTarget('/WORK'), '/works')
  assert.equal(oldUrlTarget('/Contact', '?utm_source=x'), '/?utm_source=x#contact')
  assert.equal(oldUrlTarget('/Blog-Marketing', '?a=1'), '/marketing/seeding?a=1')
})

test('지금 쓰는 주소와 글 주소는 건드리지 않는다', () => {
  for (const p of ['/', '/about', '/works', '/insight', '/insight/admin_ins_1795654815528', '/marketing/viral', '/privacy', '/static/x.js', '/api/admin/public/home', '/%E0%A4%A']) {
    assert.equal(oldUrlTarget(p), null, p)
  }
})
