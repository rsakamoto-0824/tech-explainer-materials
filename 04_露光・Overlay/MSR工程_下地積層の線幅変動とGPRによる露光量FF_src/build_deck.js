// MSR工程 ホール径FF 報告資料（PowerPoint）を pptxgenjs で生成する。
// 使い方: NODE_PATH="$(npm root -g)" node build_deck.js <出力パス>
// 前提: demo_results.json・figures/（demo_analysis.py）、media/（make_video.py）、formulas/（render_formulas.py）が同じフォルダにある。
// 体裁は「技術レポートPowerPoint」テンプレート（濃紺の表紙とまとめ、白地の本文）に合わせ、文字は Meiryo UI に統一する。

const path = require('path');
const fs = require('fs');
const pptxgen = require('pptxgenjs');

const BASE_DIR = __dirname;
const OUTPUT_PATH = process.argv[2] || path.join(BASE_DIR, 'deck_raw.pptx');
const demo = JSON.parse(fs.readFileSync(path.join(BASE_DIR, 'demo_results.json'), 'utf8'));
const formulas = JSON.parse(fs.readFileSync(path.join(BASE_DIR, 'formulas', 'formulas.json'), 'utf8'));
const FIG = (name) => path.join(BASE_DIR, 'figures', name);
const VIDEO_PATH = path.join(BASE_DIR, 'media', 'underlayer_interference.mp4');
const VIDEO_COVER_PATH = path.join(BASE_DIR, 'media', 'underlayer_interference_cover.png');

// ---- 定数 ----
const SLIDE_W = 13.333;
const SLIDE_H = 7.5;
const MARGIN_X = 0.6;
const CONTENT_W = SLIDE_W - MARGIN_X * 2;
const FONT = 'Meiryo UI';
const DECK_SHORT_TITLE = 'MSR工程 下地起因のホール径変動とGPRによる露光量FF';
const DEMO_TAG_TEXT = 'デモ値（合成データ）→ 実績値に差し替え';

const C = {
  navy: '22223B',
  sub: '4A4E69',
  muted: '6C6F7F',
  line: 'DADDE6',
  lineDark: 'BFC3D1',
  panel: 'F3F4F8',
  white: 'FFFFFF',
  teal: '2A9D8F',
  tealTint: 'D8F0ED',
  coral: 'E76F51',
  coralTint: 'FBE3DC',
  purple: '8D6A9F',
  purpleTint: 'ECE3F1',
  gold: 'E9C46A',
  goldDark: '9C7412',
  goldTint: 'FBF1D6',
  onDark: 'D9DBEA',
  onDarkMuted: 'A9ACC6',
};

const acc = demo.accuracy;
const ff = demo.ff_three_sigma_nm;
const sob = demo.sobol;
const shap = demo.shap;
const ex = demo.extrapolation;
const I_SIN = sob.features.indexOf('t_SiN');
const I_SIN_N = sob.features.indexOf('n_SiN');
const sinFirst = sob.gpr.first[I_SIN];
const sinTotal = sob.gpr.total[I_SIN];
const sinIndexFirst = sob.gpr.first[I_SIN_N];
const sinIndexTotal = sob.gpr.total[I_SIN_N];
const sumFirst = sob.gpr.first.reduce((a, b) => a + b, 0);
const interactionShare = 1 - sumFirst;
const sinPair = shap.pair_interaction_nm['t_SiN×n_SiN'];
const sinMainShap = shap.main_effect_matrix_diag_nm[I_SIN];
const sinIndexMainShap = shap.main_effect_matrix_diag_nm[I_SIN_N];
const f2 = (v) => v.toFixed(2);
const f1 = (v) => v.toFixed(1);
const pct = (v) => (v * 100).toFixed(0);
const rmseImprove = 1 - acc.gpr.rmse_nm / acc.mlr.rmse_nm;
const ffImproveVsNone = 1 - ff.gpr / ff.none;
const ffImproveVsMlr = 1 - ff.gpr / ff.mlr;

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE';
pres.author = 'Claude Code';
pres.title = DECK_SHORT_TITLE;
pres.lang = 'ja-JP';
pres.theme = { headFontFace: FONT, bodyFontFace: FONT };

let pageNumber = 0;

// ---- 共通の部品 ----

function text(slide, content, x, y, w, h, options = {}) {
  slide.addText(content, {
    x, y, w, h,
    fontFace: FONT,
    fontSize: 14,
    color: C.navy,
    margin: 0,
    valign: 'top',
    ...options,
  });
}

function card(slide, x, y, w, h, fill = C.panel, line = null) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, {
    x, y, w, h,
    fill: { color: fill },
    line: line ? { color: line, width: 1 } : { color: fill, width: 0 },
    rectRadius: 0.08,
  });
}

function badge(slide, label, x, y, color, size = 0.42) {
  slide.addShape(pres.shapes.OVAL, { x, y, w: size, h: size, fill: { color }, line: { color, width: 0 } });
  text(slide, label, x, y, size, size, { fontSize: 13, bold: true, color: C.white, align: 'center', valign: 'middle' });
}

function formula(slide, key, x, y, scale = 1) {
  const info = formulas[key];
  slide.addImage({ path: path.join(BASE_DIR, 'formulas', info.file), x, y, w: info.w * scale, h: info.h * scale });
  return { w: info.w * scale, h: info.h * scale };
}

function image(slide, file, x, y, w, h) {
  slide.addImage({ path: FIG(file), x, y, w, h });
}

// PNG のヘッダーから画素数を読み、幅 w インチのときの高さを返す（縦横比を保つため）
function figHeight(file, w) {
  const buf = fs.readFileSync(FIG(file));
  return w * buf.readUInt32BE(20) / buf.readUInt32BE(16);
}

function figWidth(file, h) {
  const buf = fs.readFileSync(FIG(file));
  return h * buf.readUInt32BE(16) / buf.readUInt32BE(20);
}

function demoTag(slide, x = SLIDE_W - MARGIN_X - 3.9, y = 0.36) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, {
    x, y, w: 3.9, h: 0.32, fill: { color: C.coralTint }, line: { color: C.coral, width: 0.75 }, rectRadius: 0.16,
  });
  text(slide, DEMO_TAG_TEXT, x, y, 3.9, 0.32, { fontSize: 10.5, color: C.coral, bold: true, align: 'center', valign: 'middle' });
}

function contentSlide(section, title, notes) {
  const slide = pres.addSlide();
  pageNumber += 1;
  slide.background = { color: C.white };
  text(slide, section, MARGIN_X, 0.34, 6, 0.28, { fontSize: 11, color: C.muted });
  text(slide, title, MARGIN_X, 0.66, CONTENT_W, 0.62, { fontSize: 25, bold: true, valign: 'middle' });
  text(slide, DECK_SHORT_TITLE, MARGIN_X, SLIDE_H - 0.4, 7, 0.24, { fontSize: 9, color: C.muted });
  text(slide, String(pageNumber), SLIDE_W - MARGIN_X - 0.6, SLIDE_H - 0.4, 0.6, 0.24, { fontSize: 9, color: C.muted, align: 'right' });
  if (notes) slide.addNotes(notes);
  return slide;
}

function bullets(slide, items, x, y, w, h, options = {}) {
  const runs = items.map((item, i) => {
    const isObj = typeof item === 'object';
    return {
      text: isObj ? item.text : item,
      options: {
        bullet: { indent: 14 },
        breakLine: i < items.length - 1,
        bold: isObj && item.bold,
        color: isObj && item.color ? item.color : (options.color || C.navy),
      },
    };
  });
  text(slide, runs, x, y, w, h, { fontSize: 14, paraSpaceAfter: 6, ...options });
}

// =====================================================================
// 1. 表紙
// =====================================================================
{
  const slide = pres.addSlide();
  pageNumber += 1;
  slide.background = { color: C.navy };
  text(slide, '技術会議　成果報告', MARGIN_X, 0.6, 6, 0.3, { fontSize: 13, color: C.onDarkMuted });
  text(slide, 'MSR工程のホール径ばらつき低減', MARGIN_X, 1.55, 8.2, 0.75, { fontSize: 36, bold: true, color: C.white });
  text(slide, '下地積層のできばえからホール径を予測し、露光量をフィードフォワード', MARGIN_X, 2.35, 8.2, 0.5, { fontSize: 19, color: C.onDark });
  text(slide, [
    { text: 'ガウス過程回帰（指数2乗カーネル）による非線形・交互作用モデル', options: { breakLine: true } },
    { text: 'Sobol感度解析と SHAP による交互作用とモデル傾向の検証' },
  ], MARGIN_X, 3.15, 8.2, 0.8, { fontSize: 15, color: C.onDarkMuted, paraSpaceAfter: 4 });
  text(slide, '報告 15分 ／ 質疑 5分', MARGIN_X, 6.55, 5, 0.3, { fontSize: 12, color: C.onDarkMuted });

  // 右側: 下地積層のモチーフ
  const sx = 9.25;
  const sw = 3.3;
  const layers = [
    ['レジスト', 1.1, 'F6E7C1'],
    ['NSG', 1.25, 'CFE8F3'],
    ['SiN', 0.6, 'D9CBE6'],
    ['熱酸化膜', 0.22, 'E3F1E6'],
    ['Si基板', 0.55, 'B8BCC8'],
  ];
  let y = 2.2;
  layers.forEach(([name, h, color]) => {
    slide.addShape(pres.shapes.RECTANGLE, { x: sx, y, w: sw, h, fill: { color }, line: { color: C.navy, width: 1 } });
    text(slide, name, sx + 0.15, y, 2, h, { fontSize: name === '熱酸化膜' ? 8 : 12, color: C.navy, valign: 'middle', bold: name === 'NSG' || name === 'SiN' });
    y += h;
  });
  // 入射と反射の矢印
  slide.addShape(pres.shapes.LINE, { x: sx + 1.6, y: 1.25, w: 0, h: 0.85, line: { color: C.gold, width: 2.5, endArrowType: 'triangle' } });
  slide.addShape(pres.shapes.LINE, { x: sx + 2.4, y: 1.25, w: 0, h: 0.85, line: { color: C.coral, width: 2.5, beginArrowType: 'triangle' } });
  text(slide, '露光光', sx + 1.0, 0.95, 1.2, 0.28, { fontSize: 11, color: C.gold, align: 'center' });
  text(slide, '反射光', sx + 1.8, 0.95, 1.2, 0.28, { fontSize: 11, color: C.coral, align: 'center' });

  slide.addNotes([
    '【0:00〜0:15】',
    'MSR工程のホール径ばらつきについて、下地積層のできばえからホール径を予測して露光量をフィードフォワードする取り組みの成果を報告します。',
    '報告は15分、そのあと質疑を5分いただきます。',
  ].join('\n'));
}

