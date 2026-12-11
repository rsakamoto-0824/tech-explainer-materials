/**
 * build_deck.js — pptx-deck-plugin（create-deck スキル）の手順で作る「Sobol感度解析とは」
 *
 * 元にしたもの: プラグイン同梱の scripts/build_deck_template.js と references/slide_patterns.md
 * 内容: ../../共通の内容.md（6項目）。スキルの決まりで表紙（最初）とまとめ型（最後）を使う。
 * 実行: node build_deck.js  → ../Sobol感度解析とは_pptx-deck.building.pptx を書き出す
 *       続けて python3 postprocess.py で後処理し、正式な名前に置き換える
 * 必要: npm の pptxgenjs（NODE_PATH で場所を渡す）
 */

const path = require("path");
const pptxgen = require("pptxgenjs");

// ── BRAND CONFIG ───────────────────────────────────────────────
// トーン「technical」→ brand_config.md の Tech Green。文字はユーザーの共通ルールで Meiryo UI。
const BRAND = {
  primary:   "00897B",
  secondary: "00695C",
  dark:      "212121",
  light:     "FFFFFF",
  lightBg:   "F1F8F6",
  accent:    "FF6F00",
  font:      "Meiryo UI",
};
const FONT = BRAND.font;
const MATH_FONT = "Times New Roman";
const DECK_LABEL = "Sobol感度解析とは  |  pptx-deck-plugin で作成  |  2026-12-11";
const OUTPUT_PATH = path.join(__dirname, "..", "Sobol感度解析とは_pptx-deck.building.pptx");

const pres = new pptxgen();
pres.layout = "LAYOUT_16x9"; // 10 × 5.625 インチ
pres.author = "rsakamoto";
pres.title = "Sobol感度解析とは";

// ── 数式の文字列を下付き・上付きのランに分ける ──────────────────
// 「S_{Ti}」→ S と下付きの Ti。「x^{4}」→ 上付き。数式のランは Times New Roman の斜体にしない（読みやすさ優先）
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

/** 箇条書きの段落を作る。bullet は各段落の先頭ランだけに付ける（pptxgenjs の pPr 重複対策） */
function bulletParagraphs(lines, extraOptions) {
  const paragraphs = [];
  lines.forEach((line, index) => {
    const runs = richRuns(line, { ...extraOptions });
    runs[0].options.bullet = true;
    if (index < lines.length - 1) runs[runs.length - 1].options.breakLine = true;
    paragraphs.push(...runs);
  });
  return paragraphs;
}

/** 数式の段落（1行1式） */
function formulaParagraphs(lines, extraOptions) {
  const paragraphs = [];
  lines.forEach((line, index) => {
    const runs = richRuns(line, { fontFace: MATH_FONT, ...extraOptions });
    if (index < lines.length - 1) runs[runs.length - 1].options.breakLine = true;
    paragraphs.push(...runs);
  });
  return paragraphs;
}

// ── HELPERS（テンプレートのまま） ───────────────────────────────
function addHeader(slide, title, subtitle) {
  slide.addShape(pres.shapes.RECTANGLE, {
    x: 0, y: 0, w: 10, h: 0.85,
    fill: { color: BRAND.primary }, line: { color: BRAND.primary },
  });
  slide.addText(richRuns(title, {}), {
    x: 0.35, y: 0.08, w: 9.3, h: 0.48,
    fontSize: 16, fontFace: FONT, bold: true,
    color: BRAND.light, valign: "middle", margin: 0,
  });
  if (subtitle) {
    slide.addText(richRuns(subtitle, {}), {
      x: 0.35, y: 0.56, w: 9.3, h: 0.22,
      fontSize: 10, fontFace: FONT, color: "DDDDDD",
      valign: "middle", margin: 0,
    });
  }
}

function addFooter(slide, pageNum) {
  slide.addShape(pres.shapes.RECTANGLE, {
    x: 0, y: 5.38, w: 10, h: 0.25,
    fill: { color: BRAND.lightBg }, line: { color: "E0E0E0" },
  });
  slide.addText(DECK_LABEL, {
    x: 0.2, y: 5.39, w: 8.5, h: 0.22,
    fontSize: 8, fontFace: FONT, color: "888888", valign: "middle", margin: 0,
  });
  slide.addText(String(pageNum), {
    x: 9.4, y: 5.39, w: 0.4, h: 0.22,
    fontSize: 8, fontFace: FONT, color: "888888", align: "right", valign: "middle", margin: 0,
  });
}

