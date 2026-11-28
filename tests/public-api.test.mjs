import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { buildRound } from '../docs/game/pairs.mjs'

const catalogUrl = new URL('../docs/api/v1/index.json', import.meta.url)
const catalog = JSON.parse(readFileSync(catalogUrl))

test('each public deck matches the catalog and offers playable difficulty selections', () => {
  assert.equal(catalog.version, 1)
  assert.equal(catalog.decks.length, 12)
  assert.ok(catalog.attribution.some(line => line.includes('EDRDG')))
  for (const descriptor of catalog.decks) {
    const deck = JSON.parse(readFileSync(new URL(descriptor.path, catalogUrl)))
    assert.equal(deck.version, catalog.version)
    assert.equal(deck.id, descriptor.id)
    assert.equal(deck.entries.length, descriptor.count)
    assert.equal(new Set(deck.entries.map(entry => entry.id)).size, descriptor.count)
    assert.ok(deck.entries.every(entry => entry.meanings.flat().includes(entry.en)))
    for (const language of ['ja', 'en']) {
      const counts = Object.fromEntries(catalog.difficulties.map(({ id }) => [id, 0]))
      for (const entry of deck.entries) counts[entry.difficulty[language]]++
      assert.deepEqual(counts, descriptor.counts[language])
      for (const { id: level } of catalog.difficulties) {
        const round = buildRound(deck.entries, { language, level, random: () => 0.9 })
        assert.ok(round.japanese.length <= Math.min(4, counts[level]))
        assert.equal(round.japanese.length > 0, counts[level] > 0, `${deck.id} ${language} ${level}`)
        assert.ok(round.japanese.every(entry => entry.difficulty[language] === level))
        assert.deepEqual(new Set(round.english), new Set(round.japanese))
      }
    }
  }
})

test('a round excludes another valid translation and uses the selected language level', () => {
  const entry = (id, ja, en, meanings, difficulty = 'beginner') => ({
    id, ja, en, meanings: [meanings], difficulty: { ja: 'advanced', en: difficulty },
  })
  const vocabulary = [
    entry(1, '紅茶', 'black tea', ['black tea', 'tea']),
    entry(2, '茶', 'tea', ['tea']),
    entry(3, '湯', 'hot water', ['hot water']),
    entry(4, '氷', 'ice', ['ice']),
    entry(5, '湯気', 'steam', ['steam'], 'intermediate'),
  ]
  const round = buildRound(vocabulary, { level: 'beginner', language: 'en', random: () => 0.999 })
  assert.deepEqual(round.japanese.map(item => item.id), [1, 3, 4])
  assert.equal(buildRound(vocabulary, { level: 'beginner', language: 'ja' }).japanese.length, 0)
})
