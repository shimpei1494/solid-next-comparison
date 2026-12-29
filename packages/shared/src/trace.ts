// 「どのコードが何回動いたか」を数えて光らせる計測用の道具。
// フレームワークの描画に影響しないよう、素のDOM操作だけで書いている。

type Kind = "component" | "binding";

const counts = new Map<string, { kind: Kind; n: number }>();
let hud: HTMLElement | undefined;

/**
 * component: コンポーネント関数が動いた(オレンジの枠)
 * binding:   値を表示している1か所だけが動いた(緑)
 */
export function trace(kind: Kind, label: string, el?: Element | null) {
  const entry = counts.get(label) ?? { kind, n: 0 };
  entry.n++;
  counts.set(label, entry);
  if (el instanceof HTMLElement) {
    const color = kind === "component" ? "#f97316" : "#22c55e";
    el.animate([{ boxShadow: `0 0 0 3px ${color}` }, { boxShadow: "0 0 0 3px transparent" }], 700);
  }
  draw();
}

function draw() {
  if (!hud) return;
  hud.replaceChildren(
    ...[...counts].map(([label, { kind, n }]) => {
      const row = document.createElement("div");
      row.className = `hud-row ${kind}`;
      const name = document.createElement("span");
      name.textContent = label;
      const value = document.createElement("b");
      value.textContent = String(n);
      value.dataset.count = label;
      row.append(name, value);
      return row;
    }),
  );
}

/** 計測パネルを要素の中に作る。戻り値は後片付け。 */
export function mountHud(root: HTMLElement) {
  const reset = document.createElement("button");
  reset.type = "button";
  reset.textContent = "回数をリセット";
  reset.onclick = () => {
    for (const entry of counts.values()) entry.n = 0;
    draw();
  };
  const body = document.createElement("div");
  root.replaceChildren(body, reset);
  hud = body;
  draw();
  return () => {
    hud = undefined;
    root.replaceChildren();
  };
}
