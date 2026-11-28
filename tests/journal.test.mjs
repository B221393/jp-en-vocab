import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildRound } from '../docs/game/pairs.mjs'
import {
  changeMistakes, dailyRound, listMistakes, localDay, newJournal, rememberDaily, reviewRound,
} from '../docs/game/journal.mjs'

const word = { id: 7, ja: '茶', en: 'tea', meanings: [['tea']], difficulty: { ja: 'beginner', en: 'beginner' } }
const other = { id: 8, ja: '水', en: 'water', meanings: [['water']], difficulty: { ja: 'beginner', en: 'beginner' } }

test('the first daily word is kept across genres and days are recorded separately', () => {
  const journal = newJournal()
  const day = localDay(new Date(2026, 10, 28, 0, 1))
  assert.equal(day, '2026-11-28')
  assert.ok(rememberDaily(journal, day, 'food', word))
  assert.equal(rememberDaily(journal, day, 'general', other), false)
  assert.deepEqual(journal.daily[day], { genre: 'food', id: 7, ja: '茶', en: 'tea' })
  assert.ok(rememberDaily(journal, '2026-11-29', 'general', other))
})

test('frequently missed words come first and are resolved by repeat recall', () => {
  const journal = newJournal()
  changeMistakes(journal, 'food', word, 1, 100)
  changeMistakes(journal, 'food', other, 1, 200)
  changeMistakes(journal, 'food', word, 1, 300)
  changeMistakes(journal, 'general', word, 1, 400)
  assert.deepEqual(listMistakes(journal, 'food').map(item => [item.id, item.count]), [[7, 2], [8, 1]])
  changeMistakes(journal, 'food', word, -1)
  changeMistakes(journal, 'food', word, -1)
  assert.deepEqual(listMistakes(journal, 'food').map(item => item.id), [8])
  assert.equal(listMistakes(journal, 'general').length, 1)
})

test('the daily challenge is repeatable and its correct answer is among the options', () => {
  const select = { language: 'en', level: 'beginner' }
  const key = '2026-11-28:food:beginner:en'
  const first = dailyRound([word, other], select, key)
  assert.equal(first.japanese.length, 1)
  assert.equal(first.english.length, 2)
  assert.ok(first.english.includes(first.japanese[0]))
  assert.deepEqual(dailyRound([word, other], select, key), first)
})

test('a single weak word has another answer option without adding a review target', () => {
  const selection = { language: 'ja', level: 'beginner' }
  const round = reviewRound([word, other], [{ id: 7 }], selection)
  assert.deepEqual(round.japanese, [word])
  assert.deepEqual(new Set(round.english), new Set([word, other]))
  assert.equal(reviewRound([word, other], [], selection).japanese.length, 0)
})

const many = Array.from({ length: 12 }, (_, index) => ({
  id: index, ja: `語${index}`, en: `word${index}`, meanings: [[`word${index}`]],
  difficulty: { ja: 'beginner', en: 'beginner' },
}))

test('a round asks for ten pairs while the daily word keeps four options', () => {
  const ten = buildRound(many, { level: 'beginner', language: 'en', size: 10 })
  assert.equal(ten.japanese.length, 10)
  assert.equal(ten.english.length, 10)
  assert.equal(buildRound(many, { level: 'beginner', language: 'en' }).japanese.length, 4)
  const daily = dailyRound(many, { level: 'beginner', language: 'en', size: 10 }, '2026-11-28')
  assert.equal(daily.japanese.length, 1)
  assert.equal(daily.english.length, 4)
})

test('a review round keeps the review targets but offers ten options', () => {
  const round = reviewRound(many, [{ id: 0 }], { level: 'beginner', language: 'en', size: 10 })
  assert.deepEqual(round.japanese.map(entry => entry.id), [0])
  assert.equal(round.english.length, 10)
})
