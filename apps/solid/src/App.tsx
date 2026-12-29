import "@board/shared/styles.css";
import { FAILED_MESSAGE, mountHud, trace, type Net, type Question } from "@board/shared";
import {
  action,
  createEffect,
  createOptimisticStore,
  createSignal,
  For,
  isPending,
  Loading,
  onSettled,
  until,
} from "solid-js";
import * as api from "./api.ts";

export default function App() {
  const [query, setQuery] = createSignal("");
  const [slow, setSlow] = createSignal(false);
  const [fail, setFail] = createSignal(false);
  const [error, setError] = createSignal("");
  const net = (): Net => ({ slow: slow(), fail: fail() });

  // queryが変わると自動でつなぎ直し、届いた一覧はidで突き合わせて差分だけ反映される。
  // slow()も読んでいるので、スイッチを切り替えたときも読み直しになる。
  const [questions, guess] = createOptimisticStore<Question[]>(
    () => api.watchBoard(query(), slow()),
    [],
  );

  // guess()の書き込みは仮の値。actionが終わると、成功でも失敗でも本物の値に戻る。
  const vote = action(function* (id: string) {
    guess((list) => {
      const target = list.find((q) => q.id === id);
      if (target) target.votes++;
    });
    const saved: Question = yield api.vote(id, net());
    // 本物の一覧に自分の票が届くまで仮の値を保つ。これがないと一瞬だけ古い票数に戻る。
    yield until(() => !questions.some((q) => q.id === id && q.votes < saved.votes), { timeout: 5000 });
  });

  const post = action(function* (text: string) {
    const id = crypto.randomUUID();
    guess((list) => {
      list.unshift({ id, text, author: "あなた", votes: 0, createdAt: Date.now() });
    });
    yield api.post(id, text, net());
    // 検索中で一覧に出ない質問もあるので、1秒で待つのをやめる。
    yield until(() => questions.some((q) => q.id === id), { timeout: 1000 }).catch(() => {});
  });

  const run = (work: Promise<unknown>) => {
    setError("");
    work.catch(() => setError(FAILED_MESSAGE));
  };

  const submit = (e: SubmitEvent & { currentTarget: HTMLFormElement }) => {
    e.preventDefault();
    const input = e.currentTarget.elements.namedItem("text") as HTMLInputElement;
    if (!input.value.trim()) return;
    run(post(input.value));
    input.value = "";
  };

  let hud!: HTMLElement;
  onSettled(() => {
    trace("component", "App関数の実行");
    return mountHud(hud);
  });

  return (
    <main>
      <h1>
        Q&Aボード<small>Solid 2.0</small>
      </h1>
      <div class="controls">
        <label>
          <input type="checkbox" onChange={(e) => setSlow(e.currentTarget.checked)} /> 通信を1.5秒遅くする
        </label>
        <label>
          <input type="checkbox" onChange={(e) => setFail(e.currentTarget.checked)} /> 書き込みを失敗させる
        </label>
        <button type="button" onClick={() => run(api.crowd())}>
          ほかの人に投票してもらう(10秒)
        </button>
      </div>
      <div class="bar">
        <input
          type="search"
          placeholder="質問を検索"
          aria-label="検索"
          onInput={(e) => setQuery(e.currentTarget.value)}
        />
      </div>
      <form class="bar" onSubmit={submit}>
        <input type="text" name="text" placeholder="質問を書く" maxlength={200} aria-label="質問" />
        <button type="submit">投稿</button>
      </form>
      <p class={["status", { error: !!error() }]} role="status">
        {error()}
      </p>
      <Loading fallback={<p class="empty">読み込み中…</p>}>
        <ul class={["list", { pending: isPending(() => questions.length) }]}>
          <For each={questions} fallback={<li class="empty">質問がありません</li>}>
            {(question) => <Row question={question} onVote={() => run(vote(question.id))} />}
          </For>
        </ul>
      </Loading>
      <aside class="hud" ref={hud} />
    </main>
  );
}

// この関数は行ごとに1回だけ動く。票が変わっても動き直さず、{props.question.votes}だけが更新される。
function Row(props: { question: Question; onVote: () => void }) {
  let row!: HTMLLIElement;
  let votes!: HTMLSpanElement;

  // 以下の2つは計測用
  onSettled(() => trace("component", "Row関数の実行", row));
  createEffect(
    () => props.question.votes,
    (now, before) => {
      if (before !== undefined && now !== before) trace("binding", "票数の表示だけ更新", votes);
    },
  );

  return (
    <li class="row" ref={row}>
      <p>
        {props.question.text}
        <small>{props.question.author}</small>
      </p>
      <button type="button" class="vote" onClick={() => props.onVote()}>
        ▲{" "}
        <span class="votes" ref={votes}>
          {props.question.votes}
        </span>
      </button>
    </li>
  );
}
