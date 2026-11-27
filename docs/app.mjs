import { classifyCards, countDifficulties, DIFFICULTIES, indexCards, nextReview, reviewKey, reviewQueue, search } from './study.mjs'

const byId = id => document.getElementById(id)
const genre = byId('genre')
const direction = byId('direction')
const levels = byId('levels')
const query = byId('query')
const list = byId('results')
const more = byId('more')
const start = byId('start')
const reveal = byId('reveal')
const STORAGE_KEY = 'jp-en-vocab-progress-v1'
const PAGE = 12
const deckRequests = new Map()
let loadVersion = 0
let cards, indexed, matches, shown, session
let progress = [{}, {}]

function side() { return Number(direction.value) }
function selectedLevel() { return levels.querySelector(':checked').value }

function levelName(card) {
  const index = card.levels[side()]
  const label = DIFFICULTIES[index]
  if (side() === 1 && card.cefr) return `${label} · CEFR-J ${card.cefr}`
  return index === 3 ? label : `${label} · 頻度目安`
}

function showResults(reset = true) {
  if (reset) {
    matches = search(indexed, query.value, side(), selectedLevel())
    shown = 0
    list.replaceChildren()
  }
  const page = matches.slice(shown, shown + PAGE)
  for (const card of page) {
    const item = document.createElement('li')
    const heading = document.createElement('strong')
    heading.textContent = card.ja
    const meta = document.createElement('small')
    meta.textContent = `　${card.kana} ／ ${levelName(card)}`
    const definition = document.createElement('p')
    definition.lang = 'en'
    definition.textContent = card.senses.map(forms => forms.join(', ')).join(' / ')
    item.append(heading, meta, definition)
    list.append(item)
  }
  shown += page.length
  more.hidden = shown >= matches.length
  byId('results-status').textContent = matches.length
    ? `${matches.length.toLocaleString('ja')}件中 ${shown}件を表示`
    : '該当する語彙がありません．'
}

function refreshLevels() {
  for (const [index, count] of countDifficulties(cards, side()).entries()) {
    byId(`count-${index}`).textContent = `${count.toLocaleString('ja')}件`
  }
  byId('count-all').textContent = `${cards.length.toLocaleString('ja')}件`
  byId('level-note').textContent = side() === 0
    ? '日本語は見出し語の頻度を難易度の目安にしています．'
    : '英語は出題語に一致するCEFR-Jを優先し，残りは頻度を目安にしています．'
}

