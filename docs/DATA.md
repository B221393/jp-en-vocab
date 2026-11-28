# データと分類方法

総合30,000件はJMdict項目IDの件数です．同じ表記の別義は別項目になり得ます．英語側には同じ英訳を持つ項目と複数語の英訳があります．

## 専門ジャンル

| ジャンル | 項目数 | JMdictの分野タグ |
| --- | ---: | --- |
| 食・料理 | 1,844 | `food` |
| スポーツ | 2,199 | `sports`，`baseb`，`sumo`，`golf`，`MA` |
| 音楽 | 845 | `music` |
| 美術・写真 | 227 | `art`，`photo` |
| ことば・文法 | 1,017 | `ling`，`gramm` |
| ゲーム・遊び | 1,021 | `vidg`，`go`，`shogi`，`mahj`，`cards` |
| IT・通信 | 11,030 | `comp`，`internet`，`telec` |
| 理工 | 3,413 | `math`，`physics`，`chem`，`elec`，`electr`，`engr` |
| 医療 | 3,816 | `med`，`anat`，`dent`，`pharm`，`physiol` |
| ビジネス・経済 | 695 | `bus`，`econ`，`finc` |
| 法律 | 930 | `law` |

専門ジャンルはJMdict全体から，対象の分野タグが付いた語義だけを抽出しました．総合にない項目も含み，同じ項目が複数のジャンルに入る場合があります．英語出題文と難易度は抽出した語義を基に再計算しました．難易度は出題語の目安であり，ITなどの専門知識を測る区分ではありません．

## 総合の難易度

| 難易度 | 日本語から出題 | 英語から出題 |
| --- | ---: | ---: |
| 初級 | 1,027 | 5,402 |
| 中級 | 5,717 | 4,921 |
| 上級 | 20,261 | 8,772 |
| 未分類 | 2,995 | 10,905 |
| 合計 | 30,000 | 30,000 |

頻度値はwordfreqのZipf尺度です．5は100万語に100回，4は100万語に10回に相当します．

日本語は見出し語の頻度を使います．英語はCEFR-Jの見出し語と一致し，対応する級がひとつに定まった場合にA1・A2を初級，B1を中級，B2を上級とします．出題語の表記全体で照合し，不定詞の `to` を外した形も照合に使います．9,421件で一致しました（A1 2,231件，A2 2,029件，B1 2,979件，B2 2,182件）．照合は見出し語単位で，語義や個人の習熟度を判定していません．

CEFR-Jで級が定まらない英語と日本語は，頻度値5以上を初級，4以上5未満を中級，4未満を上級とします．頻度が得られない項目は未分類です．日本語の区分はJLPTの水準に対応しません．

選定ではJMdictが常用と判定した項目を優先し，各群では日本語の頻度順に並べます．表示語と読みの組に適用できる英訳を保持し，古語・廃語などのタグが付いた語義を除きます．英語のカードは最初の語義にある単語のうち，頻度表と照合できた最初の語を使います．照合できる単語が見つからない場合は最初の英訳を出題します．

## データの出典と利用条件

- JMdict © Electronic Dictionary Research and Development Group（EDRDG）．[オリジナルの文書](https://www.edrdg.org/wiki/JMdict-EDICT_Dictionary_Project.html) · [ライセンス](https://www.edrdg.org/edrdg/licence.html) · [同梱した文書](JMdict-documentation.html) · [同梱したライセンス文](EDRDG-LICENSE.html)
- 配布元は2026年11月23日のJMdictを変換した [jmdict-simplified 3.6.2+20261123231529](https://github.com/scriptin/jmdict-simplified/releases/tag/3.6.2%2B20261123231529) の `jmdict-eng` です．
- 頻度の出典はRobyn Speerおよび共同開発者の [wordfreq 3.1.1](https://pypi.org/project/wordfreq/3.1.1/) です．OpenSubtitlesと，Marc Brysbaertらによる無償公開の [SUBTLEX頻度表](https://crr.ugent.be/programs-data/subtitle-frequencies) を含む頻度推定を参照しました．[wordfreqの出典一覧](https://github.com/rspeer/wordfreq/blob/b2e1f68ac85626084e491902adf75dbfe0f4c08d/README.md#citations-to-work-that-wordfreq-is-built-on)
- `vocab.json` は見出し語・語義の抽出と頻度区分の追加を行った派生データです．[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) で提供します．
- `genres/*.json` は同じ辞書から分野タグ付きの語義を抽出し，頻度の目安を加えた派生データです．英語見出し語のCEFR-Jを照合し，一致した場合は照合結果も含めました．辞書データは [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) です．
- `cefr-j-matches.json` は辞書項目IDとCEFR-J級の対応を収録したファイルです．The CEFR-J Wordlist Version 1.6. Compiled by Yukio Tono, Tokyo University of Foreign Studies. Retrieved from [the CEFR-J download page](https://www.cefr-j.org/download_eng.html) on 27/11/26.
- `api/v1/` は上記の語彙をゲームで扱いやすい形式に変換した公開データです．リポジトリの収録語彙を更新した後，`node scripts/build_public_api.mjs` でAPIファイルを再生成します．[公開仕様と取得例](API.md)

## 再生成

```sh
python -m pip install wordfreq==3.1.1
curl -fL -o jmdict.tgz 'https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261123231529/jmdict-eng-3.6.2%2B20261123231529.json.tgz'
python scripts/build_vocab.py jmdict.tgz vocab.new.json
python -m pip install openpyxl==3.1.5
curl -fL -o cefr-j.zip 'https://www.cefr-j.org/data/CEFRJ_wordlist_ver1.6.zip'
python scripts/build_cefr_matches.py cefr-j.zip vocab.new.json cefr-j-matches.new.json
python scripts/build_genres.py jmdict.tgz cefr-j.zip genres.new
```

入力のSHA-256は生成スクリプトが照合します．
