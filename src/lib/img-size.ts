// ─────────────────────────────────────────────
//  인사이트 글 본문 사진에 가로·세로 크기를 붙여 내보낸다.
//  크기를 모르면 브라우저가 사진이 다 받아질 때까지 자리를 비워 두지 못해, 읽던 글이 아래로 밀린다.
//  사진은 관리자 KV 에 data URL 로 저장돼 있다(insight_img_<key>). 크기는 처음 한 번만 사진 머리 부분을 읽어
//  재고, 'insight_img_sizes' 한 칸에 { key: [가로, 세로] } 로 모아 둔다. 글 내용(insight_posts)은 바꾸지 않는다.
// ─────────────────────────────────────────────

export type ImgSizes = Record<string, [number, number]>
export const SIZE_KEY = 'insight_img_sizes'
const SRC_RE = /\/api\/admin\/insight-img\/([A-Za-z0-9_-]+)/

const u16be = (b: Uint8Array, i: number) => (b[i] << 8) | b[i + 1]
const u16le = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8)
const u24le = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16)
const u32be = (b: Uint8Array, i: number) => ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3]
const ascii = (b: Uint8Array, i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n))

// PNG·GIF·WebP(일반·무손실·움직이는)·JPEG 머리에서 크기를 읽는다. 모르면 null
export function imageSize(b: Uint8Array): [number, number] | null {
  if (b.length >= 24 && b[0] === 0x89 && ascii(b, 1, 3) === 'PNG') return [u32be(b, 16), u32be(b, 20)]
  if (b.length >= 10 && ascii(b, 0, 3) === 'GIF') return [u16le(b, 6), u16le(b, 8)]
  if (b.length >= 30 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') {
    const kind = ascii(b, 12, 4)
    if (kind === 'VP8X') return [u24le(b, 24) + 1, u24le(b, 27) + 1]
    if (kind === 'VP8L') {
      const v = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24)
      return [(v & 0x3fff) + 1, ((v >>> 14) & 0x3fff) + 1]
    }
    if (kind === 'VP8 ') return [u16le(b, 26) & 0x3fff, u16le(b, 28) & 0x3fff]
    return null
  }
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2, orientation = 1
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue }
      const m = b[i + 1]
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7) || m === 0xff) { i += m === 0xff ? 1 : 2; continue }
      if (m === 0xe1) orientation = exifOrientation(b, i + 4, i + 2 + u16be(b, i + 2)) || orientation
      // SOF0~SOF15 (DHT·JPG·DAC 제외). EXIF 방향 5~8(옆으로 눕힘)이면 브라우저는 가로·세로를 바꿔 보여 준다
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        const w = u16be(b, i + 7), h = u16be(b, i + 5)
        return orientation >= 5 && orientation <= 8 ? [h, w] : [w, h]
      }
      i += 2 + u16be(b, i + 2)
    }
  }
  return null
}

// JPEG APP1(Exif) 안 첫 IFD 의 방향(0x0112) 값. 없거나 못 읽으면 0
function exifOrientation(b: Uint8Array, start: number, end: number): number {
  if (end > b.length || ascii(b, start, 6) !== 'Exif\0\0') return 0
  const t = start + 6
  const le = ascii(b, t, 2) === 'II'
  if (!le && ascii(b, t, 2) !== 'MM') return 0
  const r16 = (i: number) => (le ? u16le(b, i) : u16be(b, i))
  const r32 = (i: number) => (le ? (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16)) + b[i + 3] * 16777216 : u32be(b, i))
  const ifd = t + r32(t + 4)
  if (ifd + 2 > end) return 0
  const n = r16(ifd)
  for (let k = 0; k < n; k++) {
    const e = ifd + 2 + k * 12
    if (e + 12 > end) return 0
    if (r16(e) === 0x0112) return r16(e + 8)
  }
  return 0
}

// data URL 의 앞부분만 풀어 크기를 잰다(큰 움직이는 사진도 머리만 읽음). JPEG 는 EXIF 뒤에 크기가 있어 넉넉히
// 앞 4KB 부터 읽고, JPEG 처럼 크기가 뒤에 있으면 두 배씩 늘려 최대 256KB 까지만 본다(서버 계산 시간을 짧게)
export function dataUrlSize(dataUrl: string): [number, number] | null {
  const comma = dataUrl.indexOf(',')
  if (comma < 0) return null
  for (let n = 5464; ; n *= 2) {
    const chunk = dataUrl.substr(comma + 1, n)
    const b64 = /[^A-Za-z0-9+/=]/.test(chunk) ? chunk.replace(/[^A-Za-z0-9+/]/g, '') : chunk.replace(/=+$/, '')
    const bin = atob(b64.slice(0, b64.length - (b64.length % 4)))
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    const s = imageSize(bytes)
    if (s) return s[0] > 0 && s[1] > 0 ? s : null
    if (n >= 349528 || comma + 1 + n >= dataUrl.length) return null
  }
}

export function insightImgKeys(html: string): string[] {
  const keys = new Set<string>()
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const k = m[0].match(SRC_RE)?.[1]
    if (k) keys.add(k)
  }
  return [...keys]
}

// 크기를 아는 본문 사진에 width·height 를 붙인다. 이미 width 가 있는 사진은 그대로
export function addImgSizes(html: string, sizes: ImgSizes): string {
  return html.replace(/<img\b[^>]*>/gi, (tag) => {
    if (/\swidth\s*=/i.test(tag)) return tag
    const k = tag.match(SRC_RE)?.[1]
    const s = k && sizes[k]
    return s ? tag.replace(/^<img\b/i, `<img width="${s[0]}" height="${s[1]}"`) : tag
  })
}

// 본문에 나온 사진들의 크기. 모르는 사진만 한 번 재서 모아 둔다. 실패해도 글은 그대로 나가야 하므로 오류는 삼킨다
// store = 관리자 KV 읽기·쓰기(src/admin/store 의 kvGet·kvPut). 시험에서는 가짜를 넣는다
type Store = { get: (key: string) => Promise<string | null>; put: (key: string, value: string) => Promise<void> }
export async function getImgSizes(store: Store, keys: string[]): Promise<ImgSizes> {
  if (!keys.length) return {}
  let sizes: ImgSizes = {}
  try { sizes = JSON.parse((await store.get(SIZE_KEY)) || '{}') } catch { sizes = {} }
  const missing = keys.filter(k => !sizes[k])
  if (!missing.length) return sizes
  const found = await Promise.all(missing.map(async (k) => {
    try {
      const d = await store.get(`insight_img_${k}`)
      return [k, d ? dataUrlSize(d) : null] as const
    } catch { return [k, null] as const }
  }))
  let added = false
  for (const [k, s] of found) if (s) { sizes[k] = s; added = true }
  if (added) {
    try { await store.put(SIZE_KEY, JSON.stringify(sizes)) } catch { /* 다음에 다시 잰다 */ }
  }
  return sizes
}