// =====================================================================
// 2. 報告の要旨
// =====================================================================
{
  const slide = contentSlide('報告の要旨', '結論：下地起因のホール径ばらつきを、GPRによる露光量FFで抑えた', [
    '【0:15〜1:05】',
    '最初に結論です。3点あります。',
    `1点目、ガウス過程回帰（GPR）で下地のできばえからホール径を予測すると、重回帰より予測誤差が${pct(rmseImprove)}%小さくなりました（RMSE ${f2(acc.mlr.rmse_nm)} nm → ${f2(acc.gpr.rmse_nm)} nm）。`,
    `2点目、この予測で露光量をフィードフォワードすると、ホール径の3σは FFなしの ${f1(ff.none)} nm から ${f1(ff.gpr)} nm になり、重回帰でFFした場合の ${f1(ff.mlr)} nm よりも小さくなりました。`,
    `3点目、Sobol感度解析とSHAPで中身を確認し、SiN膜の膜厚と屈折率の主効果が支配的で交互作用は小さいこと、モデルの傾向がリソグラフィーシミュレーションと一致することを確かめました。`,
    '※ 現在の数値は合成データによるデモ値です。実績値に差し替えて使ってください。',
  ].join('\n'));
  demoTag(slide);

  const cards = [
    {
      color: C.teal, tint: C.tealTint, num: '1', head: '予測精度',
      big: `${f2(acc.mlr.rmse_nm)} → ${f2(acc.gpr.rmse_nm)}`, unit: 'nm（RMSE）',
      body: `重回帰 → GPR（指数2乗カーネル）で予測誤差を ${pct(rmseImprove)}% 低減。R² は ${f2(acc.mlr.r2)} → ${f2(acc.gpr.r2)}`,
    },
    {
      color: C.coral, tint: C.coralTint, num: '2', head: 'ホール径ばらつき（3σ）',
      big: `${f1(ff.none)} → ${f1(ff.gpr)}`, unit: 'nm',
      body: `GPRで露光量をFF。重回帰でのFF（${f1(ff.mlr)} nm）より さらに ${pct(ffImproveVsMlr)}% 小さい`,
    },
    {
      color: C.purple, tint: C.purpleTint, num: '3', head: '交互作用とモデル傾向',
      big: `S = ${f2(sinFirst)}`, unit: 'SiN膜厚の主効果',
      body: `次いでSiN屈折率 ${f2(sinIndexFirst)}。交互作用は分散の ${(interactionShare * 100).toFixed(1)}% と小さい。SHAP依存はリソシミュと一致`,
    },
  ];
  const cw = (CONTENT_W - 0.5) / 3;
  cards.forEach((c, i) => {
    const x = MARGIN_X + i * (cw + 0.25);
    const y = 1.65;
    card(slide, x, y, cw, 3.55, C.panel);
    badge(slide, c.num, x + 0.3, y + 0.3, c.color);
    text(slide, c.head, x + 0.85, y + 0.3, cw - 1.0, 0.42, { fontSize: 17, bold: true, valign: 'middle' });
    text(slide, c.big, x + 0.3, y + 1.0, cw - 0.6, 0.9, { fontSize: 32, bold: true, color: c.color, valign: 'middle' });
    text(slide, c.unit, x + 0.3, y + 1.9, cw - 0.6, 0.35, { fontSize: 13, color: C.muted });
    text(slide, c.body, x + 0.3, y + 2.45, cw - 0.6, 0.9, { fontSize: 13.5, color: C.sub });
  });

  card(slide, MARGIN_X, 5.5, CONTENT_W, 1.25, C.navy);
  text(slide, 'ポイント', MARGIN_X + 0.35, 5.62, 2, 0.32, { fontSize: 12, color: C.gold, bold: true });
  text(slide, 'ホール径は「界面の反射光と入射光の合成波」で決まる。変化はなめらかで非線形、最大の因子SiNでは膜厚と屈折率が掛け算で効く。'
    + 'だから、なめらかな非線形関数と交互作用を表せて、外挿で暴れないGPRを選んだ。', MARGIN_X + 0.35, 5.95, CONTENT_W - 0.7, 0.7,
  { fontSize: 14.5, color: C.white });
}

// =====================================================================
// 3. 背景
// =====================================================================
{
  const slide = contentSlide('01　背景', 'MSR工程：レジストの下に3層の膜が積み重なっている', [
    '【1:05〜1:55】',
    'MSR工程では、レジストの下に NSG膜、SiN膜、熱酸化膜が積み重なっています。',
    'それぞれの膜の厚さと屈折率は、成膜のたびに少しずつばらつきます。中でも SiN膜は、膜厚と屈折率の両方のばらつきが大きく、ホール径への影響が最も大きい膜です。',
    'すると、露光の光が下地で反射して戻ってくる量とタイミング（位相）が変わり、レジスト底部が受け取る光の量が変わります。レジストは 4250 nm と厚いので、ホール径を決めるのは底部の光の量です。',
    'パターンはホールで、測っているのはレジストが抜けた部分の幅（ホール径、狙い 300 nm）です。底部の光が多いほどホールは広がります。その結果、同じ露光量で露光してもホール径が変わってしまう、というのが今回の課題です。',
    'これまでは露光量を固定、または重回帰で補正していましたが、ばらつきが残っていました。',
  ].join('\n'));

  // 左: 断面図
  const sx = MARGIN_X + 0.2;
  const sw = 4.4;
  const layers = [
    ['レジスト\n（約4250 nm）', 1.85, 'F6E7C1', ''],
    ['NSG膜（約70 nm）', 0.9, 'CFE8F3', '厚さ・屈折率がばらつく'],
    ['SiN膜（約63 nm）：影響が最大', 0.82, 'D9CBE6', '厚さ・屈折率がばらつく'],
    ['熱酸化膜（約8 nm）', 0.3, 'E3F1E6', '厚さ・屈折率がばらつく'],
    ['Si基板', 0.55, 'B8BCC8', ''],
  ];
  let y = 2.05;
  layers.forEach(([name, h, color]) => {
    slide.addShape(pres.shapes.RECTANGLE, { x: sx, y, w: sw, h, fill: { color }, line: { color: C.white, width: 1.5 } });
    text(slide, name, sx + 0.2, y, 3.8, h, { fontSize: name.startsWith('熱酸化膜') ? 11 : 14, bold: true, valign: 'middle' });
    y += h;
  });
  // レジストのホールパターン（レジストが抜けた部分の幅＝ホール径を測る）
  [2.15, 2.95, 3.75].forEach((dx) => {
    slide.addShape(pres.shapes.RECTANGLE, { x: sx + dx, y: 2.05, w: 0.42, h: 1.85, fill: { color: C.white }, line: { color: C.goldDark, width: 0.75 } });
  });
  text(slide, 'ホール径（CD）＝レジストが抜けた幅', sx + 1.3, 1.72, 3.1, 0.28, { fontSize: 11, color: C.goldDark, align: 'right' });

  // 右: 課題の流れ
  const rx = 6.1;
  const rw = SLIDE_W - MARGIN_X - rx;
  const steps = [
    [C.purple, C.purpleTint, '膜厚・屈折率がばらつく', 'NSG・SiN・熱酸化膜の成膜ばらつき。特にSiNは膜厚・屈折率とも大きくばらつく'],
    [C.teal, C.tealTint, '下地からの反射光が変わる', '反射光の「位相」と「強度」が変わり、レジスト内の光の強め合い・弱め合いが変わる'],
    [C.coral, C.coralTint, 'レジスト底部の光の量が変わる', 'レジストは厚く、ホール径は底部の光の量で決まる。同じ露光量でも実効的な露光量が変わる'],
    [C.navy, C.panel, 'ホール径がばらつく', '露光量を固定、または重回帰の補正では、ばらつきが残る'],
  ];
  steps.forEach(([color, tint, head, body], i) => {
    const yy = 1.6 + i * 1.22;
    card(slide, rx, yy, rw, 1.0, tint);
    badge(slide, String(i + 1), rx + 0.25, yy + 0.29, color);
    text(slide, head, rx + 0.85, yy + 0.14, rw - 1.05, 0.36, { fontSize: 16, bold: true });
    text(slide, body, rx + 0.85, yy + 0.52, rw - 1.05, 0.42, { fontSize: 12.5, color: C.sub });
    if (i < steps.length - 1) {
      slide.addShape(pres.shapes.LINE, { x: rx + 0.46, y: yy + 1.0, w: 0, h: 0.22, line: { color: C.lineDark, width: 1.5, endArrowType: 'triangle' } });
    }
  });
}

