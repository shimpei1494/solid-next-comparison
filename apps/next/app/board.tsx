"use client";

import { FAILED_MESSAGE, mountHud, trace, type Net, type Question } from "@board/shared";
import { useRouter } from "next/navigation";
import {
  memo,
  startTransition,
  Suspense,
  use,
  useEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type ComponentType,
  type FormEvent,
} from "react";
import * as actions from "./actions";

type Props = { query: string; slow: boolean; initial: Promise<Question[]> };

export function Board({ query, slow, initial }: Props) {
  const router = useRouter();
  const [searching, startSearch] = useTransition();
  const [fail, setFail] = useState(false);
  const [useMemoRow, setUseMemoRow] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const hud = useRef<HTMLElement>(null);

  useEffect(() => mountHud(hud.current!), []);

  // URLを変えるとサーバーのPageが動き直す。transitionの間は前の一覧が残る。
  function navigate(nextSlow: boolean) {
    const params = new URLSearchParams();
    if (search.current?.value) params.set("q", search.current.value);
    if (nextSlow) params.set("slow", "1");
    startSearch(() => router.replace(`/?${params}`));
  }

  return (
    <main>
      <h1>
        Q&Aボード<small>Next.js</small>
      </h1>
      <div className="controls">
        <label>
          <input type="checkbox" defaultChecked={slow} onChange={(e) => navigate(e.target.checked)} />{" "}
          通信を1.5秒遅くする
        </label>
        <label>
          <input type="checkbox" checked={fail} onChange={(e) => setFail(e.target.checked)} /> 書き込みを失敗させる
        </label>
        <label>
          <input type="checkbox" checked={useMemoRow} onChange={(e) => setUseMemoRow(e.target.checked)} />{" "}
          行をmemoで包む
        </label>
        <button type="button" onClick={() => actions.crowd()}>
          ほかの人に投票してもらう(10秒)
        </button>
      </div>
      <div className="bar">
        <input
          ref={search}
          type="search"
          placeholder="質問を検索"
          aria-label="検索"
          defaultValue={query}
          onChange={() => navigate(slow)}
        />
      </div>
      <Suspense fallback={<p className="empty">読み込み中…</p>}>
        <Questions
          query={query}
          initial={initial}
          net={{ slow, fail }}
          pending={searching}
          RowView={useMemoRow ? MemoRow : Row}
        />
      </Suspense>
      <aside className="hud" ref={hud} />
    </main>
  );
}

type QuestionsProps = {
  query: string;
  initial: Promise<Question[]>;
  net: Net;
  pending: boolean;
  RowView: ComponentType<RowProps>;
};

function Questions({ query, initial, net, pending, RowView }: QuestionsProps) {
  const first = use(initial);
  const [live, setLive] = useState<{ query: string; list: Question[] } | null>(null);
  const [error, setError] = useState("");

  // 検索語が変わった直後は、新しい接続からデータが届くまでサーバーが描いた一覧を使う。
  const source = live?.query === query ? live.list : first;

  // 仮の値を元の一覧に重ねる。transitionが終わると、成功でも失敗でも元の一覧に戻る。
  const [questions, guess] = useOptimistic(source);

  useEffect(() => {
    const events = new EventSource(`/api/stream?${new URLSearchParams({ q: query })}`);
    events.onmessage = (e) => setLive({ query, list: JSON.parse(e.data) });
    return () => events.close();
  }, [query]);

  function mutate(update: (list: Question[]) => Question[], send: () => Promise<Question>) {
    setError("");
    startTransition(async () => {
      guess(update);
      try {
        const saved = await send();
        // 本物の一覧にも反映しておく。これがないと、配信が届くまで一瞬だけ古い値に戻る。
        startTransition(() =>
          setLive((prev) => ({ query, list: upsert(prev?.query === query ? prev.list : first, saved) })),
        );
      } catch {
        startTransition(() => setError(FAILED_MESSAGE));
      }
    });
  }

  // questionsを読まないのがポイント。読むと票が動くたびに別の関数になり、memoが効かなくなる。
  function vote(id: string, votes: number) {
    mutate((list) => setVotes(list, id, votes), () => actions.vote(id, net));
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const input = e.currentTarget.elements.namedItem("text") as HTMLInputElement;
    const text = input.value;
    if (!text.trim()) return;
    const id = crypto.randomUUID();
    const expected = { id, text, author: "あなた", votes: 0, createdAt: Date.now() };
    mutate((list) => upsert(list, expected), () => actions.post(id, text, net));
    input.value = "";
  }

  useEffect(() => trace("component", "一覧(Questions)の再実行"));

  return (
    <>
      <form className="bar" onSubmit={submit}>
        <input type="text" name="text" placeholder="質問を書く" maxLength={200} aria-label="質問" />
        <button type="submit">投稿</button>
      </form>
      <p className={error ? "status error" : "status"} role="status">
        {error}
      </p>
      <ul className={pending ? "list pending" : "list"}>
        {questions.length === 0 && <li className="empty">質問がありません</li>}
        {questions.map((q) => (
          <RowView key={q.id} id={q.id} text={q.text} author={q.author} votes={q.votes} onVote={vote} />
        ))}
      </ul>
    </>
  );
}

// 票は減らないので、仮の値と配信された値の大きい方を取れば二重に数えずに済む。
function upsert(list: Question[], next: Question): Question[] {
  if (!list.some((q) => q.id === next.id)) return [next, ...list];
  return setVotes(list, next.id, next.votes);
}

function setVotes(list: Question[], id: string, votes: number): Question[] {
  return list.map((q) => (q.id === id ? { ...q, votes: Math.max(q.votes, votes) } : q));
}

type RowProps = {
  id: string;
  text: string;
  author: string;
  votes: number;
  onVote: (id: string, votes: number) => void;
};

// 一覧が変わるたびに、この関数は全行ぶん動き直す。DOMへの書き込みはReactが差分だけに絞る。
function Row({ id, text, author, votes, onVote }: RowProps) {
  const row = useRef<HTMLLIElement>(null);
  useEffect(() => trace("component", "Row関数の実行", row.current)); // 計測用

  return (
    <li className="row" ref={row}>
      <p>
        {text}
        <small>{author}</small>
      </p>
      <button type="button" className="vote" onClick={() => onVote(id, votes + 1)}>
        ▲ <span className="votes">{votes}</span>
      </button>
    </li>
  );
}

// 渡す値が前回と同じ行は、関数の実行ごと飛ばす。
const MemoRow = memo(Row);
