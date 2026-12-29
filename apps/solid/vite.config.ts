import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({
  // startがSolidStartの後継。index.htmlもエントリーファイルも要らない。
  // nodeServerはnodeでそのまま動くサーバーをdist/server/node.jsに出力する。
  // serverFunctionsを有効にしないと"use server"が無視され、サーバー用の処理がブラウザに入ってしまう。
  plugins: [solid({ start: { nodeServer: true }, ssr: true, serverFunctions: true })],
  server: { port: 3000 },
});