// =====================================================================
// 4. メカニズム（動画）
// =====================================================================
{
  const slide = contentSlide('02　メカニズム', '界面で反射した光と入射光の合成波が、ホール径を決める', [
    '【1:55〜3:15】（動画 25秒・音声なし。動画をクリックすると再生します）',
    '動画で見ていただきます。動画は KrF（波長 248 nm）で計算しています。左が断面で、レジストは厚いので底部だけを描いています。',
    '上から入った光（青）は、レジストとNSG、NSGとSiN、SiNと熱酸化膜、熱酸化膜とSiの4つの界面で、それぞれ一部が反射してレジストへ戻ります。これが反射①〜④です。それぞれ、その界面まで届いて戻った光で、層の中の往復も含めています。',
    'これらを足し合わせたものが白い「合成した反射光」です。右上の矢印のように、強さと位相の違う反射光を足すと、合成した反射光の強さと位相が決まります。',
    'この合成した反射光と入射光が重なると、レジストの中に光の強弱の縞（定在波）ができます。ホール径を決めるのは、レジスト底部（破線の下）の光の量です。右下のホールの断面で、抜けた部分の幅（ホール径）がそれに応じて変わります。',
    '途中から SiN膜厚を動かします。SiNより下で反射する③④の位相がずれ、合成波の縞がずれて、ホール径が変わります。',
    '最後に SiN屈折率を動かします。反射の強さと位相が同時に変わります。位相は 2πnd/λ なので、膜厚 d と屈折率 n は掛け算で効きます。これが膜厚と屈折率の交互作用の物理的な意味です。',
    'ポイントは、ホール径は膜厚・屈折率のなめらかな非線形関数になっている、ということです。',
  ].join('\n'));
  const vw = 8.3;
  const vh = vw * 9 / 16;
  const vx = MARGIN_X;
  const vy = 1.5;
  const cover = 'data:image/png;base64,' + fs.readFileSync(VIDEO_COVER_PATH).toString('base64');
  slide.addMedia({ type: 'video', path: VIDEO_PATH, x: vx, y: vy, w: vw, h: vh, cover });
  text(slide, '▶ クリックで再生（25秒・音声なし）　KrF 248 nm で計算した模式', vx, vy + vh + 0.08, vw, 0.28, { fontSize: 10.5, color: C.muted });

  const rx = vx + vw + 0.35;
  const rw = SLIDE_W - MARGIN_X - rx;
  const points = [
    [C.teal, '反射光が重なり合成波に', '4つの界面の反射光を足した合成波と入射光が、定在波をつくる'],
    [C.purple, 'SiN膜厚 → 位相がずれる', 'SiNより下の反射の位相がずれ、底部の光の量とホール径が変わる'],
    [C.coral, 'SiN屈折率 → 強さと位相', '位相 2πnd/λ で膜厚と掛け算＝膜厚×屈折率の交互作用'],
  ];
  points.forEach(([color, head, body], i) => {
    const yy = 1.5 + i * 1.5;
    card(slide, rx, yy, rw, 1.32, C.panel);
    badge(slide, String(i + 1), rx + 0.2, yy + 0.2, color, 0.38);
    text(slide, head, rx + 0.7, yy + 0.18, rw - 0.85, 0.42, { fontSize: 14.5, bold: true, valign: 'middle' });
    text(slide, body, rx + 0.2, yy + 0.7, rw - 0.4, 0.58, { fontSize: 12, color: C.sub });
  });
  card(slide, rx, 6.0, rw, 0.62, C.goldTint);
  text(slide, '位相の変化：', rx + 0.15, 6.0, 1.3, 0.62, { fontSize: 12, bold: true, valign: 'middle', color: C.goldDark });
  formula(slide, 'phase', rx + 1.4, 6.02, 0.82);
}

// =====================================================================
// 5. モデルへの要件
// =====================================================================
{
  const slide = contentSlide('02　メカニズム', 'メカニズムから決まる、予測モデルへの3つの要件', [
    '【3:15〜4:00】',
    'この図はリソグラフィーシミュレーションで、SiN膜厚に対するホール径を SiN屈折率を3通りに変えて描いたものです。黄色の帯が実際の工程ばらつき（±3σ）の範囲です。',
    'ここから、予測モデルに必要な性質が3つ分かります。',
    '1つ目、工程ばらつきの範囲の中でも曲がっている、つまり非線形であること。薄い側ではほぼ平らで、SiN が厚い側ほど急にホール径が小さくなります。直線の重回帰では曲がりを表せません。',
    '2つ目、変化がなめらかであること。干渉の式は何回でも微分できるので、モデルも同じなめらかさを持つのが自然です。',
    '3つ目、SiN屈折率で曲線の位置と曲がり方がずれる、つまり膜厚と屈折率の交互作用があること。',
    'この3つを満たすモデルとして、指数2乗カーネルのガウス過程回帰を選びました。',
  ].join('\n'));
  image(slide, 'fig_swing.png', MARGIN_X, 1.5, 6.4, figHeight('fig_swing.png', 6.4));
  text(slide, 'リソシミュ：SiN膜厚とホール径（SiN屈折率を3通り）', MARGIN_X, 1.5 + figHeight('fig_swing.png', 6.4) + 0.05, 6.4, 0.3, { fontSize: 10.5, color: C.muted });

  const rx = 7.35;
  const rw = SLIDE_W - MARGIN_X - rx;
  const reqs = [
    [C.teal, C.tealTint, '非線形', '工程ばらつき（±3σ）の範囲の中でも曲がる。直線では表せない'],
    [C.coral, C.coralTint, 'なめらか（無限回微分可能）', '干渉は cos・exp の組み合わせ。モデルも同じなめらかさを持つべき'],
    [C.purple, C.purpleTint, '交互作用', 'SiN屈折率で曲線がずれる。膜厚の効き方が屈折率で変わる'],
  ];
  reqs.forEach(([color, tint, head, body], i) => {
    const yy = 1.55 + i * 1.32;
    card(slide, rx, yy, rw, 1.12, tint);
    badge(slide, String(i + 1), rx + 0.22, yy + 0.33, color);
    text(slide, head, rx + 0.8, yy + 0.14, rw - 0.95, 0.38, { fontSize: 16, bold: true });
    text(slide, body, rx + 0.8, yy + 0.55, rw - 0.95, 0.5, { fontSize: 12.5, color: C.sub });
  });
  card(slide, rx, 5.6, rw, 1.0, C.navy);
  text(slide, '→ 指数2乗カーネルのガウス過程回帰（GPR）を採用', rx + 0.25, 5.6, rw - 0.5, 1.0, { fontSize: 15.5, bold: true, color: C.white, valign: 'middle' });
}

// =====================================================================
// 6. 露光量FFの流れ
// =====================================================================
{
  const slide = contentSlide('03　取り組み', '露光量フィードフォワード（FF）の流れ', [
    '【4:00〜4:40】',
    '仕組みの全体像です。露光の前に、ウェーハごとに下地の膜厚と屈折率を測ります。',
    'それを GPR に入れて「このウェーハを公称の露光量で露光したらホール径がいくつになるか」を予測します。',
    '予測したホール径が狙いからずれる分だけ露光量を変えて露光します。ホールが狙いより小さいと予測されたら露光量を増やし、大きいと予測されたら減らします。下の式がその換算で、β は露光量に対するホール径の感度です。',
    '露光後に測ったホール径は、モデルの学習データとして戻し、定期的にモデルを更新します。',
  ].join('\n'));
  const steps = [
    [C.purple, '下地を計測', 'NSG・SiN・熱酸化膜の\n膜厚と屈折率（6項目）'],
    [C.teal, 'ホール径を予測', 'GPR で、公称の露光量\nのときのホール径を予測'],
    [C.coral, '露光量を決める', '予測のずれを打ち消す\n露光量に換算'],
    [C.navy, '露光・ホール径計測', '露光後のホール径を測り\n結果を確認'],
  ];
  const bw = 2.55;
  const gap = (CONTENT_W - bw * 4) / 3;
  steps.forEach(([color, head, body], i) => {
    const x = MARGIN_X + i * (bw + gap);
    const y = 1.75;
    card(slide, x, y, bw, 2.05, C.panel);
    badge(slide, String(i + 1), x + bw / 2 - 0.23, y + 0.22, color, 0.46);
    text(slide, head, x + 0.1, y + 0.8, bw - 0.2, 0.4, { fontSize: 16.5, bold: true, align: 'center' });
    text(slide, body, x + 0.15, y + 1.25, bw - 0.3, 0.7, { fontSize: 12.5, color: C.sub, align: 'center' });
    if (i < steps.length - 1) {
      slide.addShape(pres.shapes.LINE, { x: x + bw + 0.08, y: y + 1.02, w: gap - 0.16, h: 0, line: { color: C.lineDark, width: 2, endArrowType: 'triangle' } });
    }
  });
  // 戻りの矢印（モデル更新）
  const yBack = 4.05;
  const xStart = MARGIN_X + 3 * (bw + gap) + bw / 2;
  const xEnd = MARGIN_X + 1 * (bw + gap) + bw / 2;
  slide.addShape(pres.shapes.LINE, { x: xStart, y: 3.8, w: 0, h: 0.25, line: { color: C.teal, width: 1.5, dashType: 'dash' } });
  slide.addShape(pres.shapes.LINE, { x: xEnd, y: yBack, w: xStart - xEnd, h: 0, line: { color: C.teal, width: 1.5, dashType: 'dash' } });
  slide.addShape(pres.shapes.LINE, { x: xEnd, y: 3.8, w: 0, h: 0.25, line: { color: C.teal, width: 1.5, dashType: 'dash', beginArrowType: 'triangle' } });
  text(slide, '学習データとして戻し、モデルを定期更新', xEnd + 0.3, yBack + 0.05, 5, 0.3, { fontSize: 11.5, color: C.teal });

  card(slide, MARGIN_X, 4.75, 5.9, 1.95, C.panel);
  text(slide, 'ホール径と露光量の関係（対数モデル）', MARGIN_X + 0.3, 4.88, 5.4, 0.32, { fontSize: 13, bold: true, color: C.sub });
  formula(slide, 'cd_model', MARGIN_X + 0.4, 5.3, 1.0);
  text(slide, 'A(x)：下地 x のときにレジスト底部が受け取る光の割合', MARGIN_X + 0.3, 6.15, 5.4, 0.4, { fontSize: 11.5, color: C.muted });

  const rx = MARGIN_X + 6.2;
  const rw = CONTENT_W - 6.2;
  card(slide, rx, 4.75, rw, 1.95, C.navy);
  text(slide, 'FFで使う露光量', rx + 0.3, 4.88, rw - 0.6, 0.32, { fontSize: 13, bold: true, color: C.gold });
  formula(slide, 'ff_dose_white', rx + 0.4, 5.25, 1.0);
  text(slide, '予測したホール径のずれ分だけ露光量を変える（β：露光量感度）', rx + 0.3, 6.15, rw - 0.6, 0.4, { fontSize: 11.5, color: C.onDark });
}

