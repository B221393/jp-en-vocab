import { buildRound } from './pairs.mjs'

export const JOURNAL_KEY = 'vocabulary-pairs-journal-v1'

export function newJournal() {
  return { daily: {}, mistakes: {} }
}

export function localDay(date = new Date()) {
  return [
    date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

export function rememberDaily(journal, day, genre, { id, ja, en }) {
  if (Object.hasOwn(journal.daily, day)) return false
  journal.daily[day] = { genre, id, ja, en }
  return true
}

export function changeMistakes(journal, genre, { id, ja, en }, change, now = Date.now()) {
  const key = `${genre}:${id}`
  const previous = journal.mistakes[key]
  const count = (previous?.count ?? 0) + change
  if (count <= 0) delete journal.mistakes[key]
  else journal.mistakes[key] = { genre, id, ja, en, count, last: change > 0 ? now : previous.last }
}

export function listMistakes(journal, genre) {
  return Object.values(journal.mistakes)
    .filter(item => item.genre === genre)
    .sort((a, b) => b.count - a.count || b.last - a.last)
}

export function dailyRound(entries, selection, dayKey) {
  let seed = 2166136261
  for (const character of dayKey) seed = Math.imul(seed ^ character.charCodeAt(0), 16777619)
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  }
  const round = buildRound(entries, { ...selection, size: 4, random })
  return { japanese: round.japanese.slice(0, 1), english: round.english }
}

export function reviewRound(entries, mistakes, selection) {
  const byId = new Map(entries.map(entry => [entry.id, entry]))
  const review = mistakes.map(item => byId.get(item.id)).filter(Boolean)
  const targets = buildRound(review, { ...selection, ordered: true })
  if (!targets.japanese.length || targets.japanese.length === (selection.size ?? 4)) return targets

  const reviewed = new Set(targets.japanese.map(entry => entry.id))
  const pool = targets.japanese.concat(entries.filter(entry => !reviewed.has(entry.id)))
  const options = buildRound(pool, { ...selection, ordered: true })
  return { japanese: targets.japanese, english: options.english }
}
