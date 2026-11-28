import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { classifyCards, countDifficulties, DIFFICULTIES } from '../docs/study.mjs'

const docs = new URL('../docs/', import.meta.url)
const target = new URL('api/v1/', docs)
const readJson = async path => JSON.parse(await readFile(new URL(path, docs), 'utf8'))
const difficultyIds = ['beginner', 'intermediate', 'advanced', 'unclassified']
const labels = {
  general: '総合', food: '食・料理', sports: 'スポーツ', music: '音楽',
  arts: '美術・写真', language: 'ことば・文法', games: 'ゲーム・遊び', it: 'IT・通信',
  science: '理工', medical: '医療', business: 'ビジネス・経済', law: '法律',
}
const sources = {
  dictionary: 'https://www.edrdg.org/wiki/JMdict-EDICT_Dictionary_Project.html',
  frequency: 'https://pypi.org/project/wordfreq/3.1.1/',
  cefr: 'https://www.cefr-j.org/download_eng.html',
  notes: 'https://github.com/B221393/jp-en-vocab/blob/main/docs/DATA.md',
}

const [source, cefr] = await Promise.all([readJson('vocab.json'), readJson('cefr-j-matches.json')])
const builds = new Map()
const decks = []
for (const [id, label] of Object.entries(labels)) {
  const deck = id === 'general' ? source : await readJson(`genres/${id}.json`)
  const cards = classifyCards(deck.cards, id === 'general' ? cefr.levelsByEntryId : undefined)
  const path = `decks/${id}.json`
  const counts = Object.fromEntries(['ja', 'en'].map((language, side) => [
    language,
    Object.fromEntries(countDifficulties(cards, side).map((count, i) => [difficultyIds[i], count])),
  ]))
  decks.push({ id, label, path, count: cards.length, counts })
  const entries = cards.map(card => ({
    id: card.id,
    ja: card.ja,
    reading: card.kana,
    en: card.en,
    meanings: card.senses,
    difficulty: { ja: difficultyIds[card.levels[0]], en: difficultyIds[card.levels[1]] },
    ...(card.cefr ? { cefr: card.cefr } : {}),
  }))
  builds.set(path, { version: 1, id, snapshot: source.snapshot, license: source.license, sources, entries })
}

builds.set('index.json', {
  version: 1,
  snapshot: source.snapshot,
  license: source.license,
  sources,
  attribution: [...source.attribution, cefr.citation],
  difficulties: DIFFICULTIES.map((label, i) => ({ id: difficultyIds[i], label })),
  decks,
})

const check = process.argv.includes('--check')
if (!check) await mkdir(new URL('decks/', target), { recursive: true })
for (const [path, data] of builds) {
  const file = new URL(path, target)
  const json = JSON.stringify(data) + '\n'
  if (!check) await writeFile(file, json, 'utf8')
  else if (await readFile(file, 'utf8') !== json) throw new Error(`Public API file is stale: ${path}`)
}
console.log(`${decks.length} public vocabulary decks ${check ? 'verified' : 'written'}`)