// =====================================================================
// 7. モデルの比較と選定
// =====================================================================
{
  const slide = contentSlide('04　モデルの選定', '候補モデルを、メカニズムからの要件と外挿の安定性で比べた', [
    '【4:40〜5:25】',
    '候補として、重回帰、多項式回帰、ニューラルネット、ガウス過程回帰を比べました。',
    '重回帰は分かりやすく外挿でも暴れませんが、曲がりと交互作用を表せません。',
    '多項式回帰は交差項を入れれば交互作用も表せますが、項の数が増え、学習範囲の外で大きく暴れます。',
    'ニューラルネットは表現力は高いのですが、今回のデータ数では不安定で、外挿の振る舞いが読めません。',
    'ガウス過程回帰は、なめらかな非線形と交互作用を自然に表せ、外挿では平均に戻るので暴れません。さらに予測の不確かさも出せます。',
    'このあと、交互作用と外挿の2点を詳しく説明します。',
  ].join('\n'));
  const head = (t) => ({ text: t, options: { bold: true, color: C.white, fill: { color: C.navy }, align: 'center', valign: 'middle' } });
  const good = (t) => ({ text: t, options: { color: C.teal, bold: true, align: 'center', valign: 'middle' } });
  const mid = (t) => ({ text: t, options: { color: C.goldDark, align: 'center', valign: 'middle' } });
  const bad = (t) => ({ text: t, options: { color: C.coral, align: 'center', valign: 'middle' } });
  const name = (t, hl = false) => ({ text: t, options: { bold: true, valign: 'middle', fill: { color: hl ? C.tealTint : C.panel } } });
  const rows = [
    [head('モデル'), head('非線形'), head('なめらかさ'), head('交互作用'), head('外挿の安定性'), head('予測の不確かさ'), head('少ないデータ')],
    [name('重回帰'), bad('× 直線のみ'), good('○'), bad('× 入れない限りなし'), good('○ 直線で延びる'), mid('△ 区間のみ'), good('○')],
    [name('多項式回帰（交差項つき）'), mid('○ 次数次第'), good('○'), mid('○ 項を手で追加'), bad('× 大きく暴れる'), mid('△'), mid('△ 項が多い')],
    [name('ニューラルネット'), good('○'), mid('△ 活性化関数次第'), good('○'), bad('× 読めない'), bad('× 別途必要'), bad('× 多数必要')],
    [name('GPR（指数2乗カーネル）', true), good('○'), good('◎ 無限回微分可能'), good('○ 自動で表す'), good('○ 平均に戻る'), good('◎ 標準で出る'), good('○')],
  ];
  slide.addTable(rows, {
    x: MARGIN_X, y: 1.6, w: CONTENT_W,
    colW: [2.9, 1.35, 1.75, 1.75, 1.6, 1.4, 1.38],
    rowH: [0.5, 0.62, 0.62, 0.62, 0.62],
    fontFace: FONT, fontSize: 12.5, color: C.navy,
    border: { type: 'solid', color: C.line, pt: 0.75 },
    margin: [0.04, 0.1, 0.04, 0.1],
  });
  const cw = (CONTENT_W - 0.3) / 2;
  card(slide, MARGIN_X, 5.05, cw, 1.55, C.purpleTint);
  badge(slide, 'A', MARGIN_X + 0.25, 5.2, C.purple, 0.4);
  text(slide, 'なぜ交互作用を扱えるか', MARGIN_X + 0.8, 5.2, cw - 1, 0.4, { fontSize: 15, bold: true, valign: 'middle' });
  text(slide, 'カーネルが「入力ごとの似ている度合いの掛け算」になっているから（次のスライド）', MARGIN_X + 0.8, 5.68, cw - 1.0, 0.8, { fontSize: 12.5, color: C.sub });
  const x2 = MARGIN_X + cw + 0.3;
  card(slide, x2, 5.05, cw, 1.55, C.tealTint);
  badge(slide, 'B', x2 + 0.25, 5.2, C.teal, 0.4);
  text(slide, 'なぜ外挿で暴れないか', x2 + 0.8, 5.2, cw - 1, 0.4, { fontSize: 15, bold: true, valign: 'middle' });
  text(slide, 'データから離れると平均に戻り、同時に「自信がない」ことを不確かさで示すから（その次のスライド）', x2 + 0.8, 5.68, cw - 1.0, 0.8, { fontSize: 12.5, color: C.sub });
}

// =====================================================================
// 8. GPRが交互作用を扱える理由
// =====================================================================
{
  const slide = contentSlide('04　モデルの選定 A', 'GPRが交互作用を扱える理由：カーネルが「掛け算」になっている', [
    '【5:25〜6:30】',
    'GPRは「入力が似ているウェーハはホール径も似ている」という考え方で予測します。似ている度合いを測るのがカーネルで、今回は指数2乗カーネルを使いました。',
    '上の式のように、指数の中の和は、指数の外では入力ごとの掛け算になります。',
    '掛け算を展開すると、真ん中の式のように Δ1² Δ2² という「2つの入力の積」の項が自然に出てきます。これが交互作用です。重回帰のように交差項を人が選んで足す必要はありません。',
    '下の図は、SiN膜厚と SiN屈折率の面でのホール径です。左がリソシミュ、中央が重回帰、右がGPRです。重回帰は平行な縞にしかなりませんが、GPRは等高線の曲がり方まで、リソシミュとよく似た形を再現しています。',
    `なお、長さスケール ℓ は入力ごとにデータから決まり、効かない入力は ℓ が大きくなって自動的に無視されます（今回、熱酸化膜の屈折率は ℓ が非常に大きく、ほぼ使われませんでした）。`,
  ].join('\n'));
  card(slide, MARGIN_X, 1.5, 7.0, 2.35, C.panel);
  text(slide, '指数2乗カーネル（ARD）', MARGIN_X + 0.25, 1.6, 4, 0.3, { fontSize: 12.5, bold: true, color: C.sub });
  formula(slide, 'se_kernel', MARGIN_X + 0.3, 1.92, 0.95);
  formula(slide, 'se_product', MARGIN_X + 3.9, 1.92, 0.95);
  text(slide, '展開すると、2つの入力の「積」の項が自然に現れる（Δ = x − x′）', MARGIN_X + 0.25, 2.85, 6.6, 0.3, { fontSize: 12, color: C.sub });
  formula(slide, 'taylor', MARGIN_X + 0.3, 3.2, 0.95);

  const rx = MARGIN_X + 7.25;
  const rw = CONTENT_W - 7.25;
  card(slide, rx, 1.5, rw, 1.1, C.coralTint);
  text(slide, '重回帰', rx + 0.2, 1.58, 2, 0.3, { fontSize: 12.5, bold: true, color: C.coral });
  formula(slide, 'mlr', rx + 0.2, 1.95, 0.82);
  card(slide, rx, 2.75, rw, 1.1, C.tealTint);
  text(slide, [
    { text: 'GPR：', options: { bold: true, color: C.teal } },
    { text: '和の形の重回帰と違い、積の項（交互作用）を人が選ばなくても表せる。効かない入力は長さスケール ℓ が大きくなり自動で無視される' },
  ], rx + 0.2, 2.83, rw - 0.4, 0.95, { fontSize: 12 });

  {
    const sh = 2.72;
    const sw = figWidth('fig_interaction_surface.png', sh);
    image(slide, 'fig_interaction_surface.png', MARGIN_X + (CONTENT_W - sw) / 2, 4.02, sw, sh);
  }
  text(slide, 'SiN膜厚 × SiN屈折率の面でのホール径（他の入力は公称値）。重回帰は平行な縞だけ、GPRは等高線の曲がりまで再現', MARGIN_X, 7.0 - 0.18, CONTENT_W, 0.26, { fontSize: 10.5, color: C.muted });
}

