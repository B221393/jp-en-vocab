const DAY = 86_400_000
const INTERVALS = [1, 3, 7, 14, 30]

export function normalize(text) {
  return text.normalize('NFKC').toLowerCase().trim().replace(/[ァ-ヶ]/g,
    kana => String.fromCharCode(kana.charCodeAt(0) - 0x60))
}

export function indexCards(cards) {
  return cards.map(card => {
    const glosses = card.senses.flat().map(normalize)
    const withoutInfinitiveMarker = glosses.filter(text => text.startsWith('to ')).map(text => text.slice(3))
    return {
      card,
      terms: [card.ja, card.kana, ...card.aliases].map(normalize).concat(glosses, withoutInfinitiveMarker),
    }
  })
}

export function search(cards, query, side, level) {
  const term = normalize(query)
  const exact = [], prefix = [], partial = []
  for (const { card, terms } of cards) {
    if (level !== 'all' && card.levels[side] !== Number(level)) continue
    if (terms.includes(term)) exact.push(card)
    else if (terms.some(value => value.startsWith(term))) prefix.push(card)
    else if (terms.some(value => value.includes(term))) partial.push(card)
  }
  return exact.concat(prefix, partial)
}

export function nextReview(previous, remembered, now) {
  if (!remembered) return { step: 0, due: now + 10 * 60_000 }
  const step = Math.min((previous?.step ?? 0) + 1, INTERVALS.length)
  return { step, due: now + INTERVALS[step - 1] * DAY }
}

export function reviewQueue(cards, records, side, level, now, size = 10) {
  const due = [], unseen = []
  for (const card of cards) {
    if (level !== 'all' && card.levels[side] !== Number(level)) continue
    const record = records[card.id]
    if (!record) unseen.push(card)
    else if (record.due <= now) due.push(card)
  }
  due.sort((a, b) => records[a.id].due - records[b.id].due)
  if (side === 1) unseen.sort((a, b) => (b.scores[1] ?? 0) - (a.scores[1] ?? 0))
  return due.concat(unseen).slice(0, size)
}