async function fetchJson(name) {
  const response = await fetch(new URL(name, import.meta.url))
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${name}`)
  return response.json()
}

async function loadDeck(name) {
  if (name === 'general') {
    const [dictionary, levels] = await Promise.all([
      fetchJson('vocab.json'), fetchJson('cefr-j-matches.json'),
    ])
    return classifyCards(dictionary.cards, levels.levelsByEntryId)
  }
  const deck = await fetchJson(`genres/${name}.json`)
  return classifyCards(deck.cards.map(card => ({ ...card, reviewKey: `${name}:${card.id}` })))
}

async function activateGenre() {
  const name = genre.value
  const request = ++loadVersion
  const controls = [direction, levels, query, byId('search'), start]
  for (const control of controls) control.disabled = true
  cards = undefined
  resetReview()
  list.replaceChildren()
  more.hidden = true
  for (const key of [0, 1, 2, 3, 'all']) byId(`count-${key}`).textContent = ''
  byId('level-note').textContent = ''
  byId('results-status').textContent = '辞書を読み込み中です．'

  if (!deckRequests.has(name)) {
    deckRequests.set(name, loadDeck(name).catch(error => {
      deckRequests.delete(name)
      throw error
    }))
  }
  try {
    const next = await deckRequests.get(name)
    if (request !== loadVersion) return
    cards = next
    indexed = indexCards(cards)
    query.placeholder = name === 'it' ? 'API，クラウド，server' : '見出し語・読み・英訳'
    refreshLevels()
    showResults()
    for (const control of controls) control.disabled = false
  } catch (error) {
    if (request !== loadVersion) return
    console.error(error)
    byId('results-status').textContent = 'このジャンルを読み込めませんでした．別のジャンルを選ぶか，再読み込みしてください．'
  }
}

function resetReview() {
  session = null
  byId('card').hidden = true
  start.hidden = false
  const selected = selectedLevel()
  start.textContent = selected === 'all' ? '全難易度から復習' : `${DIFFICULTIES[selected]}を復習`
  byId('review-status').textContent = '答えを見て，思い出せたかを記録します．'
}

function displayCard() {
  const card = session.cards[session.index]
  if (!card) {
    const count = session.index
    resetReview()
    byId('review-status').textContent = count
      ? `${count}枚の復習が終わりました．` : 'この条件で今すぐ復習できるカードはありません．'
    start.focus()
    return
  }
  start.hidden = true
  byId('card').hidden = false
  reveal.hidden = false
  byId('answer').hidden = true
  byId('ratings').hidden = true
  byId('review-status').textContent = `${session.index + 1} / ${session.cards.length}枚`
  const prompt = byId('prompt')
  prompt.lang = session.side === 0 ? 'ja' : 'en'
  prompt.textContent = session.side === 0 ? card.ja : card.en
  reveal.focus()
}

function showAnswer() {
  if (!session || reveal.hidden) return
  const card = session.cards[session.index]
  byId('answer-title').textContent = card.ja
  byId('answer-reading').textContent = card.kana
  const senses = byId('answer-senses')
  senses.replaceChildren()
  for (const definition of card.senses) {
    const item = document.createElement('li')
    item.lang = 'en'
    item.textContent = definition.join(', ')
    senses.append(item)
  }
  reveal.hidden = true
  byId('answer').hidden = false
  byId('ratings').hidden = false
  byId('again').focus()
}

function rate(remembered) {
  if (!session || byId('ratings').hidden) return
  const id = reviewKey(session.cards[session.index])
  const records = progress[session.side]
  records[id] = nextReview(records[id], remembered, Date.now())
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
  } catch {
    byId('storage-status').hidden = false
  }
  session.index += 1
  displayCard()
}

byId('lookup').addEventListener('submit', event => {
  event.preventDefault()
  if (cards) showResults()
})
more.addEventListener('click', () => showResults(false))
function updateFilterUrl() {
  const url = new URL(location.href)
  if (genre.value === 'general') url.searchParams.delete('genre')
  else url.searchParams.set('genre', genre.value)
  if (selectedLevel() === '0') url.searchParams.delete('level')
  else url.searchParams.set('level', selectedLevel())
  history.replaceState(null, '', url)
}
genre.addEventListener('change', () => {
  updateFilterUrl()
  void activateGenre()
})
direction.addEventListener('change', () => {
  refreshLevels()
  showResults()
  resetReview()
})
levels.addEventListener('change', () => {
  updateFilterUrl()
  showResults()
  resetReview()
})
start.addEventListener('click', () => {
  const current = side()
  session = {
    cards: reviewQueue(cards, progress[current], current, selectedLevel(), Date.now()),
    side: current,
    index: 0,
  }
  displayCard()
})
reveal.addEventListener('click', showAnswer)
byId('again').addEventListener('click', () => rate(false))
byId('remember').addEventListener('click', () => rate(true))

try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
  if (Array.isArray(saved) && saved.length === 2 && saved.every(item => item && typeof item === 'object')) {
    progress = saved
  }
} catch {
  byId('storage-status').hidden = false
}

const filters = new URLSearchParams(location.search)
const initialGenre = filters.get('genre')
if (Array.from(genre.options).some(option => option.value === initialGenre)) {
  genre.value = initialGenre
}
const initialLevel = filters.get('level')
for (const option of levels.querySelectorAll('input[name="difficulty"]')) {
  if (option.value === initialLevel) option.checked = true
}
void activateGenre()