function addCard(slide, x, y, w, h, title, body, accentColor) {
  const color = accentColor || BRAND.primary;
  slide.addShape(pres.shapes.RECTANGLE, {
    x, y, w, h,
    fill: { color: BRAND.light }, line: { color: "E0E0E0", width: 0.5 },
    shadow: { type: "outer", color: "000000", blur: 4, offset: 2, angle: 135, opacity: 0.08 },
  });
  slide.addShape(pres.shapes.RECTANGLE, {
    x, y, w: 0.07, h,
    fill: { color }, line: { color },
  });
  slide.addText(richRuns(title, {}), {
    x: x + 0.16, y: y + 0.1, w: w - 0.22, h: 0.3,
    fontSize: 12, fontFace: FONT, bold: true, color: BRAND.dark, margin: 0,
  });
  slide.addText(Array.isArray(body) ? body : richRuns(body, {}), {
    x: x + 0.16, y: y + 0.45, w: w - 0.22, h: h - 0.55,
    fontSize: 10.5, fontFace: FONT, color: "555555", wrap: true, margin: 0, valign: "top",
  });
}

// ── 表紙（Title Slide パターン） ────────────────────────────────
{
  const s = pres.addSlide();
  s.background = { color: BRAND.dark };
  s.addShape(pres.shapes.RECTANGLE, { x: 0, y: 0, w: 0.55, h: 5.625, fill: { color: BRAND.primary }, line: { color: BRAND.primary } });
  s.addShape(pres.shapes.RECTANGLE, { x: 0.55, y: 0, w: 0.12, h: 5.625, fill: { color: BRAND.accent }, line: { color: BRAND.accent } });
  s.addText("Sobol感度解析とは", {
    x: 1.0, y: 1.3, w: 8.5, h: 0.75,
    fontSize: 38, fontFace: FONT, bold: true, color: BRAND.light, margin: 0,
  });
  s.addText("出力のばらつきを、入力ごとの取り分に分ける", {
    x: 1.0, y: 2.15, w: 8.5, h: 0.4,
    fontSize: 18, fontFace: FONT, color: "4DB6AC", margin: 0,
  });
  s.addShape(pres.shapes.RECTANGLE, { x: 1.0, y: 2.7, w: 3.5, h: 0.05, fill: { color: BRAND.accent }, line: { color: BRAND.accent } });
  s.addText("目的・分散分解・一次効果と総合効果・推定方法・例・注意点", {
    x: 1.0, y: 2.95, w: 8.5, h: 0.35,
    fontSize: 13, fontFace: FONT, color: "BBBBBB", margin: 0,
  });
  s.addText("技術解説資料  |  pptx-deck-plugin で作成  |  2026-12-11", {
    x: 1.0, y: 4.9, w: 8, h: 0.3,
    fontSize: 11, fontFace: FONT, color: "888888", margin: 0,
  });
}

// ── 1. 目的（Two-Column パターン） ──────────────────────────────
{
  const s = pres.addSlide();
  s.background = { color: BRAND.light };
  addHeader(s, "Sobol感度解析は、出力のばらつきを「どの入力のせいか」に分けて数える", "1. 目的");
  addFooter(s, 2);
  s.addText("何をするか", {
    x: 0.35, y: 1.05, w: 4.4, h: 0.35,
    fontSize: 14, fontFace: FONT, bold: true, color: BRAND.dark, margin: 0,
  });
  s.addText(bulletParagraphs([
    "モデル Y = f(X_{1}, …, X_{d})。入力 X_{i} は確率的にばらつく",
    "問い：どの入力を管理すれば、出力が一番安定するか",
    "答え方：出力の分散 V(Y) を、入力ごとの取り分（％）に分ける",
  ], {}), {
    x: 0.35, y: 1.45, w: 4.4, h: 2.6,
    fontSize: 12, fontFace: FONT, color: BRAND.dark, valign: "top", paraSpaceAfter: 6,
  });
  s.addShape(pres.shapes.RECTANGLE, { x: 5.1, y: 1.05, w: 4.55, h: 3.9, fill: { color: BRAND.lightBg }, line: { color: "E0E0E0" } });
  s.addShape(pres.shapes.RECTANGLE, { x: 5.1, y: 1.05, w: 4.55, h: 0.06, fill: { color: BRAND.primary }, line: { color: BRAND.primary } });
  s.addText("局所感度と大域的感度の違い", {
    x: 5.25, y: 1.15, w: 4.2, h: 0.35,
    fontSize: 13, fontFace: FONT, bold: true, color: BRAND.primary, margin: 0,
  });
  s.addText(bulletParagraphs([
    "局所感度：ある1点での傾き。そこから離れると当てにならない",
    "大域的感度（Sobol）：入力の範囲全体でのばらつきへの寄与",
    "非線形や入力どうしの組み合わせの効果も数えられる",
  ], {}), {
    x: 5.25, y: 1.6, w: 4.2, h: 3.2,
    fontSize: 11, fontFace: FONT, color: "555555", valign: "top", paraSpaceAfter: 6,
  });
}

