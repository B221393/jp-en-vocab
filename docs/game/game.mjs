import { buildRound } from './pairs.mjs'

const byId = id => document.getElementById(id)
const form = byId('settings')
const genre = byId('genre')
const level = byId('level')
const language = byId('language')
const start = byId('start')
const status = byId('status')
const board = byId('round')
const columns = { ja: byId('ja-cards'), en: byId('en-cards') }
const api = new URL('../api/v1/index.json', import.meta.url)
const decks = new Map()
const cache = new Map()
let difficulties
let selected
let pairs
let attempts
let buttons
let matched

async function fetchJson(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

function updateDifficultyOptions() {
  const counts = decks.get(genre.value).counts[language.value]
  for (const difficulty of difficulties) {
    const option = level.querySelector(`[value="${difficulty.id}"]`)
    const count = counts[difficulty.id]
    option.textContent = `${difficulty.label}（${count.toLocaleString('ja')}件）`
    option.disabled = count === 0
  }
  if (!level.value || level.selectedOptions[0].disabled) level.value = 'all'
}

function refreshSelection() {
  for (const [id, pair] of buttons) {
    pair.ja.setAttribute('aria-pressed', String(id === selected))
    pair.en.disabled = selected === undefined || matched.has(id)
  }
}

function markMatched(button) {
  button.disabled = true
  button.dataset.matched = ''
  const badge = document.createElement('span')
  badge.className = 'match-label'
  badge.textContent = '一致'
  badge.lang = 'ja'
  button.append(badge)
}

function chooseJapanese(id) {
  selected = selected === id ? undefined : id
  refreshSelection()
  if (selected === undefined) {
    status.textContent = '日本語を選んでください．'
  } else {
    status.textContent = `「${buttons.get(id).ja.textContent}」に対応する英語を選んでください．`
    columns.en.querySelector('button:enabled')?.focus()
  }
}

function chooseEnglish(id) {
  if (selected === undefined) return
  attempts++
  if (selected !== id) {
    status.textContent = '別のペアです．対応する英語をもう一度選んでください．'
    return
  }
  matched.add(id)
  const { ja, en } = buttons.get(id)
  markMatched(ja)
  markMatched(en)
  selected = undefined
  refreshSelection()
  const complete = matched.size === pairs
  status.textContent = complete
    ? `全${pairs}組クリアしました．選んだ回数は${attempts}回です．`
    : `${matched.size} / ${pairs}組一致しました．次の日本語を選んでください．`
  if (complete) start.focus()
  else columns.ja.querySelector('button:enabled')?.focus()
}

function showRound(round) {
  selected = undefined
  pairs = round.japanese.length
  attempts = 0
  buttons = new Map(round.japanese.map(entry => [entry.id, {}]))
  matched = new Set()
  for (const [code, entries] of [['ja', round.japanese], ['en', round.english]]) {
    columns[code].replaceChildren()
    for (const entry of entries) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'pair-card'
      button.lang = code
      button.textContent = entry[code]
      button.dataset.entry = entry.id
      button.addEventListener('click', () => {
        if (code === 'ja') chooseJapanese(entry.id)
        else chooseEnglish(entry.id)
      })
      buttons.get(entry.id)[code] = button
      columns[code].append(button)
    }
  }
  refreshSelection()
  board.hidden = false
  status.textContent = `0 / ${pairs}組．日本語を選んでください．`
  columns.ja.querySelector('button')?.focus()
}

form.addEventListener('submit', async event => {
  event.preventDefault()
  if (start.disabled) return
  const id = genre.value
  const selection = { level: level.value, language: language.value }
  for (const control of form.elements) control.disabled = true
  board.hidden = true
  status.textContent = '出題語を読み込み中です．'
  try {
    if (!cache.has(id)) cache.set(id, await fetchJson(new URL(decks.get(id).path, api)))
    const round = buildRound(cache.get(id).entries, selection)
    if (!round.japanese.length) {
      status.textContent = 'この条件で出題できる語がありません．難易度を変えてみてください．'
      return
    }
    showRound(round)
    start.textContent = '新しい問題を出す'
  } catch (error) {
    console.error(error)
    status.textContent = '出題語を読み込めませんでした．もう一度お試しください．'
  } finally {
    for (const control of form.elements) control.disabled = false
    if (board.hidden) start.focus()
  }
})

try {
  const catalog = await fetchJson(api)
  difficulties = catalog.difficulties
  for (const deck of catalog.decks) {
    decks.set(deck.id, deck)
    genre.add(new Option(deck.label, deck.id))
  }
  for (const difficulty of difficulties) level.add(new Option(difficulty.label, difficulty.id))
  level.add(new Option('すべて', 'all'))
  const requestedGenre = new URLSearchParams(location.search).get('genre')
  if (decks.has(requestedGenre)) genre.value = requestedGenre
  updateDifficultyOptions()
  genre.addEventListener('change', updateDifficultyOptions)
  language.addEventListener('change', updateDifficultyOptions)
  for (const control of form.elements) control.disabled = false
  status.textContent = 'ジャンルと難易度を選んで始めてください．'
} catch (error) {
  console.error(error)
  status.textContent = 'ジャンル一覧を読み込めませんでした．ページを再読み込みしてください．'
}