// =====================================================================
// 9. 外挿での安定性
// =====================================================================
{
  const slide = contentSlide('04　モデルの選定 B', '外挿での安定性：GPRはデータから離れると平均に戻る', [
    '【6:30〜7:25】',
    '次に外挿です。非線形モデルで一番怖いのは、学習したことのない下地が来たときに、とんでもない予測を出すことです。FFでは予測がそのまま露光量になるので、危険です。',
    `図は分かりやすさのため入力を SiN膜厚だけにした例です。灰色の部分が学習範囲の外です。5次の多項式回帰（オレンジ）は、範囲を出たとたんに大きく外れ、最大で約 ${f1(ex.poly_max_abs_error_outside_nm)} nm ずれます。`,
    `一方 GPR（緑）は、データから離れるとゆっくり平均に戻ります。GPRも学習していない範囲を当てられるわけではなく、最大 ${f1(ex.gpr_max_abs_error_outside_nm)} nm ずれますが、発散はしません。`,
    `さらに大事なのは、帯で示した予測の不確かさが、学習範囲では約 ${f2(ex.gpr_std_inside_nm)} nm なのに、外に出ると ${f1(ex.gpr_std_edge_nm)} nm まで広がることです。モデル自身が「ここは自信がない」と教えてくれます。`,
    '運用では、不確かさがしきい値を超えたウェーハは FF をかけず公称の露光量にする、という安全策を入れられます。',
  ].join('\n'));
  image(slide, 'fig_extrapolation.png', MARGIN_X, 1.5, 7.3, figHeight('fig_extrapolation.png', 7.3));
  const rx = MARGIN_X + 7.6;
  const rw = CONTENT_W - 7.6;
  card(slide, rx, 1.5, rw, 1.45, C.coralTint);
  text(slide, '5次多項式回帰', rx + 0.25, 1.6, rw - 0.5, 0.32, { fontSize: 13, bold: true, color: C.coral });
  text(slide, [
    { text: `外挿の最大誤差 ${f1(ex.poly_max_abs_error_outside_nm)} nm`, options: { bold: true, breakLine: true } },
    { text: '範囲を出たとたんに発散。予測がそのまま露光量になるFFでは危険' },
  ], rx + 0.25, 1.95, rw - 0.5, 0.95, { fontSize: 12.5 });
  card(slide, rx, 3.1, rw, 1.45, C.tealTint);
  text(slide, 'GPR（指数2乗カーネル）', rx + 0.25, 3.2, rw - 0.5, 0.32, { fontSize: 13, bold: true, color: C.teal });
  text(slide, [
    { text: `外挿の最大誤差 ${f1(ex.gpr_max_abs_error_outside_nm)} nm（発散しない）`, options: { bold: true, breakLine: true } },
    { text: `不確かさ(1σ)：範囲内 ${f2(ex.gpr_std_inside_nm)} nm → 範囲外 ${f1(ex.gpr_std_edge_nm)} nm` },
  ], rx + 0.25, 3.55, rw - 0.5, 0.95, { fontSize: 12.5 });
  card(slide, rx, 4.7, rw, 1.0, C.panel);
  text(slide, '遠い点では', rx + 0.2, 4.78, rw - 0.4, 0.3, { fontSize: 11.5, color: C.sub, bold: true });
  formula(slide, 'gpr_far', rx + 0.2, 5.12, 0.8);
  card(slide, rx, 5.85, rw, 0.85, C.navy);
  text(slide, '運用：不確かさが大きいウェーハは FFせず公称露光量に', rx + 0.2, 5.85, rw - 0.4, 0.85, { fontSize: 13.5, bold: true, color: C.white, valign: 'middle' });
  text(slide, '説明のため入力を SiN膜厚の1つに絞った例', MARGIN_X, 1.5 + figHeight('fig_extrapolation.png', 7.3) + 0.05, 7.3, 0.28, { fontSize: 10.5, color: C.muted });
}

// =====================================================================
// 10. 結果① 予測精度
// =====================================================================
{
  const slide = contentSlide('05　結果', '結果①　予測精度：GPRは重回帰より予測誤差が小さい', [
    '【7:25〜8:10】',
    `学習に使っていないウェーハ ${demo.conditions.n_test} 枚で、予測したホール径と実際のホール径を比べました。点が斜めの線に近いほど、よく当たっています。`,
    `重回帰の RMSE は ${f2(acc.mlr.rmse_nm)} nm、GPR は ${f2(acc.gpr.rmse_nm)} nm で、誤差が ${pct(rmseImprove)}% 小さくなりました。R² は ${f2(acc.mlr.r2)} から ${f2(acc.gpr.r2)} です。`,
    '重回帰は、ホール径の大きい側・小さい側で予測がずれています。これは曲がり（非線形）を直線で近似しているためです。',
    `GPR の残りの誤差は約 ${f1(acc.gpr.rmse_nm)} nm で、下地では説明できない工程のばらつき（デモでは ${demo.conditions.cd_process_sigma_nm} nm と設定）と、下地の膜厚・屈折率の計測ノイズによる分を合わせた大きさに近くなっています。下地で説明できる分は、ほぼ取り切れていると言えます。`,
  ].join('\n'));
  demoTag(slide);
  image(slide, 'fig_parity.png', MARGIN_X, 1.55, 7.6, figHeight('fig_parity.png', 7.6));
  const rx = MARGIN_X + 7.9;
  const rw = CONTENT_W - 7.9;
  card(slide, rx, 1.55, rw, 2.2, C.panel);
  text(slide, '予測誤差（RMSE）', rx + 0.3, 1.7, rw - 0.6, 0.32, { fontSize: 13, color: C.sub, bold: true });
  text(slide, [
    { text: f2(acc.mlr.rmse_nm), options: { color: C.coral } },
    { text: ' → ', options: { color: C.muted, fontSize: 28 } },
    { text: f2(acc.gpr.rmse_nm), options: { color: C.teal } },
    { text: ' nm', options: { color: C.muted, fontSize: 16 } },
  ], rx + 0.3, 2.1, rw - 0.6, 0.85, { fontSize: 40, bold: true, valign: 'middle' });
  text(slide, `誤差 ${pct(rmseImprove)}% 減`, rx + 0.3, 3.05, rw - 0.6, 0.4, { fontSize: 16, bold: true, color: C.teal });
  card(slide, rx, 3.95, rw, 1.15, C.panel);
  text(slide, '決定係数 R²', rx + 0.3, 4.05, rw - 0.6, 0.3, { fontSize: 13, color: C.sub, bold: true });
  text(slide, `${f2(acc.mlr.r2)} → ${f2(acc.gpr.r2)}`, rx + 0.3, 4.4, rw - 0.6, 0.55, { fontSize: 26, bold: true });
  card(slide, rx, 5.3, rw, 1.4, C.tealTint);
  text(slide, `GPRの残差 約${f1(acc.gpr.rmse_nm)} nm は、下地で説明できない工程ばらつきと計測ノイズを合わせた大きさに近い。下地起因の分はほぼ取り切れている`, rx + 0.25, 5.4, rw - 0.5, 1.2, { fontSize: 13, valign: 'middle' });
  text(slide, `評価：学習 ${demo.conditions.n_train} 枚・検証 ${demo.conditions.n_test} 枚（検証データは学習に使っていない）`, MARGIN_X, 1.55 + figHeight('fig_parity.png', 7.6) + 0.08, 7.6, 0.28, { fontSize: 10.5, color: C.muted });
}

// =====================================================================
// 11. 結果② ホール径ばらつき
// =====================================================================
{
  const slide = contentSlide('05　結果', '結果②　露光量FFでホール径ばらつき（3σ）を低減', [
    '【8:10〜8:55】',
    '予測したホール径で露光量を補正したときの、露光後のホール径の分布です。',
    `FFなしでは 3σ が ${f1(ff.none)} nm ありました。重回帰で FF すると ${f1(ff.mlr)} nm、GPR で FF すると ${f1(ff.gpr)} nm になりました。`,
    `FFなしに対して ${pct(ffImproveVsNone)}%、重回帰の FF に対してもさらに ${pct(ffImproveVsMlr)}% 小さくなっています。`,
    '重回帰の FF では、分布の裾が残っています。下地が公称から大きく外れたウェーハで、曲がりを表せずに補正が足りないためです。GPR ではこの裾が消えています。',
  ].join('\n'));
  demoTag(slide);
  image(slide, 'fig_ff_hist.png', MARGIN_X, 1.55, 7.0, figHeight('fig_ff_hist.png', 7.0));
  const rx = MARGIN_X + 7.3;
  const rw = CONTENT_W - 7.3;
  slide.addChart(pres.charts.BAR, [{
    name: 'ホール径 3σ [nm]',
    labels: ['FFなし', '重回帰でFF', 'GPRでFF'],
    values: [ff.none, ff.mlr, ff.gpr],
  }], {
    x: rx, y: 1.5, w: rw, h: 3.4,
    barDir: 'col',
    chartColors: [C.muted, C.coral, C.teal],
    showTitle: true, title: '露光後のホール径 3σ [nm]', titleFontFace: FONT, titleFontSize: 13, titleColor: C.navy,
    showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '0.0', dataLabelFontFace: FONT, dataLabelFontSize: 13, dataLabelColor: C.navy, dataLabelFontBold: true,
    catAxisLabelFontFace: FONT, catAxisLabelFontSize: 12, catAxisLabelColor: C.sub,
    valAxisHidden: true, valGridLine: { style: 'none' }, catGridLine: { style: 'none' },
    valAxisMinVal: 0, valAxisMaxVal: Math.ceil(ff.none * 1.2),
    showLegend: false, barGapWidthPct: 60,
  });
  // 系列は1つなので棒ごとの色は後処理で付ける（varyColors）
  card(slide, rx, 5.1, rw, 1.6, C.navy);
  text(slide, [
    { text: `FFなし比 −${pct(ffImproveVsNone)}%`, options: { breakLine: true, fontSize: 22, bold: true, color: C.gold } },
    { text: `重回帰FF比 −${pct(ffImproveVsMlr)}%（裾の大きいウェーハで差が出る）`, options: { fontSize: 13, color: C.white } },
  ], rx + 0.3, 5.2, rw - 0.6, 1.4, { valign: 'middle', paraSpaceAfter: 6 });
}

