// scenes-a.js — はじめに、この動画のポイント、第1章（共通の土台と計算の流れ、例のデータ）、第2章（同時推定）。
// 1つの場面 = { id, chapter, kind, title, beats, build(ui) → 状態, draw(ctx, s, 状態) }。
// beats は字幕の列（c = 文、d = 秒。省くと文の長さから決まる）。部品の at は「何番目の字幕で出すか」。
// 画面に出す数値は手で書かず、fgp-data.js（LUCAS と同じ式で計算した結果）から表示する。
(() => {
  const { W, C, CHAPTERS, Plot, fmt, canvasText, lerp, clamp, rgba, legend } = KIT;
  const X = FGPX;
  const D = X.D;
  const SCENES = (window.SCENES = window.SCENES || []);
  const beat = (c, d) => ({ c, d });
  const R = String.raw;

  const LEFT_X = 90;
  const seeThrough = (el) => {
    el.node.style.background = 'transparent';
    return el;
  };
  const B = (mode) => X.fitOf('B', mode);

  // ---------------------------------------------------------------- はじめに
  SCENES.push({
    id: '0',
    chapter: 0,
    kind: 'title',
    title: 'はじめに',
    beats: [
      beat('ガウス過程回帰に、Scan 方向や Mark 番号のような質的変数を入れるとき、中で行われる計算を解説します。', 9),
      beat('扱い方は、同時推定と加法カーネルの2つと、それぞれに交互作用を足すかどうかで4通りです。全部で7章です。'),
    ],
    build(ui) {
      ui.text('ガウス過程回帰の質的変数と交互作用', { x: 0, y: 84, w: W, align: 'center', size: 64, weight: 800 });
      ui.text('同時推定と加法カーネル ― 交互作用の有無で何を計算しているか', { x: 0, y: 186, w: W, align: 'center', size: 31, color: C.text2, delay: 0.3 });
      CHAPTERS.forEach((title, i) => {
        const left = i < 4;
        ui.text(`<span class="toc-num">${i + 1}</span>${title}`, { x: left ? 150 : 850, y: 290 + (left ? i : i - 4) * 52, size: 24, delay: 0.6 + 0.12 * i });
      });
      ui.text('例のデータは説明用に作った合成データです。計算は LUCAS（MATLAB）の gprFitPredict と同じ式で行い、結果が一致することを確かめています', { x: 150, y: 540, w: 1300, size: 20, color: C.muted, at: 1, lh: 1.5 });
    },
  });

  // ---------------------------------------------------------------- この動画のポイント
  const POINT_CARDS = [
    { x: 90, y: 116 },
    { x: 810, y: 116 },
    { x: 90, y: 436 },
    { x: 810, y: 436 },
  ];
  const POINT_CARD_W = 700;
  const POINT_CARD_H = 300;
  const FIG = { dx: 440, dy: 70, w: 220, h: 200 };
  SCENES.push({
    id: 'P',
    chapter: 0.5,
    chapterLabel: '',
    kind: 'points',
    title: 'この動画のポイント',
    beats: [
      beat('この動画のポイントです。', 4),
      beat('① 質的変数による「ずれ」は、平均に入れるか、カーネルに入れるかのどちらかです。違いはそこだけです。', 10),
      beat('② 同時推定は、効果コードの列を平均の基底関数に加え、ずれ β を一般化最小二乗で求めます。', 10),
      beat('③ 加法カーネルは、水準が同じなら τ² を足します。推定するのはずれの大きさ τ で、ずれは0の方へ縮みます。', 11),
      beat('④ 交互作用は、同時推定では効果コードの積の列、加法カーネルでは「どちらも同じなら1」の項で表します。', 11),
      beat('この4つを、式と図で順に確かめていきます。', 5),
    ],
    build(ui) {
      const cards = [
        ['① ずれを入れる場所', R`$y = h(x)^{\mathsf T}\beta + f(x) + \varepsilon$<br>平均に入れる → 同時推定<br>カーネルに入れる → 加法カーネル`],
        ['② 同時推定', R`$H = [\,1,\ c_s,\ c_{m}\,]$<br>$\hat\beta = (H^{\mathsf T}K_y^{-1}H)^{-1}H^{\mathsf T}K_y^{-1}y$`],
        ['③ 加法カーネル', R`$k = \sigma_f^2 g(r) + \tau_s^2\delta_s + \tau_m^2\delta_m$<br>$\delta$：水準が同じなら 1`],
        ['④ 交互作用', R`同時推定：$c_s \times c_m$ の列<br>加法：$\tau_{sm}^2\,\delta_s\delta_m$ の項`],
      ];
      cards.forEach(([title, body], i) => {
        const p = POINT_CARDS[i];
        const k = i + 1;
        seeThrough(ui.card({ x: p.x, y: p.y, w: POINT_CARD_W, h: POINT_CARD_H, at: k, glow: [{ from: k, to: k + 1 }] }));
        ui.text(title, { x: p.x + 28, y: p.y + 24, size: 26, weight: 700, at: k });
        ui.text(body, { x: p.x + 28, y: p.y + 92, w: 400, size: 21, lh: 1.75, color: C.text2, at: k, delay: 0.3 });
      });
      return { fig: (i) => ({ x: POINT_CARDS[i].x + FIG.dx, y: POINT_CARDS[i].y + FIG.dy, w: FIG.w, h: FIG.h }) };
    },
    draw(ctx, s, st) {
      if (s.beat >= 1) {
        const f = st.fig(0);
        const a = s.p(1, 0.8, 0.4);
        X.box(ctx, f.x + 40, f.y, 140, 54, '質的変数', { alpha: a, size: 19 });
        X.box(ctx, f.x - 10, f.y + 140, 110, 56, '平均 Hβ', { color: C.blue, alpha: a * s.p(1, 0.6, 1), size: 19 });
        X.box(ctx, f.x + 120, f.y + 140, 110, 56, 'カーネル k', { color: C.orange, alpha: a * s.p(1, 0.6, 1.3), size: 19 });
        X.arrow(ctx, f.x + 90, f.y + 58, f.x + 45, f.y + 134, { alpha: a * s.p(1, 0.6, 1), color: C.blue });
        X.arrow(ctx, f.x + 130, f.y + 58, f.x + 175, f.y + 134, { alpha: a * s.p(1, 0.6, 1.3), color: C.orange });
      }
      if (s.beat >= 2) {
        const f = st.fig(1);
        const a = s.p(2, 0.8, 0.4);
        X.codeGrid(ctx, f.x + 30, f.y + 6, X.sortedCodeRows.map((r) => r.slice(0, 4)), { cellW: 36, cellH: 4, alpha: a, upto: s.p(2, 1.2, 0.4) });
        ['1', 'cs', 'cm1', 'cm2'].forEach((t, j) => canvasText(ctx, t, f.x + 48 + j * 39, f.y - 2, { size: 13, color: C.muted, align: 'center', alpha: a }));
      }
      if (s.beat >= 3) {
        const f = st.fig(2);
        const a = s.p(3, 0.8, 0.4);
        X.heat(ctx, 'pTotal', D.kernel.total, f.x + 20, f.y, 190, { max: 3.2, alpha: a });
      }
      if (s.beat >= 4) {
        const f = st.fig(3);
        const a = s.p(4, 0.8, 0.4);
        X.heat(ctx, 'pBoth', D.kernel.bothSame, f.x + 20, f.y, 190, { max: 1, alpha: a });
      }
    },
  });

  // ---------------------------------------------------------------- 第1章 理論: モデル
  SCENES.push({
    id: '1T',
    chapter: 1,
    kind: 'theory',
    title: 'ガウス過程回帰のモデルと、質的変数の入れ場所',
    beats: [
      beat('ガウス過程回帰では、計測値を、平均と、なめらかな空間の形と、計測のばらつきの3つの和とみます。'),
      beat('平均は、基底関数 $h(x)$ と係数 $\\beta$ の積です。空間の形は平均0のガウス過程で、カーネル $k$ が形を決めます。', 10),
      beat('質的変数の扱い方の違いは、水準ごとのずれを、平均に入れるか、カーネルに入れるかだけです。'),
      beat('平均に入れるのが同時推定、カーネルに入れるのが加法カーネルです。交互作用は、どちらにも足せます。'),
    ],
    build(ui) {
      ui.tex(R`y_i = \underbrace{h(x_i)^{\mathsf T}\beta}_{\text{平均}} + \underbrace{f(x_i)}_{\text{空間の形}} + \underbrace{\varepsilon_i}_{\text{ばらつき}}`, { x: LEFT_X, y: 112, size: 34 });
      ui.tex(R`f \sim \mathrm{GP}\big(0,\ k(x, x')\big),\qquad \varepsilon_i \sim \mathcal N(0,\ \sigma_n^2)`, { x: LEFT_X + 820, y: 128, size: 26, color: C.text2, at: 1 });
      ui.tex(R`k(x, x') = \sigma_f^2\, g(r),\quad r = |x - x'|/\ell \quad (\text{例：matern52})`, { x: LEFT_X + 820, y: 184, size: 22, color: C.muted, at: 1, delay: 0.3 });
      ui.table({
        x: LEFT_X, y: 300, widths: [330, 520, 570], size: 23, rowH: 54, aligns: ['left', 'left', 'left'],
        header: ['扱い方', '平均 $h(x)^{\\mathsf T}\\beta$', 'カーネル $k$'],
        rows: [
          ['使わない', R`$\beta_0$`, R`$\sigma_f^2 g(r)$`],
          ['同時推定', R`$\beta_0 + $ 効果コード × $\beta$`, R`$\sigma_f^2 g(r)$`],
          ['同時推定＋交互作用', R`上に、効果コードの積の列を追加`, R`$\sigma_f^2 g(r)$`],
          ['加法カーネル', R`$\beta_0$`, R`$\sigma_f^2 g(r) + \tau_s^2\delta_s + \tau_m^2\delta_m$`],
          ['加法カーネル＋交互作用', R`$\beta_0$`, R`上に $\tau_{sm}^2\,\delta_s\delta_m$ を追加`],
        ],
        at: 2, rowDelay: 0.25, delay: 0.2,
        glowRows: [null, [{ from: 3, to: 4, color: C.blue }], [{ from: 3, to: 4, color: C.blue }], [{ from: 3, to: 4, color: C.orange }], [{ from: 3, to: 4, color: C.orange }]],
      });
      ui.text('$\\delta_s$：2点の Scan 方向が同じなら 1、違えば 0（$\\delta_m$ は Mark 番号）', { x: LEFT_X, y: 640, size: 20, color: C.muted, at: 2, delay: 1.4 });
    },
  });

  // ---------------------------------------------------------------- 第1章 理論: 計算の流れ
  const FLOW = { x: 1010, y: 120, w: 230, h: 64, gap: 104 };
  SCENES.push({
    id: '1F',
    chapter: 1,
    kind: 'theory',
    title: 'どの扱い方でも同じ計算の流れ',
    beats: [
      beat('計算の流れは、どの扱い方でも同じです。まず、ハイパーパラメータ $\\theta$ を決めると、行列 $K_y$ が決まります。', 10),
      beat('平均の係数 $\\beta$ は、一般化最小二乗で求めます。$K_y$ の逆行列で重みをつけた最小二乗です。'),
      beat('その $\\beta$ を入れた対数周辺尤度を計算し、大きくなるように $\\theta$ を動かします。$\\beta$ は式で求まるので、探すのは $\\theta$ だけです。', 12),
      beat('$\\theta$ は対数にして、上下限つきの L-BFGS で探します。勾配も式で計算できます。'),
      beat('最後に、評価点の推定値を、平均の部分と、カーネルの部分の和で求めます。'),
    ],
    build(ui) {
      ui.tex(R`K_y = K(\theta) + \sigma_n^2 I,\qquad \theta = (\ell,\ \sigma_f,\ [\tau],\ \sigma_n)`, { x: LEFT_X, y: 112, size: 28, glow: [{ from: 0, to: 1 }] });
      ui.tex(R`\hat\beta = \left(H^{\mathsf T}K_y^{-1}H\right)^{-1}H^{\mathsf T}K_y^{-1}\,y`, { x: LEFT_X, y: 196, size: 32, at: 1, glow: [{ from: 1, to: 2 }] });
      ui.tex(R`\log L(\theta) = -\tfrac12 (y - H\hat\beta)^{\mathsf T}K_y^{-1}(y - H\hat\beta) - \tfrac12\log|K_y| - \tfrac n2\log 2\pi`, { x: LEFT_X, y: 300, size: 25, at: 2, glow: [{ from: 2, to: 3 }] });
      ui.tex(R`\frac{\partial \log L}{\partial \theta_k} = \tfrac12\,\mathrm{tr}\!\left[\left(\alpha\alpha^{\mathsf T} - K_y^{-1}\right)\frac{\partial K_y}{\partial \theta_k}\right],\quad \alpha = K_y^{-1}(y - H\hat\beta)`, { x: LEFT_X, y: 410, size: 24, at: 3, glow: [{ from: 3, to: 4 }] });
      ui.tex(R`\hat\mu(x_*) = h_*^{\mathsf T}\hat\beta + k_*^{\mathsf T}\alpha`, { x: LEFT_X, y: 540, size: 34, at: 4, glow: [{ from: 4, to: 5 }] });
      ui.text('$h_*$：評価点の基底関数、$k_*$：評価点と学習点のカーネル', { x: LEFT_X, y: 612, size: 20, color: C.muted, at: 4, delay: 0.4 });
    },
    draw(ctx, s) {
      const labels = ['θ を決める', '行列 Ky を作る', 'β を一般化最小二乗で', '対数周辺尤度 log L', '評価点の推定値'];
      const ys = labels.map((_, i) => FLOW.y + i * FLOW.gap);
      labels.forEach((label, i) => {
        const appear = i <= 3 ? s.p(0, 0.6, 0.2 + 0.25 * i) : s.p(4, 0.6, 0.2);
        const isActive = (s.beat === 0 && i <= 1) || (s.beat === 1 && i === 2) || ((s.beat === 2 || s.beat === 3) && i === 3) || (s.beat === 4 && i === 4);
        X.box(ctx, FLOW.x, ys[i], FLOW.w, FLOW.h, label, { alpha: appear, active: isActive ? 1 : 0, size: 19 });
        if (i > 0 && i <= 3) X.arrow(ctx, FLOW.x + FLOW.w / 2, ys[i - 1] + FLOW.h + 4, FLOW.x + FLOW.w / 2, ys[i] - 6, { alpha: appear });
      });
      // log L から θ へ戻る輪（L-BFGS の反復）
      const loopA = s.p(2, 0.8, 0.4);
      if (loopA > 0) {
        const xr = FLOW.x + FLOW.w + 50;
        ctx.save();
        ctx.globalAlpha *= loopA;
        ctx.strokeStyle = C.yellow;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(FLOW.x + FLOW.w + 6, ys[3] + FLOW.h / 2);
        ctx.lineTo(xr, ys[3] + FLOW.h / 2);
        ctx.lineTo(xr, ys[0] + FLOW.h / 2);
        ctx.stroke();
        ctx.restore();
        X.arrow(ctx, xr, ys[0] + FLOW.h / 2, FLOW.x + FLOW.w + 8, ys[0] + FLOW.h / 2, { color: C.yellow, alpha: loopA });
        canvasText(ctx, 'θ を更新', xr + 12, (ys[0] + ys[3]) / 2 + FLOW.h / 2 - 8, { size: 18, color: C.yellow, alpha: loopA });
        canvasText(ctx, '（L-BFGS）', xr + 12, (ys[0] + ys[3]) / 2 + FLOW.h / 2 + 18, { size: 16, color: C.muted, alpha: s.p(3, 0.6, 0.2) });
      }
      const doneA = s.p(4, 0.6, 0.1);
      X.arrow(ctx, FLOW.x + FLOW.w / 2, ys[3] + FLOW.h + 4, FLOW.x + FLOW.w / 2, ys[4] - 6, { alpha: doneA, dash: [6, 5] });
      canvasText(ctx, '止まったら', FLOW.x + FLOW.w / 2 + 14, ys[3] + FLOW.h + 26, { size: 16, color: C.muted, alpha: doneA });
    },
  });

  // ---------------------------------------------------------------- 第1章 図解: 例のデータ
  const DATA_PLOT = X.dataPlot({ x: 140, y: 140, w: 860, h: 520 });
  const NONE_B = B('none');
  const TRUE_NOISE = D.noiseStd;
  SCENES.push({
    id: '1V',
    chapter: 1,
    kind: 'visual',
    title: '例のデータ（主効果だけのデータ）',
    beats: [
      beat(`例のデータです。位置 x の ${X.N} 点で、Scan 方向が2水準、Mark 番号が3水準です。Mark 3 だけ、${X.countOf(3)} 点と少なくしました。`, 10),
      beat('計測値は、なめらかな面内の形に、Scan 方向のずれと Mark 番号のずれを足し、ばらつきを加えて作りました。', 10),
      beat('色が Mark 番号、塗りつぶしと白抜きが Scan 方向です。同じ位置でも、水準ごとに上下にずれています。'),
      beat(`質的変数を使わないと、ずれは計測のばらつきとして扱われます。$\\sigma_n$ は ${fmt(NONE_B.noise, 2)} と、本当の ${fmt(TRUE_NOISE, 1)} の約 ${Math.round(NONE_B.noise / TRUE_NOISE)} 倍に推定されました。`, 12),
      beat(`学習に使っていない位置と水準の組での誤差は ${fmt(NONE_B.rmse, 2)} nm で、ずれの分だけ外れます。`),
    ],
    build(ui) {
      ui.tex(R`y = f(x) + \underbrace{u_s}_{\text{Scan 方向}} + \underbrace{v_m}_{\text{Mark 番号}} + \varepsilon`, { x: 1060, y: 140, size: 28, at: 1 });
      ui.table({
        x: 1060, y: 230, widths: [170, 150, 150], size: 20, rowH: 40,
        header: ['水準', '本当のずれ', '点の数'],
        rows: [
          ...D.scanEffect.map((v, j) => [`方向${j + 1}`, fmt(v, 1), String(D.scan.filter((s) => s === j + 1).length)]),
          ...D.markEffect.map((v, j) => [`Mark ${j + 1}`, fmt(v, 1), String(X.countOf(j + 1))]),
        ],
        at: 1, delay: 0.4, rowDelay: 0.12,
      });
      ui.text(`ばらつき $\\varepsilon$ の標準偏差 ${fmt(TRUE_NOISE, 1)} nm`, { x: 1060, y: 500, size: 19, color: C.muted, at: 1, delay: 1.2 });
      seeThrough(ui.card({ x: 1050, y: 548, w: 470, h: 150, title: '使わない（平均は定数）', at: 3, accent: C.yellow }));
      ui.text(`推定した $\\sigma_n$ = ${fmt(NONE_B.noise, 2)} nm`, { x: 1076, y: 600, size: 22, at: 3, delay: 0.3 });
      ui.text(`推定の誤差 = ${fmt(NONE_B.rmse, 2)} nm`, { x: 1076, y: 642, size: 22, at: 4 });
    },
    draw(ctx, s) {
      const a = s.p(0, 0.8);
      X.drawAxes(ctx, DATA_PLOT, a);
      DATA_PLOT.line(ctx, D.grid, D.trueShape, { color: C.muted, width: 2.5, dash: [8, 6], alpha: a * s.p(1, 0.8, 0.2) * (1 - 0.6 * s.p(3, 0.6)) });
      if (s.beat >= 1) DATA_PLOT.label(ctx, '面内の形 f(x)（本当）', 0.55, -1.8, { size: 16, color: C.muted, alpha: s.p(1, 0.8, 0.2) * (1 - s.p(3, 0.6)) });
      const fit = NONE_B.spatial;
      const band = s.p(3, 1, 0.3);
      DATA_PLOT.band(ctx, D.grid, fit.map((v) => v - NONE_B.noise), fit.map((v) => v + NONE_B.noise), { color: C.yellow, alpha: 0.16 * band });
      X.drawPoints(ctx, DATA_PLOT, X.scenario('B').y, { alpha: a });
      DATA_PLOT.line(ctx, D.grid, fit, { color: C.yellow, width: 3.5, alpha: band, upto: s.p(3, 1.2, 0.3) });
      if (s.beat >= 3) DATA_PLOT.label(ctx, '推定 ± σn', -0.95, 3.6, { size: 17, color: C.yellow, alpha: band });
      X.levelLegend(ctx, 150, 728, { alpha: s.p(2, 0.6) });
    },
  });

  // ---------------------------------------------------------------- 第2章 理論: 同時推定
  SCENES.push({
    id: '2T',
    chapter: 2,
    kind: 'theory',
    title: '同時推定 ― 効果コードを平均の基底関数に加える',
    beats: [
      beat('同時推定では、質的変数を効果コードという数の列にして、平均の基底関数 $H$ に加えます。'),
      beat('効果コードは、水準の数より1つ少ない列で表します。最後の水準だけ、すべての列が −1 です。'),
      beat('こうすると水準ごとのずれの和が0になり、$\\beta_0$ が全水準の平均になります。Mark 3 のずれは $-\\beta_{m1}-\\beta_{m2}$ です。', 12),
      beat('$\\beta$ は、ハイパーパラメータを動かすたびに一般化最小二乗で求め直します。$\\beta$ と $\\theta$ を同時に推定するので、同時推定と呼びます。', 12),
      beat('カーネルは空間の項だけで、使わないときと同じです。ずれを、決まった値、つまり固定効果として推定します。'),
    ],
    build(ui) {
      ui.table({
        x: LEFT_X, y: 120, widths: [150, 120], size: 22, rowH: 46,
        header: ['Scan 方向', '$c_s$'],
        rows: [['方向1', '1'], ['方向2', '−1']],
        at: 1,
      });
      ui.table({
        x: LEFT_X + 330, y: 120, widths: [150, 120, 120], size: 22, rowH: 46,
        header: ['Mark 番号', '$c_{m1}$', '$c_{m2}$'],
        rows: [['Mark 1', '1', '0'], ['Mark 2', '0', '1'], ['Mark 3', '−1', '−1']],
        at: 1, delay: 0.3, glowRows: [null, null, [{ from: 1, to: 3 }]],
      });
      ui.tex(R`H = \begin{bmatrix} 1 & c_s(1) & c_{m1}(1) & c_{m2}(1) \\ \vdots & \vdots & \vdots & \vdots \\ 1 & c_s(n) & c_{m1}(n) & c_{m2}(n) \end{bmatrix},\quad \beta = \begin{bmatrix}\beta_0\\ \beta_s\\ \beta_{m1}\\ \beta_{m2}\end{bmatrix}`, { x: 870, y: 116, size: 26 });
      ui.tex(R`\text{Mark 3 のずれ} = -\beta_{m1} - \beta_{m2}\qquad (\text{ずれの和} = 0)`, { x: LEFT_X, y: 340, size: 26, at: 2 });
      ui.tex(R`\hat\beta(\theta) = \left(H^{\mathsf T}K_y^{-1}H\right)^{-1}H^{\mathsf T}K_y^{-1}y \ \ \Rightarrow\ \ \log L\big(\theta,\ \hat\beta(\theta)\big)\ \text{を最大に}`, { x: LEFT_X, y: 430, size: 26, at: 3 });
      ui.tex(R`K_y = \sigma_f^2\,g(r) + \sigma_n^2 I \qquad \theta = (\ell,\ \sigma_f,\ \sigma_n)`, { x: LEFT_X, y: 530, size: 26, at: 4 });
      ui.text('ずれ $\\beta$ は「決まった値」＝ 固定効果', { x: LEFT_X, y: 610, size: 24, color: C.blue, weight: 700, at: 4, delay: 0.4 });
    },
  });

  // ---------------------------------------------------------------- 第2章 図解: 同時推定
  const GRID_X = 150;
  const GRID_Y = 170;
  const GRID_CELL = { w: 46, h: 11 };
  const FIT_PLOT = X.dataPlot({ x: 640, y: 130, w: 860, h: 330 });
  const BASIS_B = B('basis');
  const EFFECT_CATS = ['方向1', '方向2', 'Mark 1', 'Mark 2', 'Mark 3'];
  const trueEffects = [...D.scanEffect, ...D.markEffect];
  const effectsOf = (fit) => [...fit.scanEffects, ...fit.markEffects];
  SCENES.push({
    id: '2V',
    chapter: 2,
    kind: 'visual',
    title: '同時推定で例のデータを当てはめる',
    beats: [
      beat(`左が例のデータの $H$ です。行が ${X.N} 点、列が定数・Scan 方向の1列・Mark 番号の2列です。赤が +1、青が −1 です。`, 11),
      beat(`推定した $\\beta$ から水準ごとのずれを計算します。Scan 方向は ±${fmt(BASIS_B.scanEffects[0], 2)}、Mark 番号は ${BASIS_B.markEffects.map((v) => fmt(v, 2)).join('、')} で、本当の値に近い値です。`, 12),
      beat('計測値から推定したずれを引くと、点が1本の曲線に集まります。これが空間の形の推定です。'),
      beat(`ばらつき $\\sigma_n$ は ${fmt(BASIS_B.noise, 2)} で、本当の ${fmt(TRUE_NOISE, 1)} に近くなりました。推定の誤差は ${fmt(BASIS_B.rmse, 2)} nm です。`),
    ],
    build(ui) {
      ['1', '$c_s$', '$c_{m1}$', '$c_{m2}$'].forEach((t, j) => ui.text(t, { x: GRID_X + j * (GRID_CELL.w + 3), y: GRID_Y - 40, w: GRID_CELL.w, align: 'center', size: 20, color: C.text2 }));
      ui.text('行＝学習点（Scan 方向 → Mark 番号 → 位置の順）', { x: GRID_X - 30, y: GRID_Y + X.N * GRID_CELL.h + 14, size: 16, color: C.muted, w: 420 });
      ui.text(`$\\hat\\beta$ = (${BASIS_B.beta.map((v) => fmt(v, 2)).join(', ')})`, { x: 640, y: 690, size: 22, at: 1, delay: 0.3 });
      ui.text(`$\\sigma_n$ = ${fmt(BASIS_B.noise, 2)}　誤差 ${fmt(BASIS_B.rmse, 2)} nm`, { x: 1100, y: 690, size: 22, at: 3, color: C.yellow });
    },
    draw(ctx, s) {
      const a = s.p(0, 0.8);
      X.levelStrip(ctx, GRID_X - 22, GRID_Y, X.N * GRID_CELL.h, { alpha: a, thick: 8 });
      X.codeGrid(ctx, GRID_X, GRID_Y, X.sortedCodeRows.map((r) => r.slice(0, 4)), { cellW: GRID_CELL.w, cellH: GRID_CELL.h, alpha: a, upto: s.p(0, 1.5, 0.3) });
      // 右上: 点とずれを除く演出
      X.drawAxes(ctx, FIT_PLOT, a);
      const collapse = s.p(2, 1.6, 0.3);
      X.drawPoints(ctx, FIT_PLOT, X.scenario('B').y, { alpha: a, shift: X.pointOffsets(BASIS_B), k: collapse, r: 6 });
      FIT_PLOT.line(ctx, D.grid, BASIS_B.spatial, { color: C.yellow, width: 3.5, alpha: s.p(2, 0.8, 1.6), upto: s.p(2, 1.2, 1.6) });
      if (s.beat >= 2) FIT_PLOT.label(ctx, '計測値 − 推定したずれ', -1.0, 3.7, { size: 17, color: C.yellow, alpha: s.p(2, 0.8, 1.6) });
      // 右下: 水準ごとのずれ（推定と本当）
      const bars = s.p(1, 0.8, 0.2);
      X.barChart(ctx, { x: 700, y: 520, w: 560, h: 120 }, EFFECT_CATS, [
        { values: effectsOf(BASIS_B), color: C.blue },
        { values: trueEffects, color: C.text2, outline: true },
      ], { yr: [-1.2, 1.2], ticks: [-1, 0, 1], alpha: bars, grow: s.p(1, 1, 0.3), catSize: 15 });
      X.swatches(ctx, [{ color: C.blue, label: '同時推定' }, { color: C.text2, outline: true, label: '本当' }], 1300, 560, { alpha: bars, vertical: true });
    },
  });
})();