// ── 2. 分散分解（Two-Column パターン＋数式） ─────────────────────
{
  const s = pres.addSlide();
  s.background = { color: BRAND.light };
  addHeader(s, "入力が独立なら、出力の分散は「単独の分」と「組み合わせの分」の和に分かれる", "2. 分散分解");
  addFooter(s, 3);
  s.addShape(pres.shapes.RECTANGLE, { x: 0.35, y: 1.1, w: 9.3, h: 1.0, fill: { color: BRAND.lightBg }, line: { color: "E0E0E0" } });
  s.addText(formulaParagraphs(["V(Y) = Σ_{i} V_{i} + Σ_{i<j} V_{ij} + … + V_{12…d}"], {}), {
    x: 0.35, y: 1.1, w: 9.3, h: 1.0,
    fontSize: 24, color: BRAND.dark, align: "center", valign: "middle", margin: 0,
  });
  addCard(s, 0.35, 2.35, 4.5, 1.6, "単独の分  V_{i}",
    richRuns("V_{i} = V( E[Y | X_{i}] )。X_{i} だけを決めたときに、出力の平均がどれだけ動くか", {}), BRAND.primary);
  addCard(s, 5.15, 2.35, 4.5, 1.6, "組み合わせの分  V_{ij} など",
    "2つ以上の入力がそろって初めて出る動き。これが交互作用", BRAND.accent);
  s.addText("前提：入力どうしが独立であること（Sobol分解・Hoeffding分解）", {
    x: 0.35, y: 4.3, w: 9.3, h: 0.4,
    fontSize: 11.5, fontFace: FONT, bold: true, color: BRAND.secondary, margin: 0,
  });
}

// ── 3. 一次効果と総合効果（2×2 Cards パターン） ──────────────────
{
  const s = pres.addSlide();
  s.background = { color: BRAND.light };
  addHeader(s, "S_{Ti} − S_{i} が、その入力が関わる交互作用の大きさ", "3. 一次効果 S_{i} と総合効果 S_{Ti}");
  addFooter(s, 4);
  const cards = [
    { title: "一次効果  S_{i} = V_{i} / V(Y)", body: "その入力「単独」の取り分", color: BRAND.primary },
    { title: "総合効果  S_{Ti} = E[ V(Y | X_{~i}) ] / V(Y)", body: "その入力が関わる分「すべて」（単独＋交互作用）", color: BRAND.accent },
    { title: "S_{Ti} ≈ 0 なら", body: "その入力は固定してよい（ばらつきに効かない）", color: "2E7D32" },
    { title: "S_{Ti} − S_{i} が大きいなら", body: "他の入力との組み合わせで効いている。Σ S_{i} = 1 なら交互作用はなく、1 − Σ S_{i} が交互作用全体の取り分", color: BRAND.secondary },
  ];
  cards.forEach((card, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    addCard(s, 0.3 + col * 4.85, 1.1 + row * 2.0, 4.5, 1.8, card.title, card.body, card.color);
  });
}

