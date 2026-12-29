import { listQuestions } from "@board/shared/server";
import { Board } from "./board";

type Props = { searchParams: Promise<{ q?: string | string[]; slow?: string }> };

// サーバーだけで動くコンポーネント。検索条件はURLに持ち、変わるたびにここが動き直す。
export default async function Page({ searchParams }: Props) {
  const { q, slow } = await searchParams;
  const query = typeof q === "string" ? q : "";
  // awaitせずPromiseのまま渡すと、画面の枠が先に届き、一覧はSuspenseの中に後から届く。
  const initial = listQuestions(query, slow === "1");
  return <Board query={query} slow={slow === "1"} initial={initial} />;
}
