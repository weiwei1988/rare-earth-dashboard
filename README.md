# レアアース供給未来シミュレーション

**Future Rare Earth Supply Simulation ／ 稀土供应未来模拟**

日本の官民が関わる**非中国産レアアース**の供給案件を整理し、「いつ、どの元素が、日本の国内需要を満たせるか」を2026〜2032年について試算するダッシュボードです。日本語・English・中文の3言語に対応しています。

*An interactive dashboard on Japan's non-Chinese rare earth supply: projects, timeline, map, and a 2026–2032 supply simulation by element. Available in Japanese, English and Chinese.*

**公開版 / Live site: [日本語](https://weiwei1988.github.io/rare-earth-dashboard/) ／ [English](https://weiwei1988.github.io/rare-earth-dashboard/en/) ／ [中文](https://weiwei1988.github.io/rare-earth-dashboard/zh/)**

## 目的

2026年1月に中国が対日輸出管理を強化したことを受けて、次の2つの問いに公開情報から答えることを目的としています。

1. 日本の官民が持つレアアースの在庫は、あとどれくらい残っているか。
2. 中国に代わる供給先はあるか。あるなら、いつ日本の国内需要を満たせるか。

## 画面の構成

| タブ | 内容 |
|---|---|
| 全体報告書 | 2つの問いへの答えをまとめた報告書。図2〜図9は、ほかのタブをそのまま埋め込んだもので、操作できます |
| タイムライン | Lynasと日本の官民案件、日本の政策、中国の規制を同じ時間軸に並べたもの |
| 世界地図 | 案件の場所と段階 |
| 元素ごとの案件 | どの案件がどの元素を生産できるか（計画能力、日本向けの量、生産開始時期） |
| 開発案件の計画と実績 | 生産開始時期の当初計画と実績・直近の見通しの差、元素別の能力と年間生産量の比較 |
| 供給予測 | 元素ごとの日本向け供給量と国内需要の比較。前提（能力・日本向け比率・稼働率）を画面上で変えられます |
| 脱中国化の達成見込み | 非中国産の供給が国内需要の100%に初めて届く年と、供給源別の生産開始時期（楽観・基本・悲観） |
| 必要在庫分析 | 代替供給が立ち上がるまでに必要な在庫、需要と供給量の収支、仮の初期在庫が尽きる時期、供給不足を防ぐために必要な需要削減率・初期在庫・迂回輸入の維持率（元素別）、シナリオごとの在庫推移（足りない分はマイナスで表示）、供給不足が起きる範囲（初期在庫と起点をつまみで調整） |
| 供給経路のボトルネック | 原料から分離・精製、日本向け供給までの経路と、経路が止まった場合の試算 |

## 使い方

公開版は、上のURLをブラウザで開くだけで使えます。`main` ブランチの内容が、GitHub Pagesで自動的に公開されます。

手元で動かす場合は、Node.js 18以上があれば、追加のインストールは不要です。

```bash
git clone https://github.com/weiwei1988/rare-earth-dashboard.git
cd rare-earth-dashboard
npm start
```

ブラウザで http://localhost:5173/ を開きます。ポートを変えるときは `PORT=8080 npm start` です。

- **言語**：右上の「日本語／English／中文」で切り替えます。英語版は `/en/`、中国語版は `/zh/` という別のURLになり、SNSに貼るとその言語のサムネイルが出ます。以前の `?lang=en`・`?lang=zh` のURLは、新しいURLに移動します。
- **タブを直接開く**：URLの末尾に `#map` のように付けます。使えるのは `#report`・`#timeline`・`#map`・`#elements`・`#progress`・`#forecast`・`#decouple`・`#inventory`・`#routes` です。
- **テーマ**：ライト／ダークはOSの設定に従います。
- `index.html` をファイルとして直接開くと、データを読み込めず表示されません。必ずサーバー経由で開いてください。

## ファイル構成

```
index.html               ページの骨組み（9つのタブ。日本語の報告書本文を含む）
en/, zh/                 英語版・中国語版のページ（index.html から生成。直接編集しない）
server.mjs               依存なしのローカル用サーバー
css/
  tokens.css             色・フォント・余白（ライト／ダーク）
  runtime.css            ページの地の色、読み込み中の表示、出典欄、エラー表示
  page.css               ページの枠と共通の部品（見出し、タブ、ボタン、表など）
  timeline-map, elements, forecast, analysis, progress, report（.css）   各タブのスタイル。
                         読み込み順（index.html）で上書きの関係が決まるので、順番は変えない
js/
  main.mjs               起動処理（データを読み、各タブのスクリプトを順に読み込む）
  dash-runtime.mjs       データの受け渡しと描画・再描画の共通処理
  i18n.mjs               言語の切り替え
  page/                  画面のスクリプト。order.json の順に読み込む
    ui, elements, projects, names, head-filter, forecast-model, filters, tabs
                         共通の部品（表示の部品、元素、案件、名称、絞り込み、予測の計算、共通の設定、タブ間の連携）
    timeline-layout, timeline                 タイムライン
    map                                       世界地図
    matrix ／ decouple                        元素ごとの案件 ／ 脱中国化の達成見込み
    forecast, forecast-share, forecast-adjust 供給予測
    progress, cases                           開発案件の計画と実績
    stock-model, inventory                    必要在庫分析（計算と描画）
    routes                                    供給経路のボトルネック
    report                                    全体報告書
data/
  datasets.json          データの一覧（題名・説明・更新日）
  *.json                 案件、出来事、能力、需要、予測の前提、地図の国境
  progress_*.json, routes.json, cases.json   計画と実績・供給経路の調査結果
i18n/
  work/                  訳の編集用ファイル（日本語 → [英語, 中国語]）
  en/, zh/               生成された辞書（直接編集しない）
  build.py, extract.py   辞書の生成、未訳の確認
  pages.py               en/・zh/ のページの生成（題名・説明・サムネイルの指定を含む）
report/
  note_draft_v2.md       報告書の原稿（日本語）
  note_article.*.html    報告書の原稿（英語・中国語）。題名は同名の .json
  build_report.py        原稿から報告書タブを生成
  section.*.html         生成された報告書（直接編集しない）
  img/                   図1の画像（言語・テーマ別）
  LICENSE.md             報告書の文章と図1の画像の著作権（MITの対象外）
social/                  SNSに貼ったときのサムネイル（card-ja.png・card-en.png・card-zh.png と、その元の card.html）
tests/                   テスト（下の「テスト」を参照）
LICENSE                  MITライセンス（報告書の文章と図1の画像を除く）
vendor/                  d3 v7.9.2（オフラインでも動くよう同梱）
```

## 編集のしかた

| 直したいもの | 編集するファイル | そのあと実行するコマンド |
|---|---|---|
| 報告書の本文 | `report/note_draft_v2.md`、`report/note_article.{en,zh}.html` | `python3 report/build_report.py` |
| 画面の文言・データの訳 | `i18n/work/*.json` | `python3 i18n/build.py` |
| ページの骨組み | `index.html` | `python3 i18n/pages.py`（英語版・中国語版に反映） |
| データ | `data/*.json` | なし（訳が必要なら `python3 i18n/extract.py` で未訳を確認） |
| 四半期ごとの生産実績 | `data/progress_output.json`（出典のURLは `progress_sources.json`） | なし（説明文を変えたら `i18n/work/data_progress.json` に訳を書き `python3 i18n/build.py`） |
| 色・フォント | `css/tokens.css` | なし |
| 全体報告書の表紙の絵 | `css/cover.svg` | なし |
| ブラウザのタブに出るアイコン | `favicon.svg` | なし |
| SNSのサムネイル | `social/card.html`（試算の年は手で書き写したもの） | 下の手順で3言語とも撮り直す |

編集後はブラウザを再読み込みしてください。

サムネイルの撮り直し（`npm start` で起動した状態で。macOSのChromeの例）：

```bash
for l in ja en zh; do "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --window-size=1200,630 --force-device-scale-factor=2 --hide-scrollbars --screenshot=social/card-$l.png "http://localhost:5173/social/card.html?lang=$l"; done
```

## テスト

```bash
npm i -D playwright
npx playwright install chromium
npm test
```

| ファイル | 内容 | 単独での実行 |
|---|---|---|
| `tests/smoke.mjs` | 全タブを開き、エラーの有無と主な数字を確認（Playwrightが必要） | `node tests/smoke.mjs` |
| `tests/stock-model.test.mjs` | 必要在庫の計算 | `npm run test:unit`（追加のインストールは不要） |
| `tests/deps.test.mjs` | タブどうしの依存や循環参照がないこと | 同上 |
| `tests/css.test.mjs` | CSSの読み込み順と変数の定義 | 同上 |

タブで共通に使うものは共通の部品のファイルに置き、別のタブのファイルから直接は参照しないでください（`deps.test.mjs` が検出します）。

## 試算の考え方と注意

- 供給量は「計画能力 × 日本向け比率 × 各年の稼働率」で計算し、楽観・基本・悲観の3シナリオで示しています。
- 能力や日本向け比率は、企業の発表や報道をもとにしています。公表されていない値と稼働率には**仮定**が含まれます。内容は各画面の前提の説明と `data/forecast_assumptions.json` の `basis` 欄にあります。
- 個々の数字の出典は、各画面、ページ下部の「データの出典」、`data/*.json` の `source`・`url` 欄に示しています。
- 公開情報にもとづく個人の試算で、正確さや将来の結果を保証するものではありません。投資などの判断には使わないでください。

## ライセンス

コードとデータは[MITライセンス](LICENSE)です。

**報告書の文章（3言語）と図1の画像はMITライセンスの対象外**で、無断での転載・改変・再配布はできません。範囲は [report/LICENSE.md](report/LICENSE.md) に示しています。

*The code and data are MIT-licensed. The report text and the Figure 1 images are not: all rights reserved. See [report/LICENSE.md](report/LICENSE.md).*

同梱している次のものは、それぞれの条件に従います。

- [d3](https://d3js.org/)：ISCライセンス（`vendor/d3-LICENSE`）
- 世界地図の国境データ：Natural Earth（パブリックドメイン）