// =====================================================================
// 12. Sobol感度解析とは
// =====================================================================
{
  const slide = contentSlide('06　交互作用の評価', 'Sobol感度解析とは：ホール径のばらつきを「原因ごと」に分ける', [
    '【8:55〜9:50】',
    'ここから、モデルの中身の確認です。まず Sobol感度解析です。',
    '考え方はシンプルで、ホール径のばらつき（分散）という「全体のパイ」を、どの入力のせいかで切り分けます。左の帯は今回の結果で、大部分が SiN膜厚、次いで SiN屈折率です。',
    '一次効果 S_i は、その入力が単独で生むばらつきの割合です。総合効果 S_Ti は、他の入力との交互作用まで含めた割合です。',
    'S_Ti と S_i の差が、その入力がからむ交互作用の大きさです。また、一次効果を全部足して 1 に足りない分が、交互作用全体の割合になります。',
    '下地の入力を工程のばらつきどおりにたくさん振って、モデルに計算させることで求めます。モデル全体の「平均的な」効き方を見る方法です。',
  ].join('\n'));
  // 左: パイを分けるイメージ（横帯）
  card(slide, MARGIN_X, 1.5, 6.2, 5.2, C.panel);
  text(slide, 'ホール径の分散（ばらつき）＝ 1 を分ける', MARGIN_X + 0.3, 1.65, 5.6, 0.35, { fontSize: 14, bold: true });
  const barX = MARGIN_X + 0.3;
  const barW = 5.6;
  const segs = [
    [sinFirst, C.teal, 'SiN膜厚'],
    [sinIndexFirst, C.purple, '屈折率'],
    [sumFirst - sinFirst - sinIndexFirst, C.gold, 'その他'],
    [interactionShare, C.coral, ''],
  ];
  let bx = barX;
  segs.forEach(([v, color, label]) => {
    const w = Math.max(barW * v, 0.06);
    slide.addShape(pres.shapes.RECTANGLE, { x: bx, y: 2.15, w, h: 0.7, fill: { color }, line: { color: C.white, width: 1 } });
    if (label && w > 0.5) text(slide, label, bx, 2.15, w, 0.7, { fontSize: 12, bold: true, color: C.white, align: 'center', valign: 'middle' });
    bx += w;
  });
  const legend = [
    [C.teal, 'SiN膜厚の一次効果（単独の効き）'],
    [C.purple, 'SiN屈折率の一次効果'],
    [C.gold, 'その他の入力の一次効果（主にNSG膜厚）'],
    [C.coral, '交互作用（組み合わせの効き）'],
  ];
  legend.forEach(([color, label], i) => {
    const ly = 3.0 + i * 0.36;
    slide.addShape(pres.shapes.RECTANGLE, { x: barX, y: ly + 0.07, w: 0.22, h: 0.22, fill: { color }, line: { color, width: 0 } });
    text(slide, label, barX + 0.35, ly, 5, 0.34, { fontSize: 12, color: C.sub, valign: 'middle' });
  });
  text(slide, '帯は今回のGPRで求めた値（次々ページ）', barX, 4.5, 5.6, 0.28, { fontSize: 10.5, color: C.muted });
  text(slide, '分散の分解', barX, 4.9, 5, 0.3, { fontSize: 12, bold: true, color: C.sub });
  formula(slide, 'sobol_decomp', barX, 5.25, 0.95);
  text(slide, 'V_i：単独の効き　V_ij：2つの組み合わせの効き', barX, 6.15, 5.6, 0.3, { fontSize: 11, color: C.muted });

  const rx = MARGIN_X + 6.5;
  const rw = CONTENT_W - 6.5;
  card(slide, rx, 1.5, rw, 1.55, C.tealTint);
  text(slide, '一次効果 S_i ：その入力「だけ」の効き', rx + 0.25, 1.6, rw - 0.5, 0.32, { fontSize: 13.5, bold: true, color: C.teal });
  formula(slide, 'sobol_first', rx + 0.3, 2.0, 0.85);
  text(slide, 'X_i を固定すると、ばらつきがどれだけ減るか', rx + 2.1, 2.15, rw - 2.3, 0.6, { fontSize: 11.5, color: C.sub });
  card(slide, rx, 3.2, rw, 1.55, C.coralTint);
  text(slide, '総合効果 S_Ti ：交互作用も含めた効き', rx + 0.25, 3.3, rw - 0.5, 0.32, { fontSize: 13.5, bold: true, color: C.coral });
  formula(slide, 'sobol_total', rx + 0.3, 3.7, 0.85);
  text(slide, 'X_i 以外を固定しても残るばらつき', rx + 2.65, 3.85, rw - 2.85, 0.6, { fontSize: 11.5, color: C.sub });
  card(slide, rx, 4.9, rw, 1.8, C.navy);
  text(slide, '読み方', rx + 0.25, 5.0, rw - 0.5, 0.3, { fontSize: 12.5, bold: true, color: C.gold });
  bullets(slide, [
    'S_Ti − S_i ＝ その入力がからむ交互作用',
    '1 − ΣS_i ＝ 交互作用全体の割合',
    '長所：モデル全体の平均的な効き方が分かる',
  ], rx + 0.25, 5.35, rw - 0.5, 1.3, { fontSize: 12.5, color: C.white, paraSpaceAfter: 3 });
}

// =====================================================================
// 13. SHAPとは
// =====================================================================
{
  const slide = contentSlide('06　交互作用の評価', 'SHAPとは：1枚ごとの予測を「どの膜が何nm動かしたか」に分ける', [
    '【9:50〜10:55】',
    'つぎに SHAP です。Sobol がモデル全体の平均を見るのに対して、SHAP はウェーハ1枚ごとの予測を説明します。',
    'たとえ話をすると、チームの成果を、メンバー一人ひとりの貢献に公平に分ける方法です。元はゲーム理論のシャープレイ値という考え方です。',
    `右の図は、実際に予測したウェーハ1枚の例です。全ウェーハの平均の予測は ${f1(shap.base_value_nm)} nm です。このウェーハは SiN膜厚が ${f1(shap.example_x[I_SIN])} nm と厚いため、それだけでホール径を ${f2(Math.abs(shap.example_phi_nm[I_SIN]))} nm 狭めています。SiN屈折率や NSG膜厚の分などを足し合わせると、予測の ${f1(shap.example_prediction_nm)} nm にぴったり一致します。`,
    'このように、SHAP値は必ず「平均＋各入力の分＝予測」になるので、単位も nm のまま読めて直感的です。',
    'さらに、各入力の分を「単独の効き」と「他の入力との組み合わせの効き」に分けることもできます。これが交互作用SHAPで、今回の交互作用の評価に使いました。',
  ].join('\n'));
  // 左: 考え方
  const lw = 5.7;
  card(slide, MARGIN_X, 1.5, lw, 1.45, C.panel);
  text(slide, '考え方：チームの成果を、メンバーの貢献に公平に分ける', MARGIN_X + 0.25, 1.6, lw - 0.5, 0.34, { fontSize: 13.5, bold: true });
  text(slide, '予測（成果）を、入力（メンバー）ごとの貢献に分ける。どの順番で加わっても公平になるよう、全ての組み合わせで平均する（シャープレイ値）', MARGIN_X + 0.25, 1.98, lw - 0.5, 0.9, { fontSize: 12, color: C.sub });
  card(slide, MARGIN_X, 3.1, lw, 1.2, C.tealTint);
  text(slide, '必ず足し算で予測に一致する', MARGIN_X + 0.25, 3.18, lw - 0.5, 0.32, { fontSize: 13.5, bold: true, color: C.teal });
  formula(slide, 'shap_sum', MARGIN_X + 0.3, 3.6, 0.9);
  text(slide, 'φ0：平均の予測　φi：入力 i の分（単位は nm のまま）', MARGIN_X + 3.4, 3.58, 2.2, 0.65, { fontSize: 10.5, color: C.sub });
  card(slide, MARGIN_X, 4.45, lw, 1.15, C.purpleTint);
  text(slide, '交互作用SHAP：単独の効き＋組み合わせの効き', MARGIN_X + 0.25, 4.53, lw - 0.5, 0.32, { fontSize: 13.5, bold: true, color: C.purple });
  formula(slide, 'shap_inter', MARGIN_X + 0.3, 4.92, 0.85);
  text(slide, 'φii：主効果　φij：入力 j との交互作用', MARGIN_X + 2.2, 4.98, 3.3, 0.5, { fontSize: 11.5, color: C.sub });
  card(slide, MARGIN_X, 5.75, lw, 0.95, C.navy);
  text(slide, [
    { text: 'Sobol：', options: { bold: true, color: C.gold } },
    { text: 'モデル全体の平均的な効き（割合）', options: { color: C.white, breakLine: true } },
    { text: 'SHAP：', options: { bold: true, color: C.gold } },
    { text: '1枚ごとの効きと、その向き・大きさ（nm）', options: { color: C.white } },
  ], MARGIN_X + 0.25, 5.8, lw - 0.5, 0.85, { fontSize: 13, valign: 'middle' });

  // 右: 1枚の例（ウォーターフォール）
  const rx = MARGIN_X + lw + 0.3;
  const rw = CONTENT_W - lw - 0.3;
  card(slide, rx, 1.5, rw, 5.2, C.white, C.line);
  text(slide, '例：あるウェーハ1枚の予測の内訳（今回のGPR）', rx + 0.25, 1.6, rw - 0.5, 0.34, { fontSize: 13.5, bold: true });
  const ih = figHeight('fig_shap_waterfall.png', rw - 0.5);
  image(slide, 'fig_shap_waterfall.png', rx + 0.25, 2.05, rw - 0.5, Math.min(ih, 4.2));
  text(slide, 'オレンジ＝ホール径を広げた分、緑＝狭めた分。平均（点線）から足していくと予測（実線）に一致', rx + 0.25, 6.2, rw - 0.5, 0.42, { fontSize: 10.5, color: C.muted });
}

