/**
 * build_theory_figure.js — pptx-deck-plugin（create-deck スキル）で作る「理論と図解を並べた1枚」
 *
 * 内容: ../../共通の内容_理論と図解.md（4つの段。各段の左に理論、右に図）
 * ブランド・ヘッダー・文字の作りは6枚版（build_deck.js）と同じ。図は PowerPoint の図形で描くので、
 * あとから PowerPoint で動かしたり色を変えたりできる。
 * 実行: node build_theory_figure.js → python3 postprocess.py Sobol感度解析_理論と図解_pptx-deck
 * 必要: npm の pptxgenjs（NODE_PATH で場所を渡す）
 */

const path = require("path");
const pptxgen = require("pptxgenjs");

const BRAND = {
  primary: "00897B", secondary: "00695C", dark: "212121", light: "FFFFFF",
  lightBg: "F1F8F6", accent: "FF6F00", muted: "B0BEC5", font: "Meiryo UI",
};
const FONT = BRAND.font;
const BODY_COLOR = "333333";
const DECK_LABEL = "Sobol感度解析：理論と図解  |  pptx-deck-plugin で作成  |  2026-12-11  |  数値：sobol-sensitivity-analyzer run_sobol.py check";
const OUTPUT_PATH = path.join(__dirname, "..", "Sobol感度解析_理論と図解_pptx-deck.building.pptx");

// 段の配置（インチ）
const THEORY_X = 0.3;
const THEORY_W = 4.75;
const FIGURE_X = 5.2;
const FIGURE_W = 4.5;
const ROW_TOP = 1.17;
const ROW_H = 0.8;
const ROW_GAP = 0.06;

const pres = new pptxgen();
pres.layout = "LAYOUT_16x9"; // 10 × 5.625 インチ
pres.author = "rsakamoto";
pres.title = "Sobol感度解析：理論と図解";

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

/** 複数行の段落。行ごとに breakLine を付ける（bullet は使わない） */
function lineParagraphs(lines, firstLineBold) {
  const paragraphs = [];
  lines.forEach((line, index) => {
    const runs = richRuns(line, index === 0 && firstLineBold ? { bold: true, color: BRAND.secondary } : {});
    if (index < lines.length - 1) runs[runs.length - 1].options.breakLine = true;
    paragraphs.push(...runs);
  });
  return paragraphs;
}

function rect(slide, x, y, w, h, color, lineColor) {
  slide.addShape(pres.shapes.RECTANGLE, { x, y, w, h, fill: { color }, line: { color: lineColor || color, width: 0.75 } });
}

function label(slide, text, x, y, w, h, options) {
  slide.addText(richRuns(text, {}), { x, y, w, h, fontSize: 9, fontFace: FONT, color: BODY_COLOR, margin: 0, valign: "middle", ...options });
}

/** 範囲を示す括弧（上向きなら上辺、下向きなら下辺に横線） */
function bracket(slide, x, y, w, opensDown, color) {
  const tick = 0.08;
  rect(slide, x, y, w, 0.02, color);
  rect(slide, x, opensDown ? y : y - tick, 0.02, tick + 0.02, color);
  rect(slide, x + w - 0.02, opensDown ? y : y - tick, 0.02, tick + 0.02, color);
}

/** 1つの段：左の理論パネルと右の図パネル */
function addRow(slide, index, theoryLines) {
  const y = ROW_TOP + index * (ROW_H + ROW_GAP);
  rect(slide, THEORY_X, y, THEORY_W, ROW_H, BRAND.light, "E0E0E0");
  rect(slide, THEORY_X, y, 0.06, ROW_H, BRAND.primary);
  slide.addText(lineParagraphs(theoryLines, true), {
    x: THEORY_X + 0.14, y: y + 0.04, w: THEORY_W - 0.2, h: ROW_H - 0.08,
    fontSize: 9.5, fontFace: FONT, color: BODY_COLOR, margin: 0, valign: "middle", paraSpaceAfter: 1,
  });
  rect(slide, FIGURE_X - 0.05, y, FIGURE_W + 0.05, ROW_H, BRAND.light, "E0E0E0");
  // 理論から図への矢印（段の対応を示す）
  slide.addText("▶", { x: THEORY_X + THEORY_W, y, w: 0.15, h: ROW_H, fontSize: 9, color: BRAND.primary, align: "center", valign: "middle", margin: 0 });
  return y;
}

