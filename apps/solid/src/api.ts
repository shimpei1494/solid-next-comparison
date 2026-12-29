import type { Net } from "@board/shared";
import { addQuestion, addVote, startCrowd, watchQuestions } from "@board/shared/server";
import { broadcast } from "@solidjs/web/server-functions";

// "use server"の関数は必ずサーバーで動く。ブラウザから呼ぶと自動で通信になる。

// 値が変わるたびに届き続ける読み取り。引数が同じ人どうしは1本の監視を共有する。
export const watchBoard = broadcast(async (query: string, slow: boolean) => {
  "use server";
  return watchQuestions(query, slow);
});

export async function vote(id: string, net: Net) {
  "use server";
  return addVote(id, net);
}

export async function post(id: string, text: string, net: Net) {
  "use server";
  return addQuestion(id, text, net);
}

export async function crowd() {
  "use server";
  await startCrowd();
}
