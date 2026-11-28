import { buildRound } from './pairs.mjs'
import { changeMistakes, dailyRound, JOURNAL_KEY, listMistakes, localDay, newJournal, rememberDaily, reviewRound } from './journal.mjs'

const byId = id => document.getElementById(id)
const form = byId('settings')
const mode = byId('mode')
const direction = byId('direction')
const genre = byId('genre')
const level = byId('level')
const language = byId('language')
const count = byId('count')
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
let active
let targets
let journal = newJournal()
const motion = matchMedia('(prefers-reduced-motion: no-preference)')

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

function readJournal() {
  try {
    const saved = JSON.parse(localStorage.getItem(JOURNAL_KEY))
    if (saved?.daily && saved?.mistakes) journal = saved
  } catch {
    byId('storage-status').hidden = false
  }
  return journal
}

function updateJournal(change) {
  change(readJournal())
  try {
    localStorage.setItem(JOURNAL_KEY, JSON.stringify(journal))
  } catch {
    byId('storage-status').hidden = false
  }
  showJournal()
}

function renderRows(id, rows) {
  const list = byId(id)
  list.replaceChildren()
  for (const [label, word] of rows) {
    const row = document.createElement('li')
    const translation = document.createElement('span')
    translation.lang = 'en'
    translation.textContent = word.en
    row.append(`${label}${word.ja} ／ `, translation)
    list.append(row)
  }
}

function showJournal() {
  const today = journal.daily[localDay()]
  byId('daily-status').textContent = today
    ? `記録済み　${today.ja} ／ ${today.en}` : '今日の記録はありません．'
  const days = Object.entries(journal.daily).sort(([a], [b]) => b.localeCompare(a))
  renderRows('daily-history', days.map(([day, word]) => [`${day}　`, word]))
  byId('daily-history').parentElement.hidden = !days.length
  const mistakes = listMistakes(journal, genre.value)
  byId('weak-status').textContent = mistakes.length
    ? `このジャンルで${mistakes.length}語を復習できます．` : 'このジャンルの苦手な語はありません．'
  renderRows('weak-history', mistakes.map(word => [`復習あと${word.count}回　`, word]))
}

function updateStartLabel() {
  start.textContent = { daily: '今日の1語を出す', normal: '新しい問題を出す', weak: '苦手な語を出す' }[mode.value]
}

function sides() {
  return direction.value === 'en-ja'
    ? { prompt: 'en', answer: 'ja' }
    : { prompt: 'ja', answer: 'en' }
}

function label(code) {
  return code === 'ja' ? '日本語' : '英語'
}

function refreshSelection() {
  const { prompt, answer } = sides()
  for (const [id, pair] of buttons) {
    pair.ja?.setAttribute('aria-pressed', String(prompt === 'ja' && id === selected))
    pair.en?.setAttribute('aria-pressed', String(prompt === 'en' && id === selected))
    pair[answer].disabled = matched.has(id)
    pair.ja?.removeAttribute('data-wrong')
    pair.en?.removeAttribute('data-wrong')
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

function choosePrompt(id) {
  const { prompt, answer } = sides()
  selected = selected === id ? undefined : id
  refreshSelection()
  if (selected === undefined) {
    status.textContent = `${label(prompt)}を選んでください．`
  } else {
    status.textContent = `「${buttons.get(id)[prompt].textContent}」に対応する${label(answer)}を選んでください．`
    columns[answer].querySelector('button:enabled')?.focus()
  }
}

function chooseAnswer(id) {
  const { prompt, answer } = sides()
  if (selected === undefined) {
    status.textContent = matched.size === pairs
      ? '全部そろいました．「新しい問題を出す」を押してください．'
      : `先に${label(prompt)}を選んでください．`
    return
  }
  attempts++
  const target = targets.get(selected)
  if (selected !== id) {
    active.missed.add(selected)
    updateJournal(state => changeMistakes(state, active.genre, target, 1))
    refreshSelection()
    const wrong = buttons.get(id)[answer]
    wrong.dataset.wrong = ''
    if (motion.matches) {
      for (const animation of wrong.getAnimations?.() ?? []) animation.cancel()
      wrong.animate?.([
        { transform: 'translateX(0)' }, { transform: 'translateX(-3px)' },
        { transform: 'translateX(3px)' }, { transform: 'translateX(0)' },
      ], { duration: 180 })
    }
    status.textContent = `別のペアです．対応する${label(answer)}をもう一度選んでください．`
    return
  }
  matched.add(id)
  const { ja, en } = buttons.get(id)
  markMatched(ja)
  markMatched(en)
  selected = undefined
  refreshSelection()
  const complete = matched.size === pairs
  if (active.mode === 'daily') {
    let recorded
    updateJournal(state => { recorded = rememberDaily(state, localDay(), active.genre, target) })
    status.textContent = recorded ? '今日の1語を記録しました．' : '今日はすでに1語を記録しています．'
  } else {
    if (active.mode === 'weak' && !active.missed.has(target.id)) {
      updateJournal(state => changeMistakes(state, active.genre, target, -1))
    }
    status.textContent = complete
      ? `全${pairs}組クリアしました．選んだ回数は${attempts}回です．`
      : `${matched.size} / ${pairs}組一致しました．次の${label(prompt)}を選んでください．`
  }
  if (complete) start.focus()
  else columns[prompt].querySelector('button:enabled')?.focus()
}

function showRound(round, configuration) {
  active = { ...configuration, missed: new Set() }
  targets = new Map(round.japanese.map(entry => [entry.id, entry]))
  selected = undefined
  pairs = round.japanese.length
  attempts = 0
  buttons = new Map(round.english.map(entry => [entry.id, {}]))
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
        if (code === sides().prompt) choosePrompt(entry.id)
        else chooseAnswer(entry.id)
      })
      buttons.get(entry.id)[code] = button
      columns[code].append(button)
    }
  }
  const { prompt, answer } = sides()
  board.append(columns[prompt].parentElement, columns[answer].parentElement)
  refreshSelection()
  board.hidden = false
  status.textContent = `0 / ${pairs}組．${label(prompt)}を選んでください．`
  columns[prompt].querySelector('button')?.focus()
}

