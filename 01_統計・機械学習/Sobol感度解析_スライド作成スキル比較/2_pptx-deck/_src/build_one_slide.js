/**
 * build_one_slide.js — pptx-deck-plugin（create-deck スキル）の手順で作る「Sobol感度解析を1枚で」
 *
 * 内容: ../../共通の内容_1枚.md（見出し・5つの区画・結論）
 * 6枚版（build_deck.js）と同じブランド・ヘッダー・カードの作りを使う。1枚だけの依頼なので、
 * スキルの既定の表紙とまとめ型は使わない。
 * 実行: node build_one_slide.js → python3 postprocess.py Sobol感度解析_1枚_pptx-deck
 * 必要: npm の pptxgenjs（NODE_PATH で場所を渡す）
 */

const path = require("path");
const pptxgen = require("pptxgenjs");

const BRAND = {
  primary: "00897B", secondary: "00695C", dark: "212121", light: "FFFFFF",
  lightBg: "F1F8F6", accent: "FF6F00", font: "Meiryo UI",
};
const FONT = BRAND.font;
const BODY_COLOR = "444444";
const CARD_BODY_SIZE = 10.5;
const DECK_LABEL = "Sobol感度解析を1枚で  |  pptx-deck-plugin で作成  |  2026-12-11  |  数値：sobol-sensitivity-analyzer run_sobol.py check";
const OUTPUT_PATH = path.join(__dirname, "..", "Sobol感度解析_1枚_pptx-deck.building.pptx");

const pres = new pptxgen();
pres.layout = "LAYOUT_16x9"; // 10 × 5.625 インチ
pres.author = "rsakamoto";
pres.title = "Sobol感度解析を1枚で";

/** 「S_{Ti}」→ 下付き、「x^{4}」→ 上付きのランに分ける */
function richRuns(text, baseOptions) {
  const runs = [];
  const pattern = /([_^])\{([^}]*)\}/g;
  let last = 0;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) runs.push({ text: text.slice(last, match.index), options: { ...baseOptions } });
    const scriptOption = match[1] === "_" ? { subscript: true } : { superscript: true };
    runs.push({ text: match[2], options: { ...baseOptions, ...scriptOption } });
    last = pattern.lastIndex;
  }
  if (last < text.length) runs.push({ text: text.slice(last), options: { ...baseOptions } });
  return runs;
}

/** 箇条書き。bullet は各段落の先頭ランだけに付ける（pptxgenjs の pPr 重複対策） */
function bulletParagraphs(lines) {
  const paragraphs = [];
  lines.forEach((line, index) => {
    const runs = richRuns(line, {});
    runs[0].options.bullet = { indent: 10 };
    if (index < lines.length - 1) runs[runs.length - 1].options.breakLine = true;
    paragraphs.push(...runs);
  });
  return paragraphs;
}

function addCard(slide, box, number, title, lines, accentColor) {
  const color = accentColor || BRAND.primary;
  slide.addShape(pres.shapes.RECTANGLE, {
    ...box, fill: { color: BRAND.light }, line: { color: "E0E0E0", width: 0.5 },
    shadow: { type: "outer", color: "000000", blur: 4, offset: 2, angle: 135, opacity: 0.08 },
  });
  slide.addShape(pres.shapes.RECTANGLE, { x: box.x, y: box.y, w: 0.06, h: box.h, fill: { color }, line: { color } });
  slide.addText(richRuns(number + "  " + title, {}), {
    x: box.x + 0.14, y: box.y + 0.07, w: box.w - 0.2, h: 0.28,
    fontSize: 11.5, fontFace: FONT, bold: true, color, margin: 0,
  });
  slide.addText(bulletParagraphs(lines), {
    x: box.x + 0.14, y: box.y + 0.4, w: box.w - 0.22, h: box.h - 0.46,
    fontSize: CARD_BODY_SIZE, fontFace: FONT, color: BODY_COLOR, margin: 0, valign: "top",
    paraSpaceAfter: 2,
  });
}

const slide = pres.addSlide();
slide.background = { color: BRAND.lightBg };

// ── ヘッダー（見出し） ─────────────────────────────────────────
slide.addShape(pres.shapes.RECTANGLE, { x: 0, y: 0, w: 10, h: 0.85, fill: { color: BRAND.primary }, line: { color: BRAND.primary } });
slide.addText(richRuns("Sobol感度解析は、出力の分散を入力ごとの取り分に分け、S_{Ti} − S_{i} で交互作用まで読む", {}), {
  x: 0.3, y: 0.08, w: 9.4, h: 0.48, fontSize: 16, fontFace: FONT, bold: true, color: BRAND.light, valign: "middle", margin: 0,
});
slide.addText("Sobol感度解析を1枚で：目的 → 分散分解 → 2つの指数 → 推定方法 → 例 → 注意点", {
  x: 0.3, y: 0.56, w: 9.4, h: 0.22, fontSize: 10, fontFace: FONT, color: "DDDDDD", valign: "middle", margin: 0,
});

