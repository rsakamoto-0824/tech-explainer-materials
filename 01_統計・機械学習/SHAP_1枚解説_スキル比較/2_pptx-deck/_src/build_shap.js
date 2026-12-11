/**
 * build_shap.js — pptx-deck-plugin（create-deck スキル）で作る「SHAP：理論と図解を並べた1枚」
 *
 * 内容: ../../共通の内容.md（4つの段。各段の左に理論、右に図）
 * 数値: ../../_src/shap_values.json（shap_ishigami.py の出力）を読み込んで図に使う
 * 作りは Sobol の「理論と図解」（../../../Sobol感度解析_スライド作成スキル比較/2_pptx-deck/_src/build_theory_figure.js）と同じ。
 * 実行: node build_shap.js → python3 postprocess.py
 * 必要: npm の pptxgenjs（NODE_PATH で場所を渡す）
 */

const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");

const BRAND = {
  primary: "00897B", secondary: "00695C", dark: "212121", light: "FFFFFF",
  lightBg: "F1F8F6", accent: "FF6F00", muted: "B0BEC5", font: "Meiryo UI",
};
const FONT = BRAND.font;
const BODY_COLOR = "333333";
const DECK_LABEL = "SHAP：理論と図解  |  pptx-deck-plugin で作成  |  2026-12-11  |  数値：_src/shap_ishigami.py（厳密計算）";
const OUTPUT_PATH = path.join(__dirname, "..", "SHAP_理論と図解_pptx-deck.building.pptx");
const VALUES = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "_src", "shap_values.json"), "utf8"));

const THEORY_X = 0.3;
const THEORY_W = 4.75;
const FIGURE_X = 5.2;
const FIGURE_W = 4.5;
const ROW_TOP = 1.17;
const ROW_H = 0.8;
const ROW_GAP = 0.06;

const pres = new pptxgen();
pres.layout = "LAYOUT_16x9";
pres.author = "rsakamoto";
pres.title = "SHAP：理論と図解";

/** 「φ_{i}」→ 下付き、「2^{d}」→ 上付きのランに分ける */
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