const slide = pres.addSlide();
slide.background = { color: BRAND.lightBg };

// ── ヘッダー ───────────────────────────────────────────────────
rect(slide, 0, 0, 10, 0.85, BRAND.primary);
slide.addText("Sobol感度解析：理論（左）と図解（右）を段ごとに対応させて読む", {
  x: 0.3, y: 0.08, w: 9.4, h: 0.48, fontSize: 18, fontFace: FONT, bold: true, color: BRAND.light, valign: "middle", margin: 0,
});
slide.addText("分散分解 → 一次効果と総合効果 → 推定方法 → 例（Ishigami 関数）", {
  x: 0.3, y: 0.56, w: 9.4, h: 0.22, fontSize: 10, fontFace: FONT, color: "DDDDDD", valign: "middle", margin: 0,
});
label(slide, "理論（式・定義）", THEORY_X, 0.92, THEORY_W, 0.22, { bold: true, color: BRAND.secondary, fontSize: 10 });
label(slide, "図解", FIGURE_X, 0.92, FIGURE_W, 0.22, { bold: true, color: BRAND.secondary, fontSize: 10 });

// ── 段1：分散分解 ──────────────────────────────────────────────
{
  const y = addRow(slide, 0, [
    "① 分散分解（入力が独立のとき）",
    "V(Y) = ΣV_{i} + ΣV_{ij} + … + V_{12…d}",
    "V_{i} = V(E[Y | X_{i}])：単独の分　V_{ij}…：組み合わせの分",
  ]);
  const barY = y + 0.3;
  const parts = [["V_{1}", 1.6, BRAND.primary], ["V_{2}", 1.35, BRAND.secondary], ["V_{12}", 1.05, BRAND.accent], ["…", 0.4, BRAND.muted]];
  let x = FIGURE_X + 0.05;
  parts.forEach(([name, width, color]) => {
    rect(slide, x, barY, width - 0.03, 0.3, color);
    label(slide, name, x + 0.06, barY, width - 0.1, 0.3, { color: BRAND.light, bold: true });
    x += width;
  });
  label(slide, "出力の分散 V(Y) を区切る（幅は説明用）", FIGURE_X + 0.05, y + 0.06, FIGURE_W, 0.2, { color: "777777", fontSize: 8 });
}

// ── 段2：一次効果と総合効果 ────────────────────────────────────
{
  const y = addRow(slide, 1, [
    "② 一次効果 S_{i} と総合効果 S_{Ti}",
    "S_{i} = V_{i} / V(Y)　　S_{Ti} = E[V(Y | X_{~i})] / V(Y)",
    "S_{Ti} − S_{i} が交互作用の取り分。S_{Ti} ≈ 0 なら固定してよい",
  ]);
  const x0 = FIGURE_X + 0.05;
  const singleW = 1.8;
  const interactionW = 1.1;
  const otherW = 1.45;
  const barY = y + 0.3;
  rect(slide, x0, barY, singleW - 0.03, 0.22, BRAND.primary);
  rect(slide, x0 + singleW, barY, interactionW - 0.03, 0.22, BRAND.accent);
  rect(slide, x0 + singleW + interactionW, barY, otherW, 0.22, BRAND.muted);
  bracket(slide, x0, y + 0.2, singleW - 0.03, false, BRAND.dark);
  label(slide, "S_{i}：単独の分だけ", x0 + singleW + 0.05, y + 0.08, 2.4, 0.2);
  bracket(slide, x0, y + 0.6, singleW + interactionW - 0.03, true, BRAND.accent);
  label(slide, "S_{Ti}：単独＋組み合わせ", x0 + singleW + interactionW + 0.05, y + 0.55, 1.5, 0.2, { color: BRAND.accent });
}

