import { classifyCards, countDifficulties, DIFFICULTIES, indexCards, nextReview, reviewQueue, search } from './study.mjs'

const byId = id => document.getElementById(id)
const direction = byId('direction')
const levels = byId('levels')
const query = byId('query')
const list = byId('results')
const more = byId('more')
const start = byId('start')
const reveal = byId('reveal')
const STORAGE_KEY = 'jp-en-vocab-progress-v1'
const PAGE = 12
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
  if (cards) showResults()
})
more.addEventListener('click', () => showResults(false))
direction.addEventListener('change', () => {
  refreshLevels()
  showResults()
  resetReview()
})
levels.addEventListener('change', () => {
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

try {
  const [dictionary, cefrMatches] = await Promise.all(['vocab.json', 'cefr-j-matches.json'].map(async name => {
    const response = await fetch(new URL(name, import.meta.url))
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${name}`)
    return response.json()
  }))
  cards = classifyCards(dictionary.cards, cefrMatches.levelsByEntryId)
  indexed = indexCards(cards)
  refreshLevels()
  showResults()
  resetReview()
  for (const control of [direction, levels, query, byId('search'), start]) control.disabled = false
} catch (error) {
  console.error(error)
  byId('results-status').textContent = '辞書を読み込めませんでした．ページを再読み込みしてください．'
}
