# TV MAGNET

静的 HTML ベースの TV MAGNET ルーレットデモです。`index.html` を開くと `home.html` に移り、そこで4つのデザイン（原案・HIG・Material 3・写実）から選んで始めます。デザインは見た目だけの違いで、設定（内容・確率・固定・演出・インポート）は全デザイン共通です。

| ファイル | 内容 |
| --- | --- |
| `home.html` | デザイン選択と設定 |
| `roulette.html` / `home-original.html` | 原案のルーレット / 原案のホームと設定 |
| `roulette-design.html` | HIG・Material 3 のルーレット（`?design=hig` / `m3`） |
| `show.js` / `show.css` | 演出とランキングの設定（4デザイン共通）と、ホームの「設定 → 演出」のページ |
| `onair.js` | 本番の画面（4デザイン共通）。操作ボタンの「非表示」とキー操作 |
| `hig-fx.js` / `hig-score.js`・`.css` | HIG の演出 / お題クリアとランキング |
| `fx-m3.js`・`.css` / `score-m3.js`・`.css` | Material 3 の画面内の設定とお題の判定 / お題クリアとランキング |
| `bg.js` / `bg-m3.js` | HIG の背景 / Material 3 の背景 |
| `controls.js` | HIG・Material 3 の小さい画面用のボタンと「非表示」 |
| `roulette-steel.html` | 写実（鉄工所の電磁石）のルーレット。画像は `steel/` |
| `roulette-casino.html` | カジノルーレットの試作。ホームにはまだ並べていない。画像と書体は `casino/` |
| `plate-types.js` | ジャンルの型（制限型・クリア型・時間固定）。時間固定を選べるのはプレート1だけ |
| `cards.js` / `cards.css` | 設定「内容」のカードと、カードどうしの矛盾・関連。CSS はジャンルの型も |
| `import.js` / `import.css` | 設定「インポート」。設定を書き出す・読み込む「キー」と、AIに渡すシステムプロンプト |
| `related.js` | 「関連」にしたお題を同じ回に出やすくする処理。強さは `RATE` で調整 |
| `back.js` | スマホなど小さい画面で出す「ホームに戻る」ボタン |
| `design.js` / `design.css` | デザインの切り替え、アイコンと図形 / 色・書体・角丸 |

抽選やタイマーの処理は `roulette.html`・`roulette-design.html`・`roulette-steel.html` の3つにあります。1つを直したら、ほかの2つにも反映してください。試作の `roulette-casino.html` も、抽選は `roulette-steel.html` と同じ処理を持っています。`home.html` と `home-original.html` の設定処理も同じです。演出の設定だけは `show.js` の1か所にまとまっています。

## ローカル確認

単純な静的サイトなので、ブラウザで `index.html` を直接開けば確認できます。

`roulette-steel.html` は「鉄工所の電磁石」デザイン版です。抽選処理・設定・効果音は `roulette.html` と同じものを使い（処理は両方のファイルにあるので、直すときは両方に反映してください）、画像は `steel/` にあります。「あたり」の音だけは専用の `se/se_result_buzzer.mp3`（Electromagnetic_Buzzer02-01(Hall)、作者 [OtoLogic](https://otologic.jp)、[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.ja)、無加工）です。表記が必要な素材なので、画面右下のクレジットは消さないでください。右上の「設定」で背景（4種）を選べ、`tvmagnet-steel` に保存します。結果のお題を押すと「達成」「違反」の印が付き、「結果発表」で判定とポイントを出して、人ごとのランキングに記録します（型は設定の `plates[i].genreType`、記録は `localStorage` の `tvmagnet-ranking`）。左下の「非表示」で HOME・設定・非表示のボタンが消え、左下に薄く残る「表示」で戻ります（この状態は保存しません）。設定を保存していないブラウザでは見本の項目で動きます。画像の描き直しは `tools/render-steel.py`（Blender の Python モジュールが必要）で PNG を出し、`tools/pack-steel.py` で `steel/` にまとめます。

`roulette-casino.html` は、カジノの台で回す試作です。ジャンルごとに色の違う玉を盤に投げ、落ちた目の色（赤=あたり、黒=普通、緑=外れ）が種別になります。種別とお題は抽選で先に決まり、玉はその色の目のどれかに落ちます。盤の色の割合は確率の設定に合わせて変わりますが、どの色も少なくとも3つは残すので、数%の設定とは一致しません。磁力反転は「跳ね玉」、離脱は「場外」と呼び替えています。設定（内容・確率・固定・演出）はほかのデザインと同じ値を読みます。お題クリア・ランキング・部分表示・本番の画面（非表示）はまだありません。音はすべてその場で合成しています。画像の描き直しは `tools/render-casino.py` と `tools/pack-casino.py` です。

## 特殊演出

結果表示・カウント音・お題クリア・特殊演出は、ホームの「設定 → 演出」でまとめて決めます。どのデザインも同じ値を使い、`localStorage` の `tvmagnet-show` に保存します。以前のデザインごとの設定は、最後に選んでいたデザインの値を最初の1回だけ引き継ぎます。初期値は、反発20%・磁力反転20%・離脱10%、全体表示、カウント音は最後の5秒、お題クリアは達成型・目標2つ（点数は あたり3・普通2・外れ1）です。

回転の長さは「標準」のほか、3〜60秒で決められます。SPIN を押してからお題が磁石に付くまでの時間で、どのデザイン・枚数でも同じです（反発が起きた回は、その分だけ長くなります）。

反発・磁力反転・離脱は、それぞれの確率で別々に起こり、1回の SPIN で重なることもあります。重なったときは、この順に起きます。

- **反発**：設定「内容」のカードで「矛盾」にした2つのお題が出ると、吸着の前にぶつかって片方だけ引き直します。矛盾の組を登録していなければ起きません
- **磁力反転**：吸着した瞬間に1〜2枚が弾かれ、難しい版に変わります。難しい版はプレートの項目に `ずっと足踏み > 全力もも上げ` のように書きます。難しい版が無いときは、同じ種別の別のお題に変わります（HIG は常に1枚です）
- **離脱**：1枚が落ちて、お題が1つ減ります。プレートが3枚以上のときに起きます

## ルーレット画面の表示

背景の種類はデザインごとに違います。以下は原案の場合です。

- **背景**：砂鉄・スタジオ・オーロラ（画像は `bg/`）と、画像なしの元の背景の4種類。1回終わるごとに切り替わる「自動」か、どれか1つに固定するかを選べます
- **設定**：右上の「設定」で、背景を変えられます。お題・確率・演出・ランキングは `home.html` の設定で変えます。どのデザインも同じ設定を使います
- **本番の画面**：左下の「非表示」を押すと、操作のボタンをすべて消します。マウスを動かした間だけ戻ります。キーでも進められます — スペース＝SPIN・もう一度、T＝タイマー、1〜6＝お題に印（画面のカードの順）、Enter＝結果発表、R＝ランキング、Esc＝閉じる、H＝ボタンの非表示・表示（`onair.js`、4デザイン共通）
- **お題クリア**：結果のお題を押すと、クリア型は「達成」、制限型は「違反」になります。型は設定「内容」でジャンルごとに選び（`plates[i].genreType`）、すべてのデザインで共通です。判定の形は「何もなし・達成型・ポイント型」から選び、画面下の「結果発表」で発表します
- **ランキング**：話す人を選んで「結果発表」すると記録されます。記録はすべてのデザインで共通で、そのブラウザの中（`tvmagnet-ranking`）に残ります。人の登録・順位の決め方・記録の取り消しは、ホームの「設定 → 演出」でします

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
