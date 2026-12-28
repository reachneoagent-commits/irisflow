// Accepts a bare code or a full meeting link, even pasted inside other text
// ("Join here: https://iris.sdcloud.uk/s/abc-defg-hij thanks"), with stray spaces,
// capitals, a trailing slash/query, or a code typed without dashes (abcdefghij).
export function parseCode(v) {
  const s = String(v ?? '').trim().toLowerCase()
  // 1. a link: take what follows /s/ or /r/
  const link = s.match(/\/(?:s|r)\/([a-z0-9]+(?:-[a-z0-9]+)+)/)
  if (link) return link[1]
  // 2. a code-shaped token anywhere in the text (abc-defg-hij)
  const tok = s.match(/(?:^|[^a-z0-9-])([a-z0-9]{2,}(?:-[a-z0-9]{2,})+)(?![a-z0-9-])/)
  if (tok) return tok[1]
  // 3. ten letters/digits with no dashes: add them back as 3-4-3
  const plain = s.replace(/[^a-z0-9]/g, '')
  if (/^[a-z0-9]{10}$/.test(plain)) return `${plain.slice(0, 3)}-${plain.slice(3, 7)}-${plain.slice(7)}`
  return s.split(/[?#]/)[0].replace(/\/+$/, '').replace(/[^a-z0-9-]/g, '')
}