// =====================================================================
// 14. 結果③ 交互作用の評価
// =====================================================================
{
  const slide = contentSlide('06　交互作用の評価', '結果③　SiN膜厚・屈折率の主効果が支配的。交互作用は小さい', [
    '【10:55〜11:50】',
    '2つの方法で交互作用を評価した結果です。',
    `左は Sobol 感度解析です。濃い色が一次効果、薄い色が交互作用の分（総合効果−一次効果）です。SiN膜厚の一次効果が ${f2(sinFirst)}、SiN屈折率が ${f2(sinIndexFirst)} で、2つでばらつきの大部分を占めます。SiN膜厚がからむ交互作用は ${f2(sinTotal - sinFirst)}、SiN屈折率がからむ交互作用は ${f2(sinIndexTotal - sinIndexFirst)} しかなく、交互作用全体でも分散の ${(interactionShare * 100).toFixed(1)}% です。`,
    `右は交互作用SHAP の平均の大きさです。対角が主効果、対角以外が交互作用です。SiN膜厚の主効果は ${f2(sinMainShap)} nm、SiN屈折率は ${f2(sinIndexMainShap)} nm、最も大きい交互作用である SiN膜厚×SiN屈折率でも ${f2(sinPair)} nm でした。`,
    'どちらの方法でも、SiN膜厚と SiN屈折率の主効果が支配的で、交互作用はそれより十分小さい、という同じ結論になりました。',
    '交互作用は小さいものの、ゼロではありません。最大の SiN膜厚×屈折率の分は、位相 2πnd/λ の掛け算から来るもので、重回帰では取れない分です。これがGPR の精度向上の一因になっています。',
    'また、リソシミュで同じ Sobol 解析をした値とも、ほぼ一致しています（表）。',
  ].join('\n'));
  demoTag(slide);
  const labels = ['NSG膜厚', 'NSG屈折率', 'SiN膜厚', 'SiN屈折率', '熱酸化膜厚', '熱酸化膜屈折率'];
  const order = [2, 3, 0, 1, 4, 5];
  const inter = sob.gpr.total.map((t, i) => Math.max(t - sob.gpr.first[i], 0));
  slide.addChart(pres.charts.BAR, [
    { name: '一次効果 S_i', labels: order.map((i) => labels[i]), values: order.map((i) => Math.max(sob.gpr.first[i], 0)) },
    { name: '交互作用分 S_Ti − S_i', labels: order.map((i) => labels[i]), values: order.map((i) => inter[i]) },
  ], {
    x: MARGIN_X, y: 1.5, w: 6.3, h: 3.6,
    barDir: 'bar', barGrouping: 'stacked',
    chartColors: [C.teal, C.coral],
    showTitle: true, title: 'Sobol 感度指数（GPRで計算）', titleFontFace: FONT, titleFontSize: 13, titleColor: C.navy,
    catAxisLabelFontFace: FONT, catAxisLabelFontSize: 11.5, catAxisLabelColor: C.sub, catAxisOrientation: 'maxMin',
    valAxisLabelFontFace: FONT, valAxisLabelFontSize: 10, valAxisLabelColor: C.muted, valAxisMinVal: 0, valAxisMaxVal: 1, valAxisMajorUnit: 0.2,
    valAxisLabelFormatCode: '0.0',
    valGridLine: { color: C.line, size: 0.5 }, catGridLine: { style: 'none' },
    showLegend: true, legendPos: 'b', legendFontFace: FONT, legendFontSize: 11, legendColor: C.sub,
    barGapWidthPct: 50,
  });
  const head = (t) => ({ text: t, options: { bold: true, color: C.white, fill: { color: C.navy }, align: 'center' } });
  const cell = (t, bold = false) => ({ text: t, options: { align: 'center', bold } });
  slide.addTable([
    [head(''), head('S_i（GPR）'), head('S_Ti（GPR）'), head('S_i（リソシミュ）'), head('S_Ti（リソシミュ）')],
    [cell('SiN膜厚', true), cell(f2(sob.gpr.first[I_SIN]), true), cell(f2(sob.gpr.total[I_SIN])), cell(f2(sob.litho.first[I_SIN])), cell(f2(sob.litho.total[I_SIN]))],
    [cell('SiN屈折率', true), cell(f2(sob.gpr.first[I_SIN_N]), true), cell(f2(sob.gpr.total[I_SIN_N])), cell(f2(sob.litho.first[I_SIN_N])), cell(f2(sob.litho.total[I_SIN_N]))],
    [cell('交互作用全体', true), { text: `1 − ΣS_i = ${interactionShare.toFixed(3)}`, options: { colspan: 2, align: 'center', bold: true, color: C.coral } },
      { text: `1 − ΣS_i = ${(1 - sob.litho.first.reduce((a, b) => a + b, 0)).toFixed(3)}`, options: { colspan: 2, align: 'center' } }],
  ], {
    x: MARGIN_X, y: 5.25, w: 6.3, colW: [1.5, 1.1, 1.15, 1.25, 1.3], rowH: 0.34,
    fontFace: FONT, fontSize: 11, color: C.navy, border: { type: 'solid', color: C.line, pt: 0.75 }, margin: [0.02, 0.05, 0.02, 0.05],
  });

  const rx = MARGIN_X + 6.6;
  const rw = CONTENT_W - 6.6;
  text(slide, '交互作用SHAP（平均の大きさ, nm）', rx, 1.5, rw, 0.32, { fontSize: 13, bold: true });
  const ih = 3.75;
  const iw = figWidth('fig_shap_interaction.png', ih);
  image(slide, 'fig_shap_interaction.png', rx + (rw - iw) / 2, 1.85, iw, ih);
  card(slide, rx, 5.75, rw, 0.95, C.navy);
  text(slide, [
    { text: `主効果 SiN膜厚 ${f2(sinMainShap)} nm ≫ 最大の交互作用 SiN膜厚×屈折率 ${f2(sinPair)} nm`, options: { bold: true, color: C.white, breakLine: true } },
    { text: '対角＝主効果、対角以外＝交互作用（2つの入力の組の合計）', options: { color: C.onDark, fontSize: 11 } },
  ], rx + 0.25, 5.8, rw - 0.5, 0.85, { fontSize: 13, valign: 'middle' });
}

// =====================================================================
// 15. 結果④ SHAP依存とリソシミュの一致
// =====================================================================
{
  const dep = shap.dependence_vs_litho;
  const slide = contentSlide('07　物理との整合', '結果④　SHAP依存プロット：モデルの傾向がリソシミュと一致', [
    '【11:50〜13:00】',
    '最後に、モデルが「物理的に正しい理由で」当てているかを確認しました。予測精度が良くても、理由が物理と合っていなければ、条件が変わったときに信用できないからです。',
    '使ったのは SHAP の依存プロットです。横軸がその膜の膜厚、縦軸がその膜厚のせいでホール径が何 nm 動いたか（SHAP値）です。点1つがウェーハ1枚です。',
    '黒い線は、リソグラフィーシミュレーションで、同じ膜厚だけを動かしたときのホール径の変化です。紫の点線は重回帰の傾きです。',
    `左の SiN膜厚では、SHAP の点がリソシミュの曲線にぴったり乗っています。一致度 R² は ${f2(dep.t_SiN.agreement_r2)} です。厚い側ほど急に下がる曲がり方まで再現しており、直線の重回帰ではこれが表せません。`,
    `右の SiN屈折率も、リソシミュの傾向と一致しています（R² ${f2(dep.n_SiN.agreement_r2)}）。点の色はもう一方の SiN膜厚（右）・SiN屈折率（左）で、同じ横軸の値でも色によって縦に少し広がっています。この広がりが膜厚と屈折率の交互作用で、前のスライドの「小さいがゼロではない交互作用」と対応します。`,
    'つまり、GPR はデータだけから学習したにもかかわらず、物理と同じ傾向を学んでいる、ということです。',
  ].join('\n'));
  demoTag(slide);
  const iw = CONTENT_W;
  const ih = figHeight('fig_shap_dependence.png', iw);
  image(slide, 'fig_shap_dependence.png', MARGIN_X, 1.45, iw, ih);
  const y0 = 1.45 + ih + 0.15;
  const items = [
    [C.navy, '横軸＝膜厚、縦軸＝その膜厚がホール径を何nm動かしたか（SHAP値）。点1つ＝ウェーハ1枚'],
    [C.teal, `SiN膜厚：リソシミュの曲線に一致（R² ${f2(dep.t_SiN.agreement_r2)}）。厚い側ほど急に下がる非線形まで再現。重回帰（紫の点線）は直線のみ`],
    [C.purple, `SiN屈折率：傾向が一致（R² ${f2(dep.n_SiN.agreement_r2)}）。点の色（SiN膜厚）による縦の広がり＝交互作用`],
  ];
  const cw = (CONTENT_W - 0.4) / 3;
  items.forEach(([color, body], i) => {
    const x = MARGIN_X + i * (cw + 0.2);
    card(slide, x, y0, cw, 6.95 - y0 - 0.25, C.panel);
    badge(slide, String(i + 1), x + 0.18, y0 + 0.17, color, 0.36);
    text(slide, body, x + 0.7, y0 + 0.14, cw - 0.85, 6.95 - y0 - 0.5, { fontSize: 12, color: C.navy });
  });
}

