import type { Net, Question } from "./index.ts";

// サーバーのメモリ上だけのデータ置き場。再起動すると初期データに戻る。
type Db = {
  questions: Question[];
  listeners: Set<() => void>;
  crowd?: ReturnType<typeof setInterval>;
};

function seed(): Question[] {
  const rows: [string, string, number][] = [
    ["Solid 2.0ではcreateResourceの代わりに何を使いますか?", "haru", 12],
    ["React Compilerがあれば細かい更新は不要になりますか?", "ken", 9],
    ["サーバー関数とRoute Handlerはどう使い分けますか?", "mio", 7],
    ["楽観的更新が失敗したら画面はどうなりますか?", "sora", 5],
    ["コンポーネントが1回しか動かないとはどういう意味ですか?", "yui", 4],
    ["Suspenseとの違いを教えてください", "ren", 3],
    ["ストアとシグナルはどちらから学ぶべきですか?", "aoi", 2],
    ["Next.jsでリアルタイム更新をするには?", "riku", 1],
  ];
  const now = Date.now();
  return rows.map(([text, author, votes], i) => ({
    id: `q${i + 1}`,
    text,
    author,
    votes,
    createdAt: now - i * 60_000,
  }));
}

// Next.jsはページ・Server Action・Route Handlerを別々に束ねるので、
// モジュール変数ではなくglobalThisに置いて1つだけにする。
const g = globalThis as typeof globalThis & { __boardDb?: Db };
const db: Db = (g.__boardDb ??= { questions: seed(), listeners: new Set() });

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function changed() {
  for (const listener of [...db.listeners]) listener();
}

function find(query: string): Question[] {
  const q = query.trim().toLowerCase();
  return db.questions
    .filter((x) => !q || x.text.toLowerCase().includes(q) || x.author.toLowerCase().includes(q))
    .map((x) => ({ ...x }));
}

async function applyNet(net: Net) {
  if (net.slow) await sleep(1500);
  if (net.fail) throw new Error("わざと失敗させました");
}

export async function listQuestions(query: string, slow: boolean): Promise<Question[]> {
  if (slow) await sleep(1500);
  return find(query);
}

export async function addVote(id: string, net: Net): Promise<Question> {
  await applyNet(net);
  const question = db.questions.find((x) => x.id === id);
  if (!question) throw new Error("質問が見つかりません");
  question.votes++;
  changed();
  return { ...question };
}

export async function addQuestion(id: string, text: string, net: Net): Promise<Question> {
  await applyNet(net);
  const body = String(text).trim().slice(0, 200);
  if (!body) throw new Error("質問が空です");
  if (db.questions.some((x) => x.id === id)) throw new Error("同じIDの質問があります");
  const question = { id: String(id), text: body, author: "あなた", votes: 0, createdAt: Date.now() };
  db.questions.unshift(question);
  changed();
  return { ...question };
}

/** 10秒間、0.5秒ごとにランダムな質問へ票を入れる「ほかの参加者」。 */
export async function startCrowd(): Promise<void> {
  if (db.crowd) return;
  let left = 20;
  db.crowd = setInterval(() => {
    const question = db.questions[Math.floor(Math.random() * db.questions.length)];
    if (question) question.votes++;
    changed();
    if (--left === 0) {
      clearInterval(db.crowd);
      db.crowd = undefined;
    }
  }, 500);
}

/**
 * 今の一覧を最初に返し、変わるたびに最新の一覧を返し続ける。
 * 待っている間でもreturn()ですぐ購読を外せるよう、ジェネレーターではなく手書きにしている。
 */
export function watchQuestions(query: string, slow = false): AsyncIterableIterator<Question[]> {
  let dirty = true;
  let first = true;
  let done = false;
  let wake: (() => void) | undefined;
  const listener = () => {
    dirty = true;
    wake?.();
  };
  db.listeners.add(listener);

  return {
    [Symbol.asyncIterator]() {
      return this;
    },
    async next() {
      if (first && slow) await sleep(1500);
      first = false;
      while (!dirty && !done) await new Promise<void>((r) => (wake = r));
      if (done) return { done: true, value: undefined };
      dirty = false;
      return { done: false, value: find(query) };
    },
    async return() {
      done = true;
      db.listeners.delete(listener);
      wake?.();
      return { done: true, value: undefined };
    },
  };
}
