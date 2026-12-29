# Solid 2.0 と Next.js の比較

同じ「リアルタイムQ&A・投票ボード」をSolid 2.0とNext.jsで作り、書き方と動き方の違いを見るための学習用モノレポです。

| Solid 2.0 | Next.js |
|---|---|
| ![1か所だけ光る](docs/solid.png) | ![全行が光る](docs/next.png) |

3行目に1票入れた直後の画面です。緑は「値の表示だけが動いた場所」、オレンジは「コンポーネント関数が動き直した場所」です。

## 動かす

Node.js 22.12以上とpnpmが必要です。

```sh
pnpm install
pnpm dev
```

- Solid 2.0: http://localhost:3000
- Next.js: http://localhost:3001

本番ビルドは`pnpm build`のあと`pnpm start`です。データはサーバーのメモリ上だけにあり、再起動すると初期データに戻ります。2つのアプリのデータは別々です。

## 構成

```
apps/solid        Solid 2.0版(Vite + @solidjs/vite-plugin)
apps/next         Next.js版(App Router + React Compiler)
packages/shared   共通の型・サーバー側のデータ処理・CSS・計測パネル
```

共通部分を`packages/shared`に寄せたので、`apps`の中の差がほぼそのまま2つの書き方の差です。

## 試すこと

1. **1票入れる。** Solidは数字だけ、Next.jsは全行が光ります。右下の回数も見てください。
2. **Next.jsで「行をmemoで包む」を入れて、もう1票入れる。** 光る行が1つになります。
3. **「ほかの人に投票してもらう」を押す。** タブを2つ開くと、両方に同じ票が届きます。
4. **「通信を1.5秒遅くする」を入れて投票する。** 数字は待たずに増えます。続けて3回押し、開発者ツールのNetworkで通信の並び方を比べてください。
5. **「書き込みを失敗させる」も入れて投票・投稿する。** いったん増えてから元に戻ります。
6. **遅くしたまま検索する。** 新しい結果が届くまで前の一覧が薄く残ります。

## 計測結果

Solid 2.0.6、Next.js 16.5.3、React 19.3.1の本番ビルドを、手元のChromeで1回ずつ測った値です。

| | Solid 2.0 | Next.js | Next.js + memo |
|---|---:|---:|---:|
| 自分の1票で動く行の関数(9行) | 0回 | 27回 | 1回 |
| 他の人の20票で動く行の関数(9行) | 0回 | 180回 | 20回 |
| 最初に届くJS(圧縮後) | 約56 kB | 約144 kB | 同じ |
| アプリのコード(共通部分と設定を除く) | 184行 | 263行 | 同じ |
| 1.5秒かかる投票を3連打したとき | 並行(約1.7秒) | 順番待ち(約4.5秒) | 同じ |

数字を読むときの注意です。

- 「関数が動いた回数」はDOMを書き換えた回数ではありません。Reactも、DOMへの書き込みは変わった数字だけに絞ります。9行程度なら体感差はありません。
- Next.jsの27回は、9行 × 3回(仮の票・配信・確定)です。
- Next.jsのJSには、このアプリで使っていないルーターの機能なども含まれます。画面が増えたときの伸び方は、この表では分かりません。
- 順番待ちはReactではなく、[Next.jsのServer Actionsの仕様](https://nextjs.org/docs/app/guides/server-actions)です。Route Handlerを`fetch`で呼べば並行にできます。

## 書き方の対応

| やりたいこと | Solid 2.0 | Next.js |
|---|---|---|
| 一覧を読む | `createOptimisticStore(() => api.watchBoard(...))` | サーバーの`Page`で読み、`use(promise)`で受け取る |
| 読み込み中の表示 | `<Loading>` | `<Suspense>` |
| 検索中の表示 | `isPending(() => ...)` | `useTransition` + `router.replace` |
| 他の人の更新を受け取る | `broadcast()`で関数を包む | SSEのRoute Handler + `EventSource` + `useEffect` |
| サーバーへの書き込み | `"use server"`の関数 | `"use server"`の関数(Server Actions) |
| 仮の値を先に見せる | `action` + `createOptimisticStore` | `startTransition` + `useOptimistic` |
| 1行だけ更新する | 何もしなくてよい | `memo` + 値を分けて渡す |

読む順番は、[`apps/solid/src/App.tsx`](apps/solid/src/App.tsx)、[`apps/next/app/board.tsx`](apps/next/app/board.tsx)がおすすめです。

## つまずきやすい点

**Solid 2.0**

- `props`を分割代入すると、値が更新されなくなります。
- `createEffect`は「読む関数」と「実行する関数」の2つを渡します。1.xの書き方は動きません。
- 仮の値は`action`が終わると必ず消えます。配信で本物の値が届く前に消えないよう、`until`で待っています。
- Viteの設定で`serverFunctions: true`を忘れると、`"use server"`が無視され、サーバー用の処理がブラウザに入ります。このアプリを作るときに実際に起きました。

**Next.js**

- React Compilerを入れても、配信のたびに一覧の中身が新しいオブジェクトになるため、全行が動き直します。
- `memo`は、渡す関数が毎回変わると効きません。`vote`が`questions`を読むだけで効かなくなりました。
- ページ・Server Action・Route Handlerは別々に束ねられるので、メモリ上のデータは`globalThis`に置いています。

## どちらを選ぶか

- **Solid 2.0が向く場面:** 値が頻繁に変わる画面、JSを小さくしたいとき、リアルタイム更新が中心のアプリ。
- **Next.jsが向く場面:** 使えるライブラリや情報の多さ、採用のしやすさ、ページ中心のサイトを重視するとき。

この節はアプリの計測だけでなく、一般的な傾向も含めた見解です。