// ── 4. 推定方法（Flow Diagram パターン＋数式） ───────────────────
{
  const s = pres.addSlide();
  s.background = { color: BRAND.light };
  addHeader(s, "行列を2つ作って1列ずつ入れ替えれば、N(d+2) 回の計算で全部の指数が出る", "4. 推定方法：Saltelliサンプリングと Jansen 推定");
  addFooter(s, 5);
  const steps = [
    { label: "① 行列 A と B\nN 行 × d 列（Sobol列）", color: BRAND.primary },
    { label: "② A の i 列目だけを\nB と入れ替え → A_{B}^{(i)}", color: BRAND.secondary },
    { label: "③ f(A)、f(B)、f(A_{B}^{(i)})\nを計算（N(d+2) 回）", color: BRAND.accent },
  ];
  steps.forEach((step, i) => {
    const x = 0.45 + i * 3.15;
    s.addShape(pres.shapes.RECTANGLE, {
      x, y: 1.15, w: 2.75, h: 1.0,
      fill: { color: BRAND.lightBg }, line: { color: step.color, width: 1.5 },
      shadow: { type: "outer", color: "000000", blur: 3, offset: 1, angle: 135, opacity: 0.1 },
    });
    s.addText(richRuns(step.label, {}), {
      x, y: 1.15, w: 2.75, h: 1.0,
      fontSize: 11, fontFace: FONT, bold: true, color: step.color, align: "center", valign: "middle", margin: 0,
    });
    if (i < steps.length - 1) {
      s.addShape(pres.shapes.RECTANGLE, { x: x + 2.75, y: 1.62, w: 0.4, h: 0.06, fill: { color: "888888" }, line: { color: "888888" } });
      s.addText("▶", { x: x + 2.98, y: 1.54, w: 0.18, h: 0.22, fontSize: 9, fontFace: FONT, color: "888888", margin: 0 });
    }
  });
  addCard(s, 0.45, 2.5, 4.4, 1.55, "一次効果（Saltelli ほか 2010）",
    formulaParagraphs(["V_{i} ≈ (1/N) Σ_{j} f(B)_{j} ( f(A_{B}^{(i)})_{j} − f(A)_{j} )"], { fontSize: 13, color: BRAND.dark }), BRAND.primary);
  addCard(s, 5.15, 2.5, 4.4, 1.55, "総合効果（Jansen 1999）",
    formulaParagraphs(["V_{Ti} ≈ (1/2N) Σ_{j} ( f(A)_{j} − f(A_{B}^{(i)})_{j} )^{2}"], { fontSize: 13, color: BRAND.dark }), BRAND.accent);
  s.addText(richRuns("それぞれ V(Y) で割って S_{i}、S_{Ti} にする", {}), {
    x: 0.45, y: 4.35, w: 9.1, h: 0.4,
    fontSize: 12, fontFace: FONT, color: BRAND.dark, margin: 0,
  });
}

// ── 5. Ishigami 関数（Metrics パターン） ─────────────────────────
{
  const s = pres.addSlide();
  s.background = { color: BRAND.light };
  addHeader(s, "x_{3} は単独では効かないが、x_{1} との組み合わせで出力の24％を動かす", "5. 例：Ishigami 関数（N = 8192、Sobol列、モデル計算 40,960 回）");
  addFooter(s, 6);
  s.addText(formulaParagraphs(["Y = sin x_{1} + 7 sin^{2} x_{2} + 0.1 x_{3}^{4} sin x_{1}　　x_{1}〜x_{3} ~ U(−π, π)、独立"], {}), {
    x: 0.3, y: 1.0, w: 9.4, h: 0.45, fontSize: 15, color: BRAND.dark, align: "center", margin: 0,
  });
  const metrics = [
    { name: "x_{1}", total: "0.557", first: "S_{1} = 0.314（理論 0.314）", sub: "S_{T} 理論 0.558。差 0.24 は x_{3} との交互作用", color: BRAND.primary },
    { name: "x_{2}", total: "0.442", first: "S_{1} = 0.442（理論 0.442）", sub: "S_{1} = S_{T}。単独の効果だけ", color: BRAND.secondary },
    { name: "x_{3}", total: "0.244", first: "S_{1} = 0.000（理論 0）", sub: "単独では効かず、x_{1} との交互作用だけで効く", color: BRAND.accent },
  ];
  metrics.forEach((m, i) => {
    const x = 0.3 + i * 3.2;
    const y = 1.65;
    s.addShape(pres.shapes.RECTANGLE, {
      x, y, w: 3.0, h: 2.75,
      fill: { color: BRAND.light }, line: { color: "E0E0E0" },
      shadow: { type: "outer", color: "000000", blur: 3, offset: 1, angle: 135, opacity: 0.08 },
    });
    s.addShape(pres.shapes.RECTANGLE, { x, y, w: 3.0, h: 0.07, fill: { color: m.color }, line: { color: m.color } });
    s.addText(richRuns("総合効果 S_{T}（" + m.name + "）", {}), {
      x: x + 0.15, y: y + 0.18, w: 2.7, h: 0.3, fontSize: 11.5, fontFace: FONT, bold: true, color: BRAND.dark, margin: 0,
    });
    s.addText(m.total, {
      x: x + 0.15, y: y + 0.5, w: 2.7, h: 0.75, fontSize: 36, fontFace: FONT, bold: true, color: m.color, margin: 0,
    });
    s.addText(richRuns(m.first, {}), {
      x: x + 0.15, y: y + 1.35, w: 2.7, h: 0.35, fontSize: 11, fontFace: FONT, color: BRAND.dark, margin: 0,
    });
    s.addText(richRuns(m.sub, {}), {
      x: x + 0.15, y: y + 1.75, w: 2.7, h: 0.85, fontSize: 10, fontFace: FONT, color: "888888", margin: 0, valign: "top",
    });
  });
  s.addText("推定値は小数第3位に丸めた値。理論値との差は最大 0.0003", {
    x: 0.3, y: 4.6, w: 9.4, h: 0.3, fontSize: 10, fontFace: FONT, color: "888888", margin: 0,
  });
}

