function normalize(text) {
  return text.normalize('NFKC').trim().toLowerCase().replace(/^to /, '')
}

function shuffled(items, random) {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const item = copy[i]
    copy[i] = copy[j]
    copy[j] = item
  }
  return copy
}

export function buildRound(entries, { level, language, size = 4, random = Math.random, ordered = false }) {
  const eligible = entries.filter(entry => (
    level === 'all' || entry.difficulty[language] === level
  ))
  const candidates = ordered ? eligible : shuffled(eligible, random)
  const selected = []
  for (const entry of candidates) {
    const ja = normalize(entry.ja)
    const en = normalize(entry.en)
    const meanings = new Set(entry.meanings.flat().map(normalize))
    if (selected.some(other => other.ja === ja || other.en === en
      || other.meanings.has(en) || meanings.has(other.en))) continue

    selected.push({ entry, ja, en, meanings })
    if (selected.length === size) break
  }
  const japanese = selected.map(item => item.entry)
  return { japanese, english: shuffled(japanese, random) }
}
