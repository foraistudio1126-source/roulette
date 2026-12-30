# 百札（ito 風のお遊び・一時的なもの）

お題を全員が1つずつ出して投票で決め、1〜100のカードを引き、数字を言わずに答えを送ります。そのあと「いちばん小さいと思う人」に投票して1枚ずつめくり、小さい順にめくれたら成功です。もっと小さい数字の人を飛ばしたら、その人たちのカードもその場でめくります。投票は、同数なら決戦。決戦も同数なら親が決めます。2人だけのときは、割れたら親が決めます。だれがどれに投票したかは、投票中も決まったときも全員に見えます。1人が引く枚数は、お題を出し合う画面で親が決めます（1〜5枚、全員で36枚まで）。部屋を作った人（親）も参加します。ライフ（人数−2）は見せるだけで、順番ちがいのたびに減り、足りなくなるとマイナスになります。2〜18人。**お楽しみ会用の一時的なもので、本番（main）には入れません。**

- 画面は `ito/`、サーバーはこのフォルダ。もとは `livestudio-ito` の百札で、カードの見た目は `casino.html` から引き継いでいます。
- 部屋の情報は D1（`roulette-ito-temp`）に置きます。Durable Object を使うと、ブランチごとの確認用 URL が出なくなるためです。最後に動いてから12時間たった部屋は、次にだれかが部屋を作ったときに消えます。
- めくる前の数字は、本人のスマホにしか送りません。

## 動かす・確かめる

```bash
npx wrangler dev
```

```bash
node --test ito-server/game.test.js
```

`wrangler dev` を動かしたまま、`node ito-server/rush.mjs`（18人が同時に引く）と `node ito-server/e2e.cjs`（パソコンの親とスマホ3台で通して遊ぶ）、`node ito-server/phone.cjs`（スマホ2台だけで遊ぶ。この2つは Playwright が必要）を使えます。`BASE` に確認用 URL の `…/ito/` を入れると、公開したものを確かめられます。

## 終わったら

1. このブランチのプルリクエストを閉じて、ブランチを消す
2. Cloudflare の `Storage & Databases` → `D1` で `roulette-ito-temp` を消す

効果音：[OtoLogic](https://otologic.jp)（CC BY 4.0）　書体：Shippori Mincho、Playfair Display（SIL OFL 1.1）　QRコード：Kazuhiko Arase（MIT）
