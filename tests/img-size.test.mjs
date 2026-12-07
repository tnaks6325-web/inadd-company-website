import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import { imageSize, dataUrlSize, addImgSizes, insightImgKeys, getImgSizes, SIZE_KEY } from '../src/lib/img-size.ts'

const file = (p) => new Uint8Array(readFileSync(new URL(`../public/static/${p}`, import.meta.url)))
const dataUrl = (bytes, mime) => `data:${mime};base64,` + Buffer.from(bytes).toString('base64')

test('PNG·GIF·WebP 사진 머리에서 크기를 읽는다', () => {
  assert.deepEqual(imageSize(file('og-image.png')), [1200, 630])
  assert.deepEqual(imageSize(file('통통튀는아이콘.gif')), [440, 421])
  assert.deepEqual(imageSize(file('viral-phones/food.webp')), [640, 345])
  assert.deepEqual(imageSize(file('renewal/assets/visuals/neogen-orange.webp')), [960, 1192])
})

test('움직이는 WebP(VP8X)·무손실 WebP(VP8L)·JPEG', () => {
  const vp8x = new Uint8Array(30); vp8x.set(Buffer.from('RIFF\0\0\0\0WEBPVP8X'), 0)
  vp8x.set([0x1f, 0x03, 0x00], 24); vp8x.set([0x37, 0x02, 0x00], 27)          // 800-1, 568-1
  assert.deepEqual(imageSize(vp8x), [800, 568])
  const vp8l = new Uint8Array(30); vp8l.set(Buffer.from('RIFF\0\0\0\0WEBPVP8L'), 0)
  const v = (300 - 1) | ((200 - 1) << 14)
  vp8l.set([0x2f, v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255], 20)
  assert.deepEqual(imageSize(vp8l), [300, 200])
  // SOI, APP0(길이 16), SOF0(높이 480, 너비 640)
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, ...new Array(14).fill(0), 0xff, 0xc0, 0, 17, 8, 0x01, 0xe0, 0x02, 0x80, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0])
  assert.deepEqual(imageSize(jpg), [640, 480])
  assert.equal(imageSize(new Uint8Array([1, 2, 3, 4])), null)
})

// EXIF(APP1) 방향 값을 넣은 JPEG: SOF 는 640×480
const exifJpeg = (le, orientation) => {
  const tiff = le
    ? [0x49, 0x49, 0x2a, 0, 8, 0, 0, 0, 1, 0, 0x12, 0x01, 3, 0, 1, 0, 0, 0, orientation, 0, 0, 0, 0, 0, 0, 0]
    : [0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, 0, 0, 0, 0]
  const app1 = [...Buffer.from('Exif\0\0'), ...tiff]
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe1, (app1.length + 2) >> 8, (app1.length + 2) & 255, ...app1,
    0xff, 0xc0, 0, 17, 8, 0x01, 0xe0, 0x02, 0x80, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0])
}

test('JPEG 방향이 옆으로 눕힘(5~8)이면 브라우저처럼 가로·세로를 바꾼다', () => {
  assert.deepEqual(imageSize(exifJpeg(false, 6)), [480, 640])
  assert.deepEqual(imageSize(exifJpeg(true, 8)), [480, 640])
  assert.deepEqual(imageSize(exifJpeg(true, 1)), [640, 480])
  assert.deepEqual(imageSize(exifJpeg(false, 3)), [640, 480])
})

test('data URL 은 앞부분만 풀어도, 크기가 뒤에 있는 JPEG 도 찾는다', () => {
  assert.deepEqual(dataUrlSize(dataUrl(file('og-image.png'), 'image/png')), [1200, 630])
  const pad = new Array(20000).fill(0)   // 큰 EXIF 뒤에 SOF
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, (pad.length + 2) >> 8, (pad.length + 2) & 255, ...pad, 0xff, 0xc2, 0, 17, 8, 0x04, 0x38, 0x07, 0x80, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0])
  assert.deepEqual(dataUrlSize(dataUrl(jpg, 'image/jpeg')), [1920, 1080])
  assert.equal(dataUrlSize('data:image/png;base64,AAAA'), null)
  assert.equal(dataUrlSize('잘못된 값'), null)
})

test('본문 사진에 크기를 붙이고, 이미 있거나 모르는 사진은 그대로', () => {
  const html = '<p>x</p><img src="/api/admin/insight-img/ins_thumb_1" alt="a" loading="lazy">'
    + '<img width="10" src="/api/admin/insight-img/ins_thumb_2">'
    + '<img src="/api/admin/insight-img/ins_thumb_3">'
    + '<img src="/static/x.png">'
  assert.deepEqual(insightImgKeys(html), ['ins_thumb_1', 'ins_thumb_2', 'ins_thumb_3'])
  const out = addImgSizes(html, { ins_thumb_1: [1200, 800], ins_thumb_2: [5, 5] })
  assert.equal(out, '<p>x</p><img width="1200" height="800" src="/api/admin/insight-img/ins_thumb_1" alt="a" loading="lazy">'
    + '<img width="10" src="/api/admin/insight-img/ins_thumb_2">'
    + '<img src="/api/admin/insight-img/ins_thumb_3">'
    + '<img src="/static/x.png">')
})

test('처음 보는 사진만 한 번 재서 모아 두고, 다음엔 다시 읽지 않는다', async () => {
  const kv = new Map([['insight_img_a', dataUrl(file('og-image.png'), 'image/png')], ['insight_img_b', 'data:image/png;base64,AAAA']])
  const reads = []
  const store = { get: async (k) => { reads.push(k); return kv.get(k) ?? null }, put: async (k, v) => { kv.set(k, v) } }
  assert.deepEqual(await getImgSizes(store, ['a', 'b']), { a: [1200, 630] })
  assert.deepEqual(JSON.parse(kv.get(SIZE_KEY)), { a: [1200, 630] })
  reads.length = 0
  assert.deepEqual(await getImgSizes(store, ['a']), { a: [1200, 630] })
  assert.deepEqual(reads, [SIZE_KEY])
})

test('저장소가 고장 나도 글은 그대로 나간다(크기 없이)', async () => {
  const store = { get: async () => { throw new Error('kv down') }, put: async () => { throw new Error('kv down') } }
  assert.deepEqual(await getImgSizes(store, ['a']), {})
  assert.deepEqual(await getImgSizes(store, []), {})
})
