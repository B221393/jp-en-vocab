# データと分類方法

30,000件はJMdict項目IDの件数です．同じ表記の別義は別項目になり得ます．英語側には同じ英訳を持つ項目と複数語の英訳があります．

## 頻度の区分

頻度値はwordfreqのZipf尺度です．5は100万語に100回，4は100万語に10回に相当します．

| 区分 | Zipf値 | 日本語による分類 | 英語による分類 |
| --- | ---: | ---: | ---: |
| 基礎 | 5以上 | 1,027 | 3,196 |
| 日常 | 4以上5未満 | 5,717 | 7,064 |
| 発展 | 3以上4未満 | 14,974 | 6,118 |
| 低頻度 | 3未満 | 5,287 | 2,637 |
| 頻度未収録 | 頻度を付与できない | 2,995 | 10,985 |

選定ではJMdictが常用と判定した項目を優先し，各群では日本語の頻度順に並べます．表示語と読みの組に適用できる英訳を保持し，古語・廃語などのタグが付いた語義を除きます．英語のカードは最初の語義にある単語のうち，頻度表と照合できた最初の語を使います．不定詞の `to` は頻度照合時だけ除きます．照合できる単語が見つからない場合は最初の英訳を出題し，頻度未収録とします．区分はJLPT・CEFRの水準や，個人の習熟度とは対応しません．

## データの出典と利用条件

- JMdict © Electronic Dictionary Research and Development Group（EDRDG）．[オリジナルの文書](https://www.edrdg.org/wiki/JMdict-EDICT_Dictionary_Project.html) · [ライセンス](https://www.edrdg.org/edrdg/licence.html) · [同梱した文書](JMdict-documentation.html) · [同梱したライセンス文](EDRDG-LICENSE.html)
- 配布元は2026年11月23日のJMdictを変換した [jmdict-simplified 3.6.2+20261123231529](https://github.com/scriptin/jmdict-simplified/releases/tag/3.6.2%2B20261123231529) の `jmdict-eng` です．
- 頻度の出典はRobyn Speerおよび共同開発者の [wordfreq 3.1.1](https://pypi.org/project/wordfreq/3.1.1/) です．OpenSubtitlesと，Marc Brysbaertらによる無償公開の [SUBTLEX頻度表](https://crr.ugent.be/programs-data/subtitle-frequencies) を含む頻度推定を参照しました．[wordfreqの出典一覧](https://github.com/rspeer/wordfreq/blob/b2e1f68ac85626084e491902adf75dbfe0f4c08d/README.md#citations-to-work-that-wordfreq-is-built-on)
- `vocab.json` は見出し語・語義の抽出と頻度区分の追加を行った派生データです．[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) で提供します．

## 再生成

```sh
python -m pip install wordfreq==3.1.1
curl -fL -o jmdict.tgz 'https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261123231529/jmdict-eng-3.6.2%2B20261123231529.json.tgz'
python scripts/build_vocab.py jmdict.tgz vocab.new.json
```

入力のSHA-256は生成スクリプトが照合します．
