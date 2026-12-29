import { HydrationScript } from "@solidjs/web";
import type { ParentProps } from "solid-js";

export default function Document(props: ParentProps) {
  return (
    <html lang="ja">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/icon.svg" />
        <title>Q&Aボード (Solid 2.0)</title>
        <HydrationScript />
      </head>
      <body data-app="solid">{props.children}</body>
    </html>
  );
}