// =====================================================================
// 16. まとめと今後
// =====================================================================
{
  const slide = pres.addSlide();
  pageNumber += 1;
  slide.background = { color: C.navy };
  text(slide, 'まとめと今後', MARGIN_X, 0.55, 8, 0.6, { fontSize: 28, bold: true, color: C.white });
  const items = [
    [C.teal, 'メカニズム', '界面の反射光と入射光の合成波で、ホール径は膜厚・屈折率のなめらかな非線形関数になる（最大の因子はSiN）'],
    [C.gold, 'モデル', '指数2乗カーネルのGPRを採用。交互作用を自然に表し、外挿では平均に戻り不確かさも示す'],
    [C.coral, '効果', `予測誤差 ${f2(acc.mlr.rmse_nm)}→${f2(acc.gpr.rmse_nm)} nm、ホール径3σ ${f1(ff.none)}→${f1(ff.gpr)} nm（重回帰FFは ${f1(ff.mlr)} nm）`],
    [C.purple, '検証', `SiN膜厚（S = ${f2(sinFirst)}）・屈折率（${f2(sinIndexFirst)}）の主効果が支配的で交互作用は小さい。SHAP依存がリソシミュと一致`],
  ];
  items.forEach(([color, head, body], i) => {
    const y = 1.45 + i * 0.95;
    badge(slide, String(i + 1), MARGIN_X, y + 0.12, color, 0.46);
    text(slide, head, MARGIN_X + 0.7, y, 2.0, 0.7, { fontSize: 16, bold: true, color: C.white, valign: 'middle' });
    text(slide, body, MARGIN_X + 2.6, y, 9.5, 0.7, { fontSize: 14.5, color: C.onDark, valign: 'middle' });
  });
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: MARGIN_X, y: 5.4, w: CONTENT_W, h: 1.35, fill: { color: '34365A' }, line: { color: '34365A', width: 0 }, rectRadius: 0.08 });
  text(slide, '今後', MARGIN_X + 0.3, 5.5, 2, 0.32, { fontSize: 13, bold: true, color: C.gold });
  text(slide, [
    { text: '量産ラインへの展開（他品種・他号機）と、モデル更新の頻度の決定', options: { bullet: { indent: 14 }, breakLine: true } },
    { text: '不確かさによる FF 停止のしきい値を決め、外挿時の安全策を運用に組み込む', options: { bullet: { indent: 14 } } },
  ], MARGIN_X + 0.3, 5.85, CONTENT_W - 0.6, 0.85, { fontSize: 13.5, color: C.white, paraSpaceAfter: 4 });
  slide.addNotes([
    '【13:00〜13:40】',
    'まとめです。下地での光の干渉により、ホール径は膜厚・屈折率のなめらかな非線形関数になり、交互作用も持ちます。',
    'これに合うモデルとして指数2乗カーネルのGPRを選びました。交互作用を自然に表し、外挿では平均に戻って不確かさも示します。',
    'その結果、予測誤差とホール径ばらつきを重回帰より小さくでき、Sobol と SHAP で、SiN膜厚と SiN屈折率の主効果が支配的なこと、モデルの傾向がリソシミュと一致することを確認しました。',
    '今後は、他品種・他号機への展開と、不確かさを使った安全策の運用への組み込みを進めます。以上です。',
    '（残り約1分20秒は、質問が多そうな動画や SHAP のスライドに戻って補足する余裕として使えます）',
  ].join('\n'));
}

// =====================================================================
// 付録
// =====================================================================
function appendixQa(title, qas, notes) {
  const slide = contentSlide('付録　質疑用', title, notes);
  const cw = (CONTENT_W - 0.3) / 2;
  qas.forEach(([q, a], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = MARGIN_X + col * (cw + 0.3);
    const y = 1.5 + row * 1.75;
    card(slide, x, y, cw, 1.6, C.panel);
    text(slide, `Q. ${q}`, x + 0.25, y + 0.12, cw - 0.5, 0.5, { fontSize: 13, bold: true, color: C.navy });
    text(slide, `A. ${a}`, x + 0.25, y + 0.6, cw - 0.5, 0.95, { fontSize: 11.5, color: C.sub });
  });
  return slide;
}

appendixQa('想定質問と回答（1）モデル', [
  ['ニューラルネットではなくGPRにした理由は？', 'データ数が数百枚と少なく、NNは学習が不安定で外挿の振る舞いが読めない。GPRは少ないデータで安定し、予測の不確かさも出せる。'],
  ['GPRの計算は重くないか？', '学習データ n 枚に対し学習は n³ に比例するが、数百〜数千枚なら数秒〜数分。予測は1枚あたりミリ秒以下で、露光前の計算に問題ない。'],
  ['ハイパーパラメータはどう決めた？', '長さスケール（入力ごと）・信号の大きさ・ノイズを、周辺尤度の最大化でデータから決めた。人が調整した値はない。'],
  ['物理モデル（リソシミュ）を直接使わない理由は？', '屈折率の波長分散やレジスト特性など未知の量が多く、絶対値の合わせ込みが難しい。GPRは実データから直接学び、リソシミュは傾向の検証に使った。'],
  ['測定できない入力（レジスト膜厚など）の影響は？', 'モデルでは説明できない残差として残る。現状の残差は、工程ばらつきと計測ノイズを合わせた大きさに近い。必要なら入力に追加できる。'],
  ['重回帰に2次項・交差項を足せば同じでは？', '曲がりの形が範囲により変わる（周期的）ため、低次の項では足りず、次数を上げると外挿で暴れる。GPRは項を選ばずに済む。'],
], '想定質問への回答の準備です。発表では使いません。');

appendixQa('想定質問と回答（2）評価・運用', [
  ['Sobol と SHAP の両方を使ったのはなぜ？', 'Sobol は全体の平均的な効き（割合）、SHAP は1枚ごとの効きと向き。性質の違う2つで同じ結論になることで、結論の確かさを上げた。'],
  ['入力どうしに相関があると SHAP は正しいか？', '相関が強いと、効きの分け方が不安定になる。今回の下地は成膜が別工程で相関は小さいことを確認したうえで使った。'],
  ['交互作用が小さいなら重回帰で十分では？', '交互作用より非線形（曲がり）の影響が大きい。重回帰FFでは裾の大きいウェーハが残り、3σで差が出た。'],
  ['学習範囲外のウェーハが来たら？', 'GPRの予測の不確かさがしきい値を超えたら FF をかけず公称露光量にする。外挿で誤った露光量をかけない。'],
  ['モデルはどれくらいの頻度で更新する？', '露光後のホール径を学習データに戻して定期的に更新する。頻度は、残差の推移を監視して決める予定。'],
  ['他工程・他品種へ展開できるか？', '膜構成が違えば入力と学習データは変わるが、メカニズムと手順は同じ。同じ枠組みで展開できる。'],
], '想定質問への回答の準備です。発表では使いません。');

{
  const c = demo.conditions;
  const slide = contentSlide('付録', '計算条件（膜厚の公称値は提示値、他は仮定値）', '資料中の数値を作ったデモ計算の条件です。実績値に差し替える際は、このページも実際の条件に合わせて更新してください。');
  demoTag(slide);
  const head = (t) => ({ text: t, options: { bold: true, color: C.white, fill: { color: C.navy }, align: 'center' } });
  const L = (t) => ({ text: t, options: { bold: true } });
  const R = (t) => ({ text: t, options: { align: 'center' } });
  const nm = c.nominal;
  const sg = c.sigma;
  slide.addTable([
    [head('入力'), head('公称値'), head('工程ばらつき（1σ）'), head('計測ノイズ（1σ）')],
    [L('NSG膜厚'), R(`${nm.t_NSG} nm`), R(`${sg.t_NSG} nm`), R(`${c.measurement_sigma.t_NSG} nm`)],
    [L('NSG屈折率'), R(`${nm.n_NSG}`), R(`${sg.n_NSG}`), R(`${c.measurement_sigma.n_NSG}`)],
    [L('SiN膜厚'), R(`${nm.t_SiN} nm`), R(`${sg.t_SiN} nm`), R(`${c.measurement_sigma.t_SiN} nm`)],
    [L('SiN屈折率'), R(`${nm.n_SiN}`), R(`${sg.n_SiN}`), R(`${c.measurement_sigma.n_SiN}`)],
    [L('熱酸化膜厚'), R(`${nm.t_OX} nm`), R(`${sg.t_OX} nm`), R(`${c.measurement_sigma.t_OX} nm`)],
    [L('熱酸化膜屈折率'), R(`${nm.n_OX}`), R(`${sg.n_OX}`), R(`${c.measurement_sigma.n_OX}`)],
  ], {
    x: MARGIN_X, y: 1.5, w: 7.0, colW: [2.0, 1.4, 1.9, 1.7], rowH: 0.42,
    fontFace: FONT, fontSize: 12.5, color: C.navy, border: { type: 'solid', color: C.line, pt: 0.75 },
  });
  const rx = MARGIN_X + 7.3;
  const rw = CONTENT_W - 7.3;
  card(slide, rx, 1.5, rw, 5.2, C.panel);
  bullets(slide, [
    `露光波長 ${c.wavelength_nm} nm（i線を仮定）、垂直入射`,
    `レジスト ${c.resist_thickness_nm} nm（n = 1.70 − 0.010i）、Si基板 n = 6.52 − 2.71i`,
    `特性行列法でレジスト底部 ${c.bottom_zone_nm} nm の光の量を計算し、対数モデルでホール径に換算（光が多いほど広がる）`,
    `露光量感度 β = ${c.cd_dose_slope_nm} nm（仮定）、ホール径の狙い ${c.cd_nominal_nm} nm（ユーザー提示）`,
    `下地で説明できないホール径のばらつき ${c.cd_process_sigma_nm} nm（1σ）`,
    `学習 ${c.n_train} 枚・検証 ${c.n_test} 枚`,
    `GPR：指数2乗カーネル（ARD）＋ホワイトノイズ、入力は標準化`,
    'Sobol：Saltelli法・Jansen推定（基本サンプル 8192）',
    'SHAP：介入型。全64通りの組み合わせから厳密に計算（背景100枚）',
  ], rx + 0.25, 1.7, rw - 0.5, 4.9, { fontSize: 12, paraSpaceAfter: 5 });
  text(slide, '生成元：同じフォルダの …_src（thinfilm.py・demo_analysis.py・make_video.py・build_deck.js）', MARGIN_X, 4.75, 7.0, 0.5, { fontSize: 11, color: C.muted });
}

pres.writeFile({ fileName: OUTPUT_PATH }).then((file) => console.log(`書き出し: ${file}`));