// ── 6. 注意点（Summary / Closing パターン） ──────────────────────
{
  const s = pres.addSlide();
  s.background = { color: BRAND.primary };
  s.addShape(pres.shapes.RECTANGLE, { x: 9.5, y: 0, w: 0.5, h: 5.625, fill: { color: BRAND.accent }, line: { color: BRAND.accent } });
  s.addText("使う前に「入力の独立性」と「サンプル数」を確かめる", {
    x: 0.5, y: 0.4, w: 8.8, h: 0.65,
    fontSize: 24, fontFace: FONT, bold: true, color: BRAND.light, margin: 0,
  });
  s.addShape(pres.shapes.RECTANGLE, { x: 0.5, y: 1.1, w: 5, h: 0.05, fill: { color: BRAND.light }, line: { color: BRAND.light } });
  const independence = [
    "相関があると分散分解が一つに決まらず、指数の意味が変わる",
    "相関がある場合は Shapley 効果など別の手法を検討する",
  ];
  const samples = [
    "モデル計算は N(d+2) 回（d = 3、N = 8192 で 40,960 回）",
    "N は 2 のべき乗（Sobol列の均一さを保つ）",
    "ブートストラップの信頼区間と、N/4・N/2・N での推定し直しで落ち着きを見る",
    "0 付近の小さい指数はノイズに埋もれやすい",
  ];
  s.addText("入力の独立性", { x: 0.5, y: 1.3, w: 4.2, h: 0.32, fontSize: 13, fontFace: FONT, bold: true, color: "B2DFDB", margin: 0 });
  independence.forEach((d, i) => {
    s.addText("✓  " + d, { x: 0.5, y: 1.72 + i * 0.62, w: 4.3, h: 0.56, fontSize: 11, fontFace: FONT, color: BRAND.light, margin: 0, valign: "top" });
  });
  s.addText("必要なサンプル数", { x: 5.05, y: 1.3, w: 4.2, h: 0.32, fontSize: 13, fontFace: FONT, bold: true, color: "B2DFDB", margin: 0 });
  samples.forEach((t, i) => {
    s.addText("◎  " + t, { x: 5.05, y: 1.72 + i * 0.6, w: 4.3, h: 0.56, fontSize: 11, fontFace: FONT, color: "E0F2F1", margin: 0, valign: "top" });
  });
  s.addShape(pres.shapes.RECTANGLE, { x: 0.5, y: 4.3, w: 8.8, h: 0.05, fill: { color: BRAND.light }, line: { color: BRAND.light } });
  s.addText("モデル計算が重い場合は、代わりのモデル（サロゲート）を作ってから計算する", {
    x: 0.5, y: 4.45, w: 8.8, h: 0.32, fontSize: 12, fontFace: FONT, bold: true, color: BRAND.light, margin: 0,
  });
  s.addText("出典：sobol-sensitivity-analyzer の run_sobol.py check（2026-12-11）", {
    x: 0.5, y: 5.0, w: 8.8, h: 0.25, fontSize: 9, fontFace: FONT, color: "B2DFDB", margin: 0,
  });
}

pres.writeFile({ fileName: OUTPUT_PATH })
  .then(() => console.log("✓  " + OUTPUT_PATH + " created"))
  .catch((error) => { console.error("Error:", error); process.exit(1); });
