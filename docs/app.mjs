import { indexCards, nextReview, reviewQueue, search } from './study.mjs'

const byId = id => document.getElementById(id)
const direction = byId('direction')
const level = byId('level')
const query = byId('query')
const list = byId('results')
const more = byId('more')
const start = byId('start')
const reveal = byId('reveal')
const STORAGE_KEY = 'jp-en-vocab-progress-v1'
const PAGE = 12
let data, indexed, matches, shown, session
let progress = [{}, {}]

function side() { return Number(direction.value) }
function levelName(card) { return data.labels[card.levels[side()]] }

function showResults(reset = true) {
  if (reset) {
    matches = search(indexed, query.value, side(), level.value)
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
  const selected = level.value
  level.replaceChildren(new Option(`すべて（${data.cards.length.toLocaleString('ja')}件）`, 'all'))
  for (const [index, label] of data.labels.entries()) {
    level.add(new Option(`${label}（${data.counts[side()][index].toLocaleString('ja')}件）`, index))
  }
  level.value = selected
}

function resetReview() {
  session = null
  byId('card').hidden = true
  start.hidden = false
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
  const { id } = session.cards[session.index]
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
  if (data) showResults()
})
more.addEventListener('click', () => showResults(false))
direction.addEventListener('change', () => {
  refreshLevels()
  showResults()
  resetReview()
})
level.addEventListener('change', () => {
  showResults()
  resetReview()
})
start.addEventListener('click', () => {
  const current = side()
  session = {
    cards: reviewQueue(data.cards, progress[current], current, level.value, Date.now()),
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

try {
  const response = await fetch(new URL('vocab.json', import.meta.url))
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const dictionary = await response.json()
  indexed = indexCards(dictionary.cards)
  data = dictionary
  refreshLevels()
  showResults()
  for (const control of [direction, level, query, byId('search'), start]) control.disabled = false
} catch (error) {
  console.error(error)
  byId('results-status').textContent = '辞書を読み込めませんでした．ページを再読み込みしてください．'
}
