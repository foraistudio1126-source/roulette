# TV MAGNET

静的 HTML ベースの TV MAGNET ルーレットデモです。`index.html` を起点に各案へ遷移し、`home.html` と `roulette.html` が設定連携付きの実装ページです。

## ローカル確認

単純な静的サイトなので、ブラウザで `index.html` を直接開けば確認できます。

`roulette-steel.html` は「鉄工所の電磁石」デザイン版です。抽選処理・設定・効果音は `roulette.html` と同じものを使い（処理は両方のファイルにあるので、直すときは両方に反映してください）、画像は `steel/` にあります。「あたり」の音だけは専用の `se/se_result_buzzer.mp3`（Electromagnetic_Buzzer02-01(Hall)、作者 [OtoLogic](https://otologic.jp)、[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.ja)、無加工）です。表記が必要な素材なので、画面右下のクレジットは消さないでください。右上の「設定」で、この画面だけの背景（4種）、結果表示（全体／部分）、タイマー、ルーレット中の演出（反発・磁力反転・離脱の ON/OFF と確率）を選べます。設定は localStorage の `tvmagnet-steel` に入り、通知の間隔だけは全体設定の `timerEntries` を書き換えます。下の「特殊演出」の設定はこの画面では使いません。結果のお題を押すと「達成」「違反」の印が付き、「結果発表」で判定とポイントを出して、人ごとのランキングに記録します（型は設定の `plates[i].genreType`、記録は `localStorage` の `tvmagnet-ranking`）。左下の「非表示」で HOME・設定・非表示のボタンが消え、左下に薄く残る「表示」で戻ります（この状態は保存しません）。設定を保存していないブラウザでは見本の項目で動きます。画像の描き直しは `tools/render-steel.py`（Blender の Python モジュールが必要）で PNG を出し、`tools/pack-steel.py` で `steel/` にまとめます。

## 特殊演出

`home.html` の「演出設定 → 演出」で、出す頻度を設定します。

- **反発**：「同時に出したくない組み合わせ」に登録した2つのお題が出ると、吸着の前にぶつかって片方だけ引き直します
- **磁極反転**：吸着した瞬間に1〜2枚が弾かれ、難しい版に変わります。難しい版はプレートの項目に `ずっと足踏み > 全力もも上げ` のように書きます
- **離脱**：1枚が落ちて、お題が1つ減ります

## GitHub へ公開

1. GitHub で空のリポジトリを作成する
2. このディレクトリで初回コミットを作る
3. 作成した GitHub リポジトリを `origin` として追加する
4. `main` ブランチを push する

```bash
git add .
git commit -m "Initial commit"
git remote add origin git@github.com:<YOUR_ACCOUNT>/<YOUR_REPO>.git
git push -u origin main
```

HTTPS を使う場合は `git remote add origin https://github.com/<YOUR_ACCOUNT>/<YOUR_REPO>.git` に置き換えてください。

## Cloudflare Pages で公開

このリポジトリはビルド不要の静的サイトとしてそのまま公開できます。

1. Cloudflare Dashboard で `Workers & Pages` → `Create application` → `Pages` を開く
2. `Connect to Git` を選び、GitHub リポジトリを接続する
3. 対象リポジトリを選ぶ
4. ビルド設定は次のようにする

```txt
Production branch: main
Framework preset: None
Build command: exit 0
Build output directory: .
Root directory: /
```

5. デプロイを実行する

公開後のトップページは `index.html` です。`home.html` を入口にしたい場合は、`index.html` を差し替えるか、Cloudflare Pages のリダイレクト設定を追加してください。

## 更新フロー

```bash
git add .
git commit -m "Update TV MAGNET"
git push
```

`main` に push すると Cloudflare Pages が自動で再デプロイします。
