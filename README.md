# TV MAGNET

静的 HTML ベースの TV MAGNET ルーレットデモです。`index.html` を起点に各案へ遷移し、`home.html` と `roulette.html` が設定連携付きの実装ページです。

## ローカル確認

単純な静的サイトなので、ブラウザで `index.html` を直接開けば確認できます。

## 特殊演出

`home.html` の「演出設定 → 演出」で、出す頻度を設定します。

- **反発**：「同時に出したくない組み合わせ」に登録した2つのお題が出ると、吸着の前にぶつかって片方だけ引き直します
- **磁極反転**：吸着した瞬間に1〜2枚が弾かれ、難しい版に変わります。難しい版はプレートの項目に `ずっと足踏み > 全力もも上げ` のように書きます
- **離脱**：1枚が落ちて、お題が1つ減ります

## ルーレット画面の表示

- **背景**：砂鉄・スタジオ・オーロラ（画像は `bg/`）と、画像なしの元の背景の4種類。1回終わるごとに切り替わる「自動」か、どれか1つに固定するかを選べます
- **設定**：右上の「設定」で、背景・結果表示（全体／部分）・タイマーの通知・お題クリア・ルーレット中の演出を変えられます。プレートのお題や確率は `home.html` の設定で変えます
- **お題クリア**：設定でONにすると、結果が出た後（スピーチ中や終わった後）にお題を押して印を付けられます。クリア型は「達成」、制限型は「違反」になり、もう一度押すと取り消せます。型はジャンルごとに選びます
  - 何もなし：印を付けるだけ
  - 達成型：達成したお題の数かポイントで、達成したかどうかを「判定」ボタンで発表します
  - ポイント型：お題ごとのポイントを合計し、「判定」ボタンで発表します
- **ランキング機能**：ユーザーを登録し、挑戦者を選んで「判定」すると記録されます。「ランキング」ボタンで順位を発表します。記録はそのブラウザの中（`tvmagnet_rank`）に残ります
- **全体表示**：画面いっぱいに、種別ごとの色のカードでお題を並べます。タイマーはお題を出したまま、制限時間のカードが数字でカウントダウンします
- **部分表示**：磁石の下にお題を出します。タイマーは磁石が1周します
- **非表示**：左下の「非表示」で、HOMEと設定のボタンを隠します。戻すときは左下の端にある小さな「表示」を押します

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