// ── 上段：仕組み（3枚のカード） ────────────────────────────────
const TOP_Y = 1.0;
const TOP_H = 1.78;
const TOP_W = 3.05;
const GAP = 0.12;
addCard(slide, { x: 0.3, y: TOP_Y, w: TOP_W, h: TOP_H }, "①", "目的と分散分解", [
  "どの入力を管理すれば出力が一番安定するかを、範囲全体で調べる",
  "入力が独立なら V(Y) = ΣV_{i} + ΣV_{ij} + … + V_{12…d}",
  "V_{i}：単独の分、V_{ij}…：組み合わせの分",
]);
addCard(slide, { x: 0.3 + TOP_W + GAP, y: TOP_Y, w: TOP_W, h: TOP_H }, "②", "2つの指数", [
  "一次効果 S_{i} = V_{i} / V(Y)：単独の取り分",
  "総合効果 S_{Ti}：その入力が関わる分すべて",
  "S_{Ti} − S_{i} が交互作用。S_{Ti} ≈ 0 なら固定してよい",
], BRAND.accent);
addCard(slide, { x: 0.3 + 2 * (TOP_W + GAP), y: TOP_Y, w: TOP_W, h: TOP_H }, "③", "推定方法", [
  "行列 A・B（N 行 × d 列、Sobol列）を作る",
  "A の i 列目を B に入れ替えた A_{B}^{(i)} を d 個",
  "合計 N(d+2) 回の計算。S_{i} は Saltelli 2010、S_{Ti} は Jansen 1999",
]);

// ── 下段左：例（Ishigami 関数の表） ─────────────────────────────
const BOTTOM_Y = 2.92;
const BOTTOM_H = 1.84;
const TABLE_W = 5.3;
slide.addShape(pres.shapes.RECTANGLE, {
  x: 0.3, y: BOTTOM_Y, w: TABLE_W, h: BOTTOM_H, fill: { color: BRAND.light }, line: { color: "E0E0E0", width: 0.5 },
});
slide.addShape(pres.shapes.RECTANGLE, { x: 0.3, y: BOTTOM_Y, w: 0.06, h: BOTTOM_H, fill: { color: BRAND.secondary }, line: { color: BRAND.secondary } });
slide.addText("④  例：Ishigami 関数（a = 7、b = 0.1、N = 8192、40,960 回）", {
  x: 0.44, y: BOTTOM_Y + 0.07, w: TABLE_W - 0.2, h: 0.28, fontSize: 11.5, fontFace: FONT, bold: true, color: BRAND.secondary, margin: 0,
});
const headerCell = (text) => ({ text: richRuns(text, {}), options: { bold: true, color: BRAND.light, fill: { color: BRAND.secondary }, align: "center" } });
const cell = (text, highlight) => ({ text, options: { align: "center", color: highlight ? BRAND.accent : BODY_COLOR, bold: !!highlight } });
slide.addTable([
  ["入力", "S_{1} 推定", "S_{1} 理論", "S_{T} 推定", "S_{T} 理論"].map(headerCell),
  [cell("x₁"), cell("0.3138"), cell("0.3139"), cell("0.5573"), cell("0.5576")],
  [cell("x₂"), cell("0.4424"), cell("0.4424"), cell("0.4424"), cell("0.4424")],
  [cell("x₃", true), cell("0.0001", true), cell("0.0000"), cell("0.2437", true), cell("0.2437")],
], {
  x: 0.44, y: BOTTOM_Y + 0.42, w: TABLE_W - 0.28, colW: [0.8, 1.05, 1.05, 1.06, 1.06],
  fontSize: 10, fontFace: FONT, border: { type: "solid", pt: 0.5, color: "D0D7D5" }, rowH: 0.26, margin: 0.02,
});
slide.addText(richRuns("理論値との差は最大 0.0003。x₂ は単独の効果だけ（S_{1} = S_{T}）", {}), {
  x: 0.44, y: BOTTOM_Y + 1.5, w: TABLE_W - 0.28, h: 0.25, fontSize: 9, fontFace: FONT, color: "666666", margin: 0,
});

// ── 下段右：注意点 ─────────────────────────────────────────────
addCard(slide, { x: 0.3 + TABLE_W + GAP, y: BOTTOM_Y, w: 10 - 0.3 - (0.3 + TABLE_W + GAP), h: BOTTOM_H }, "⑤", "注意点", [
  "入力の独立性：相関があると分解が一つに決まらない → Shapley 効果などを検討",
  "サンプル数：N(d+2) 回。N は 2 のべき乗",
  "小さい指数はノイズに埋もれる。N/4・N/2・N で値が落ち着くかを見る",
], BRAND.accent);

// ── 結論（1文） ────────────────────────────────────────────────
slide.addShape(pres.shapes.RECTANGLE, { x: 0.3, y: 4.86, w: 9.4, h: 0.42, fill: { color: BRAND.dark }, line: { color: BRAND.dark } });
slide.addText(richRuns("結論：x₃ は一次効果 0.0001 でも総合効果 0.2437。一次効果だけでは見落とすので、S_{Ti} と並べて読む", {}), {
  x: 0.45, y: 4.86, w: 9.2, h: 0.42, fontSize: 11.5, fontFace: FONT, bold: true, color: BRAND.light, valign: "middle", margin: 0,
});

// ── フッター ───────────────────────────────────────────────────
slide.addShape(pres.shapes.RECTANGLE, { x: 0, y: 5.38, w: 10, h: 0.25, fill: { color: BRAND.light }, line: { color: "E0E0E0" } });
slide.addText(DECK_LABEL, { x: 0.2, y: 5.39, w: 9.6, h: 0.22, fontSize: 8, fontFace: FONT, color: "888888", valign: "middle", margin: 0 });

pres.writeFile({ fileName: OUTPUT_PATH })
  .then(() => console.log("✓  " + OUTPUT_PATH + " created"))
  .catch((error) => { console.error("Error:", error); process.exit(1); });
