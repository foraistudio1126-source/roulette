# TV MAGNET

静的 HTML ベースの TV MAGNET ルーレットデモです。`index.html` を開くと `home.html` に移り、そこで4つのデザインから選んで始めます。設定（プレート・演出・リハーサル）は全デザイン共通です。

| ファイル | 内容 |
| --- | --- |
| `home.html` | デザイン選択と設定 |
| `roulette.html` / `home-original.html` | 原案のルーレット / 原案のホームと設定 |
| `roulette-design.html` | HIG・Fluent 2・Material 3 のルーレット（`?design=hig` / `fluent` / `m3`） |
| `back.js` | スマホなど小さい画面で出す「ホームに戻る」ボタン |
| `design.js` / `design.css` | デザインの切り替え、アイコンと図形 / 色・書体・角丸 |

抽選やタイマーの処理は `roulette.html` と `roulette-design.html` の両方にあります。片方を直したら、もう片方にも反映してください。`home.html` と `home-original.html` の設定処理も同じです。

## ローカル確認

単純な静的サイトなので、ブラウザで `index.html` を直接開けば確認できます。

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