function makeRound(entries, selection, configuration) {
  if (configuration.mode === 'daily') {
    return dailyRound(entries, selection, `${localDay()}:${configuration.genre}:${selection.level}:${selection.language}`)
  }
  if (configuration.mode === 'weak') {
    return reviewRound(entries, listMistakes(readJournal(), configuration.genre), selection)
  }
  return buildRound(entries, selection)
}

form.addEventListener('submit', async event => {
  event.preventDefault()
  if (start.disabled) return
  const id = genre.value
  const configuration = { genre: id, mode: mode.value }
  const selection = { level: level.value, language: language.value, size: Number(count.value) }
  for (const control of form.elements) control.disabled = true
  board.hidden = true
  status.textContent = '出題語を読み込み中です．'
  try {
    if (configuration.mode === 'daily' && readJournal().daily[localDay()]) {
      showJournal()
      status.textContent = '今日の1語は記録済みです．'
      return
    }
    if (!cache.has(id)) cache.set(id, await fetchJson(new URL(decks.get(id).path, api)))
    const round = makeRound(cache.get(id).entries, selection, configuration)
    if (!round.japanese.length) {
      status.textContent = configuration.mode === 'weak'
        ? '選んだジャンル・難易度に復習する語がありません．'
        : 'この条件で出題できる語がありません．難易度を変えてみてください．'
      return
    }
    showRound(round, configuration)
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
  updateStartLabel()
  readJournal()
  showJournal()
  genre.addEventListener('change', () => {
    updateDifficultyOptions()
    showJournal()
  })
  language.addEventListener('change', updateDifficultyOptions)
  mode.addEventListener('change', updateStartLabel)
  direction.addEventListener('change', () => {
    if (board.hidden) return
    selected = undefined
    const { prompt, answer } = sides()
    board.append(columns[prompt].parentElement, columns[answer].parentElement)
    refreshSelection()
    status.textContent = matched.size === pairs
      ? `全${pairs}組クリアしました．「新しい問題を出す」を押してください．`
      : `${matched.size} / ${pairs}組．${label(prompt)}を選んでください．`
    columns[prompt].querySelector('button:enabled')?.focus()
  })
  window.addEventListener('storage', event => {
    if (event.key !== JOURNAL_KEY) return
    journal = newJournal()
    readJournal()
    showJournal()
  })
  for (const control of form.elements) control.disabled = false
  status.textContent = 'ジャンルと難易度を選んで始めてください．'
} catch (error) {
  console.error(error)
  status.textContent = 'ジャンル一覧を読み込めませんでした．ページを再読み込みしてください．'
}