function lineParagraphs(lines) {
  const paragraphs = [];
  lines.forEach((line, index) => {
    const runs = richRuns(line, index === 0 ? { bold: true, color: BRAND.secondary } : {});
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

function addRow(slide, index, theoryLines) {
  const y = ROW_TOP + index * (ROW_H + ROW_GAP);
  rect(slide, THEORY_X, y, THEORY_W, ROW_H, BRAND.light, "E0E0E0");
  rect(slide, THEORY_X, y, 0.06, ROW_H, BRAND.primary);
  slide.addText(lineParagraphs(theoryLines), {
    x: THEORY_X + 0.14, y: y + 0.04, w: THEORY_W - 0.2, h: ROW_H - 0.08,
    fontSize: 9.5, fontFace: FONT, color: BODY_COLOR, margin: 0, valign: "middle", paraSpaceAfter: 1,
  });
  rect(slide, FIGURE_X - 0.05, y, FIGURE_W + 0.05, ROW_H, BRAND.light, "E0E0E0");
  slide.addText("▶", { x: THEORY_X + THEORY_W, y, w: 0.15, h: ROW_H, fontSize: 9, color: BRAND.primary, align: "center", valign: "middle", margin: 0 });
  return y;
}

const shap = VALUES.shap_exact;
const baseline = VALUES.baseline_E_f;
const prediction = VALUES.prediction_f_x;

const slide = pres.addSlide();
slide.background = { color: BRAND.lightBg };

// ── ヘッダー ───────────────────────────────────────────────────
rect(slide, 0, 0, 10, 0.85, BRAND.primary);
slide.addText("SHAP：1件の予測を「平均からのずれ」として入力ごとの寄与に分ける", {
  x: 0.3, y: 0.08, w: 9.4, h: 0.48, fontSize: 18, fontFace: FONT, bold: true, color: BRAND.light, valign: "middle", margin: 0,
});
slide.addText("理論（左）と図解（右）  |  例：Ishigami 関数の1点 x = (π/2, π/2, π)、平均 E[f] = 3.5、予測 f(x) = 17.7409", {
  x: 0.3, y: 0.56, w: 9.4, h: 0.22, fontSize: 10, fontFace: FONT, color: "DDDDDD", valign: "middle", margin: 0,
});
label(slide, "理論（式・定義）", THEORY_X, 0.92, THEORY_W, 0.22, { bold: true, color: BRAND.secondary, fontSize: 10 });
label(slide, "図解", FIGURE_X, 0.92, FIGURE_W, 0.22, { bold: true, color: BRAND.secondary, fontSize: 10 });

// ── 段1：Shapley 値の定義（x₁ を加える前の仲間 S と重み） ─────────────
{
  const y = addRow(slide, 0, [
    "① Shapley 値の定義",
    "φ_{i} = Σ_{S⊆F∖i} |S|!(d−|S|−1)!/d! × [v(S∪i) − v(S)]",
    "v(S) = E[f(x_{S}, X_{~S})]。i を後から加えたときの増え方を、順番すべてで平均",
  ]);
  label(slide, "d = 3 で x₁ を加えるとき：前にいる仲間 S と重み（幅＝重み）", FIGURE_X + 0.05, y + 0.06, FIGURE_W, 0.2, { color: "777777", fontSize: 8 });
  const totalW = FIGURE_W - 0.1;
  const coalitions = [["∅", 1 / 3, BRAND.primary], ["{x₂}", 1 / 6, BRAND.secondary], ["{x₃}", 1 / 6, BRAND.secondary], ["{x₂, x₃}", 1 / 3, BRAND.primary]];
  const fractions = ["1/3", "1/6", "1/6", "1/3"];
  let x = FIGURE_X + 0.05;
  coalitions.forEach(([name, weight, color], index) => {
    const width = totalW * weight;
    rect(slide, x, y + 0.3, width - 0.04, 0.3, color);
    label(slide, `${name}  ${fractions[index]}`, x + 0.06, y + 0.3, width - 0.1, 0.3, { color: BRAND.light, bold: true });
    x += width;
  });
  label(slide, "それぞれで「x₁ を加えた増え方」を測り、重みで平均", FIGURE_X + 0.05, y + 0.62, FIGURE_W, 0.16, { fontSize: 8, color: "777777" });
}

// ── 段2：加法性（積み上げの滝グラフ） ─────────────────────────────
{
  const y = addRow(slide, 1, [
    "② 加法性：寄与を足すと予測になる",
    "f(x) = E[f(X)] + Σ φ_{i}",
    `${prediction.toFixed(4)} = ${baseline.toFixed(1)} + ${shap.x2.toFixed(4)} + ${shap.x3.toFixed(4)} + ${shap.x1.toFixed(4)}`,
  ]);
  const scale = (FIGURE_W - 0.95) / prediction;
  const startX = FIGURE_X + 0.05;
  const parts = [["平均 3.5", baseline, BRAND.muted], [`x₂ +${shap.x2.toFixed(2)}`, shap.x2, BRAND.secondary], [`x₃ +${shap.x3.toFixed(2)}`, shap.x3, BRAND.accent], [`x₁ +${shap.x1.toFixed(2)}`, shap.x1, BRAND.primary]];
  let x = startX;
  parts.forEach(([name, value, color], index) => {
    const width = value * scale;
    const rowY = y + 0.1 + index * 0.13;
    rect(slide, x, rowY, width, 0.11, color);
    label(slide, name, x + width + 0.04, rowY - 0.03, 1.2, 0.17, { fontSize: 8 });
    x += width;
  });
  rect(slide, startX, y + 0.66, prediction * scale, 0.04, BRAND.dark);
  label(slide, `予測 f(x) = ${prediction.toFixed(2)}`, startX + prediction * scale + 0.04, y + 0.6, 1.0, 0.16, { fontSize: 8, bold: true });
}

// ── 段3：組み合わせ（交互作用）の分け方 ────────────────────────────
{
  const y = addRow(slide, 2, [
    "③ 組み合わせ（交互作用）の項は2人で分ける",
    "0.1 x_{3}^{4} sin x_{1} を x₁ と x₃ の Shapley 値で分割",
    `φ₁ = 単独 ${VALUES.x1_breakdown.own_term_sin_x1.toFixed(4)} + 取り分 ${VALUES.x1_breakdown.share_of_interaction.toFixed(4)}、φ₃ = 取り分 ${VALUES.x3_share_of_interaction.toFixed(4)}`,
  ]);
  const scale = 0.3;
  const startX = FIGURE_X + 0.35;
  label(slide, "x₁", FIGURE_X + 0.05, y + 0.12, 0.3, 0.2, { bold: true });
  rect(slide, startX, y + 0.14, VALUES.x1_breakdown.own_term_sin_x1 * scale, 0.18, BRAND.primary);
  rect(slide, startX + VALUES.x1_breakdown.own_term_sin_x1 * scale, y + 0.14, VALUES.x1_breakdown.share_of_interaction * scale, 0.18, BRAND.accent);
  label(slide, "x₃", FIGURE_X + 0.05, y + 0.42, 0.3, 0.2, { bold: true });
  rect(slide, startX, y + 0.44, VALUES.x3_share_of_interaction * scale, 0.18, BRAND.accent);
  label(slide, "■ 単独の項", FIGURE_X + 2.7, y + 0.1, 1.6, 0.18, { fontSize: 8, color: BRAND.primary, bold: true });
  label(slide, "■ 組み合わせの取り分", FIGURE_X + 2.7, y + 0.28, 1.7, 0.18, { fontSize: 8, color: BRAND.accent, bold: true });
  label(slide, "x₃ は単独では平均を動かさない（Sobol の S₃ ≈ 0）", FIGURE_X + 0.35, y + 0.63, 4.1, 0.16, { fontSize: 8, color: "777777" });
}

// ── 段4：計算方法と注意点 ──────────────────────────────────────────
{
  const y = addRow(slide, 3, [
    "④ 計算方法と注意点",
    "部分集合は 2^{d} 通り → KernelSHAP（近似）・TreeSHAP（木で厳密）",
    "背景データ・入力の相関で値が変わる。寄与であって因果ではない",
  ]);
  const counts = [["d = 3", 8, "8"], ["d = 10", 1024, "1,024"], ["d = 20", 1048576, "約105万"], ["d = 30", 1073741824, "約10.7億"]];
  const maxLog = Math.log10(1073741824);
  const barMaxW = 2.6;
  counts.forEach(([name, count, text], index) => {
    const rowY = y + 0.07 + index * 0.16;
    label(slide, name, FIGURE_X + 0.05, rowY, 0.6, 0.15, { fontSize: 8 });
    rect(slide, FIGURE_X + 0.65, rowY + 0.03, Math.max(barMaxW * Math.log10(count) / maxLog, 0.05), 0.1, index >= 2 ? BRAND.accent : BRAND.primary);
    label(slide, text, FIGURE_X + 0.72 + barMaxW * Math.log10(count) / maxLog, rowY, 0.9, 0.15, { fontSize: 8 });
  });
  label(slide, "部分集合の数（対数の長さ）", FIGURE_X + 2.9, y + 0.05, 1.55, 0.16, { fontSize: 8, color: "777777", align: "right" });
}

// ── 確かめと結論 ───────────────────────────────────────────────────
rect(slide, 0.3, 4.6, 9.4, 0.3, BRAND.light, "E0E0E0");
slide.addText(`計算：v(S) は介入型（残りの入力を U(−π, π) で平均）。期待値を式で厳密に計算し、背景データ200万件で計算し直した値との差は最大 ${VALUES.max_abs_difference_exact_vs_sampled}`, {
  x: 0.42, y: 4.6, w: 9.2, h: 0.3, fontSize: 9, fontFace: FONT, color: BODY_COLOR, valign: "middle", margin: 0,
});
rect(slide, 0.3, 4.95, 9.4, 0.36, BRAND.dark);
slide.addText("結論：SHAP は1件の予測を入力ごとの寄与に分け、その合計は「予測 − 平均」にぴったり一致する", {
  x: 0.45, y: 4.95, w: 9.2, h: 0.36, fontSize: 11.5, fontFace: FONT, bold: true, color: BRAND.light, valign: "middle", margin: 0,
});

rect(slide, 0, 5.38, 10, 0.25, BRAND.light, "E0E0E0");
slide.addText(DECK_LABEL, { x: 0.2, y: 5.39, w: 9.6, h: 0.22, fontSize: 8, fontFace: FONT, color: "888888", valign: "middle", margin: 0 });

pres.writeFile({ fileName: OUTPUT_PATH })
  .then(() => console.log("✓  " + OUTPUT_PATH + " created"))
  .catch((error) => { console.error("Error:", error); process.exit(1); });
