# ゲームから日英語彙を読み込む

**公開一覧** [api/v1/index.json](https://b221393.github.io/jp-en-vocab/api/v1/index.json)

**利用例** [ことばペア](https://b221393.github.io/jp-en-vocab/game/)

公開JSONを読み取る静的APIです．認証は不要で，別ドメインのブラウザからもGETできます．ジャンルのファイルを読み込み，難易度による絞り込みや出題順はゲーム内で決めます．

## JavaScriptの例

```js
const catalogUrl = 'https://b221393.github.io/jp-en-vocab/api/v1/index.json'
async function getJson(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

const catalog = await getJson(catalogUrl)
const food = catalog.decks.find(deck => deck.id === 'food')
const { entries } = await getJson(new URL(food.path, catalogUrl))
const questions = entries.filter(entry => entry.difficulty.en === 'beginner')
console.log(questions.map(({ ja, en }) => ({ question: ja, answer: en })))
```

## 取得できるデータ

- 一覧の `decks` にはジャンルID（`id`），表示名（`label`），一覧からの相対URL（`path`），全件数（`count`），言語別・難易度別件数（`counts.ja`，`counts.en`）があります．
- ジャンルファイルの `entries` にはJMdict項目ID（`id`），日本語（`ja`），読み（`reading`），英語の出題文（`en`），語義別の英訳（`meanings`），日英別の難易度（`difficulty.ja`，`difficulty.en`）があります．`meanings` は1つの意味に複数の英訳がある場合も扱う文字列配列の配列です．
- 難易度の値は `beginner`，`intermediate`，`advanced`，`unclassified` です．英語の出題文にCEFR-Jの級が一致した項目には `cefr` が付きます．日本語の難易度と，CEFR-Jが得られない英語の難易度は頻度を基にした目安です．
- `id` はジャンル内で一意です．同じ項目でも別のジャンルでは意味や英語出題文が変わるため，保存キーにはジャンルIDと項目IDを組み合わせてください．
- 形式は `version: 1`，元辞書の日付は `snapshot` で確認できます．収録項目や出題文は辞書の更新に伴って変わるため，同じ問題の再現が必要な場合は使用したデータを保存してください．

## 出典と再利用

ゲーム内にJMdict（© Electronic Dictionary Research and Development Group）とデータの出典を示し，辞書の派生データを配布する際はCC BY-SA 4.0を引き継いでください．一覧には `attribution` と `sources` が含まれます．[データごとの出典と利用条件](DATA.md)
