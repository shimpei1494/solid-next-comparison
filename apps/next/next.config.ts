import type { NextConfig } from "next";

const config: NextConfig = {
  reactCompiler: true,
  transpilePackages: ["@board/shared"],
  // 開発時の二重実行を止め、画面の実行回数をSolid版と比べられるようにする。
  reactStrictMode: false,
};

export default config;
