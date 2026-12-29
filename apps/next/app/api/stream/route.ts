import { watchQuestions } from "@board/shared/server";
import type { NextRequest } from "next/server";

// 一覧が変わるたびに送るServer-Sent Events。Solid版ではbroadcast()がこの役目を持つ。
export function GET(request: NextRequest) {
  const source = watchQuestions(request.nextUrl.searchParams.get("q") ?? "");
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async pull(controller) {
      const { done, value } = await source.next();
      if (done) controller.close();
      else controller.enqueue(encoder.encode(`data: ${JSON.stringify(value)}\n\n`));
    },
    async cancel() {
      await source.return?.();
    },
  });
  return new Response(body, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform" },
  });
}
