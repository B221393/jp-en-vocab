import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { classifyCards, countDifficulties, indexCards, nextReview, reviewQueue, search } from '../docs/study.mjs'

const data = JSON.parse(readFileSync(new URL('../docs/vocab.json', import.meta.url)))
const cards = data.cards
const index = indexCards(cards)
const cefr = JSON.parse(readFileSync(new URL('../docs/cefr-j-matches.json', import.meta.url))).levelsByEntryId

test('30,000 unique entries with complete directional frequency counts', () => {
  assert.equal(cards.length, 30_000)
  assert.equal(new Set(cards.map(card => card.id)).size, 30_000)
  for (const side of [0, 1]) {
    const counts = data.labels.map(() => 0)
    for (const card of cards) {
      assert.ok(card.ja && card.kana && card.en && card.senses.flat().includes(card.en))
      counts[card.levels[side]]++
    }
    assert.deepEqual(counts, data.counts[side])
  }
})

test('search prioritizes exact matches and respects the selected frequency axis', () => {
  assert.equal(search(index, '食べる', 0, 'all')[0].ja, '食べる')
  assert.equal(search(index, 'タベル', 0, 'all')[0].ja, '食べる')
  assert.equal(search(index, 'ＥＡＴ', 1, 'all')[0].ja, '食べる')
  const hits = search(index, 'eat', 1, '0')
  assert.ok(hits.length > 0)
  assert.ok(hits.every(card => card.levels[1] === 0))
})

test('review chooses due cards first and keeps the other language scale independent', () => {
  const pair = [
    { id: 1, levels: [0, 2], scores: [5, 3] },
    { id: 2, levels: [0, 1], scores: [5, 4] },
    { id: 3, levels: [1, 0], scores: [4, 5] },
  ]
  const now = 1_000_000
  const records = { 2: nextReview(null, false, 0), 3: nextReview(null, true, now) }
  assert.deepEqual(reviewQueue(pair, records, 0, 'all', now).map(card => card.id), [2, 1])
  assert.deepEqual(reviewQueue(pair, {}, 1, '0', now).map(card => card.id), [3])
  assert.equal(nextReview({ step: 5 }, true, now).due, now + 30 * 86_400_000)
  assert.equal(nextReview({ step: 3 }, false, now).step, 0)
})

test('difficulty follows CEFR-J when matched, otherwise uses frequency', () => {
  assert.equal(Object.keys(cefr).length, 9_421)
  const classified = classifyCards(cards, cefr)
  assert.deepEqual(countDifficulties(classified, 0), [1027, 5717, 20261, 2995])
  assert.deepEqual(countDifficulties(classified, 1), [5402, 4921, 8772, 10905])
  const eat = classified.find(card => card.ja === '食べる')
  assert.deepEqual([eat.cefr, ...eat.levels], ['A1', 1, 0])
  assert.equal(search(indexCards([eat]), 'eat', 0, '0').length, 0)
  assert.deepEqual(reviewQueue([eat], {}, 1, '0', 0), [eat])
  const [fallback] = classifyCards([{ id: -1, scores: [2.4, null] }], {})
  assert.deepEqual(fallback.levels, [2, 3])
})
