export type Question = {
  id: string;
  text: string;
  author: string;
  votes: number;
  createdAt: number;
};

/** 画面のスイッチ。通信の遅延と失敗をわざと起こして、挙動を見るためのもの。 */
export type Net = { slow: boolean; fail: boolean };

export const FAILED_MESSAGE = "サーバーが失敗を返したので、画面を元に戻しました";

export { mountHud, trace } from "./trace.ts";