// ── 段3：推定方法 ──────────────────────────────────────────────
{
  const y = addRow(slide, 2, [
    "③ 推定：Saltelli サンプリングと Jansen 推定",
    "A・B（N 行 × d 列）。A の i 列目を B に替えた A_{B}^{(i)} を d 個 → 計 N(d+2) 回",
    "V_{i} ≈ (1/N)Σ f(B)(f(A_{B}^{(i)}) − f(A))　V_{Ti} ≈ (1/2N)Σ(f(A) − f(A_{B}^{(i)}))^{2}",
  ]);
  const matrixY = y + 0.12;
  const colW = 0.16;
  const colH = 0.5;
  const drawMatrix = (x, colors, name) => {
    colors.forEach((color, column) => rect(slide, x + column * (colW + 0.03), matrixY, colW, colH, color));
    label(slide, name, x, matrixY + colH + 0.01, 0.9, 0.15, { fontSize: 8 });
  };
  const lightA = "B2DFDB";
  drawMatrix(FIGURE_X + 0.1, [lightA, lightA, lightA], "A");
  drawMatrix(FIGURE_X + 0.75, [BRAND.secondary, BRAND.secondary, BRAND.secondary], "B");
  label(slide, "→ 2列目を入れ替え →", FIGURE_X + 1.35, matrixY + 0.12, 1.3, 0.25, { fontSize: 8, align: "center" });
  drawMatrix(FIGURE_X + 2.7, [lightA, BRAND.accent, lightA], "A_{B}^{(2)}");
  label(slide, "f(A)、f(B)、f(A_{B}^{(i)})\n計 N(d+2) 回", FIGURE_X + 3.35, matrixY, 1.15, 0.5, { fontSize: 8.5, bold: true });
}

// ── 段4：例（Ishigami 関数） ───────────────────────────────────
{
  const y = addRow(slide, 3, [
    "④ 例：Ishigami 関数（N = 8192、40,960 回）",
    "Y = sin x_{1} + 7 sin^{2} x_{2} + 0.1 x_{3}^{4} sin x_{1}、x は独立に U(−π, π)",
    "理論値との差は最大 0.0003。x_{3} は S_{1} ≈ 0 でも S_{T} = 0.2437",
  ]);
  const results = [["x₁", 0.3138, 0.5573], ["x₂", 0.4424, 0.4424], ["x₃", 0.0001, 0.2437]];
  const scaleW = 3.2; // 指数 1.0 の長さ（インチ）
  const startX = FIGURE_X + 0.35;
  const rowStep = 0.24;
  results.forEach(([name, firstOrder, totalOrder], index) => {
    const rowY = y + 0.06 + index * rowStep;
    label(slide, name, FIGURE_X + 0.05, rowY, 0.3, 0.2, { bold: true });
    rect(slide, startX, rowY + 0.01, Math.max(firstOrder * scaleW, 0.01), 0.08, BRAND.muted);
    rect(slide, startX, rowY + 0.1, totalOrder * scaleW, 0.08, index === 2 ? BRAND.accent : BRAND.primary);
    label(slide, `S₁ ${firstOrder.toFixed(4)} ／ S_{T} ${totalOrder.toFixed(4)}`, startX + totalOrder * scaleW + 0.08, rowY, 1.6, 0.2, { fontSize: 8 });
  });
  label(slide, "灰 S₁ ／ 色 S_{T}", FIGURE_X + 3.55, y + 0.6, 0.95, 0.16, { fontSize: 8, color: "777777" });
}

// ── 注意点と結論 ───────────────────────────────────────────────
rect(slide, 0.3, 4.6, 9.4, 0.3, BRAND.light, "E0E0E0");
slide.addText(richRuns("注意点：入力の独立性（相関があると分解が一つに決まらない → Shapley 効果など）と、サンプル数（N は 2 のべき乗、N/4・N/2・N で落ち着くか）を確かめる", {}), {
  x: 0.42, y: 4.6, w: 9.2, h: 0.3, fontSize: 9, fontFace: FONT, color: BODY_COLOR, valign: "middle", margin: 0,
});
rect(slide, 0.3, 4.95, 9.4, 0.36, BRAND.dark);
slide.addText(richRuns("結論：x₃ は S₁ 0.0001 でも S_{T} 0.2437。一次効果だけでは見落とすので、S_{Ti} と並べて読む", {}), {
  x: 0.45, y: 4.95, w: 9.2, h: 0.36, fontSize: 11.5, fontFace: FONT, bold: true, color: BRAND.light, valign: "middle", margin: 0,
});

// ── フッター ───────────────────────────────────────────────────
rect(slide, 0, 5.38, 10, 0.25, BRAND.light, "E0E0E0");
slide.addText(DECK_LABEL, { x: 0.2, y: 5.39, w: 9.6, h: 0.22, fontSize: 8, fontFace: FONT, color: "888888", valign: "middle", margin: 0 });

pres.writeFile({ fileName: OUTPUT_PATH })
  .then(() => console.log("✓  " + OUTPUT_PATH + " created"))
  .catch((error) => { console.error("Error:", error); process.exit(1); });
