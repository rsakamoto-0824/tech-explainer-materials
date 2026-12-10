// scenes-c.js — 第5章（同時推定＋交互作用）、第6章（加法カーネル＋交互作用）、第7章（予測の計算と比較）、まとめ、おわり。
(() => {
  const { W, C, Plot, fmt, canvasText, rgba, legend, clamp } = KIT;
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
  const C_BASIS = X.fitOf('C', 'basis');
  const C_INT = X.fitOf('C', 'basis_int');
  const C_ADD = X.fitOf('C', 'additive');
  const C_ADDINT = X.fitOf('C', 'additive_int');
  const B_ADDINT = X.fitOf('B', 'additive_int');
  const TRUE_INT = X.CELLS.map(([s, m]) => D.interaction[s - 1][m - 1]);
  const MC = D.monteCarlo;
  const mcOf = (scenario, mode) => MC.mean[scenario][MC.modes.indexOf(mode)];

  // ---------------------------------------------------------------- 第5章 理論: 同時推定＋交互作用
  SCENES.push({
    id: '5T',
    chapter: 5,
    kind: 'theory',
    title: '同時推定＋交互作用 ― 効果コードの積の列を加える',
    beats: [
      beat('交互作用は、2つの質的変数の組み合わせで生じるずれです。例えば、Mark 番号ごとに Scan 方向のずれ方が違う場合です。', 11),
      beat('同時推定では、2つの効果コードの列を掛け合わせた列を、$H$ に加えます。'),
      beat('Scan 方向の1列と Mark 番号の2列の積で、2列増えます。$H$ は6列になり、6つの水準の組のずれを別々に推定できます。', 12),
      beat('質的変数が3つ以上なら、すべての2つの組の積を加えます。3つの積は加えません。水準が多いと、列の数が急に増えます。', 11),
    ],
    build(ui) {
      ui.tex(R`y = f(x) + u_s + v_m + \underbrace{w_{sm}}_{\text{組のずれ}} + \varepsilon`, { x: LEFT_X, y: 112, size: 30 });
      ui.tex(R`H = \big[\ 1,\ \ c_s,\ \ c_{m1},\ \ c_{m2},\ \ \htmlClass{hlA}{c_s c_{m1}},\ \ \htmlClass{hlB}{c_s c_{m2}}\ \big]`, {
        x: LEFT_X, y: 214, size: 32, at: 1,
        hl: [{ cls: 'hlA', from: 1, to: 3 }, { cls: 'hlB', from: 1, to: 3 }],
      });
      ui.table({
        x: LEFT_X, y: 312, widths: [210, 90, 110, 110, 150, 150], size: 21, rowH: 42,
        header: ['水準の組', '$c_s$', '$c_{m1}$', '$c_{m2}$', '$c_s c_{m1}$', '$c_s c_{m2}$'],
        rows: X.CELLS.map(([s, m]) => {
          const r = X.codeRow(s, m);
          return [`方向${s}・Mark ${m}`, ...r.slice(1).map((v) => (v < 0 ? `−${-v}` : String(v)))];
        }),
        at: 2, rowDelay: 0.12,
      });
      seeThrough(ui.card({ x: 1000, y: 312, w: 510, h: 250, title: '列の数（定数を含む）', at: 3 }));
      ui.tex(R`1 + \sum_a (L_a - 1) + \sum_{a<b} (L_a - 1)(L_b - 1)`, { x: 1024, y: 380, size: 24, at: 3, delay: 0.2 });
      ui.text('例：$1 + (1 + 2) + 1\\times 2 = 6$', { x: 1024, y: 450, size: 22, color: C.text2, at: 3, delay: 0.4 });
      ui.text('例：水準 10 と 10 の組 → 交互作用だけで 81 列', { x: 1024, y: 500, size: 20, color: C.muted, at: 3, delay: 0.6 });
    },
  });

  // ---------------------------------------------------------------- 第5章 図解
  const GRID_X = 140;
  const GRID_Y = 170;
  const CELL = { w: 46, h: 11 };
  const RES_BOX = { x: 680, y: 160, w: 560, h: 300 };
  SCENES.push({
    id: '5V',
    chapter: 5,
    kind: 'visual',
    title: '交互作用のあるデータを、積の列の有無で当てはめる',
    beats: [
      beat('交互作用を加えたデータです。Mark ごとに、Scan 方向のずれ方を変えました。破線の枠が、本当の組のずれです。'),
      beat('交互作用のない同時推定で当てはめ、水準の組ごとに残差の平均をとると、組み合わせのずれが残ります。', 11),
      beat(`$\\sigma_n$ は ${fmt(C_BASIS.noise, 2)} と大きくなり、誤差は ${fmt(C_BASIS.rmse, 2)} nm でした。残ったずれを、ばらつきとして扱ったためです。`, 11),
      beat(`積の列を加えると、残差の平均はほぼ0になり、$\\sigma_n$ は ${fmt(C_INT.noise, 2)}、誤差は ${fmt(C_INT.rmse, 2)} nm に下がりました。`, 11),
    ],
    build(ui) {
      ['1', '$c_s$', '$c_{m1}$', '$c_{m2}$', '$c_sc_{m1}$', '$c_sc_{m2}$'].forEach((t, j) =>
        ui.text(t, { x: GRID_X + j * (CELL.w + 3) - 6, y: GRID_Y - 40, w: CELL.w + 12, align: 'center', size: j >= 4 ? 15 : 19, color: C.text2, at: j >= 4 ? 3 : 0 }),
      );
      ui.text('水準の組ごとの残差の平均 [nm]', { x: RES_BOX.x, y: 112, size: 20, color: C.text2 });
      ui.table({
        x: 680, y: 580, widths: [300, 160, 160], size: 21, rowH: 42,
        header: ['同時推定', '$\\sigma_n$', '誤差'],
        rows: [
          ['交互作用なし', fmt(C_BASIS.noise, 2), `${fmt(C_BASIS.rmse, 2)} nm`],
          ['＋交互作用（積の列）', fmt(C_INT.noise, 2), `${fmt(C_INT.rmse, 2)} nm`],
        ],
        rowAt: [2, 3], glowRows: [[{ from: 2, to: 3, color: C.red }], [{ from: 3, to: 4, color: C.aqua }]],
      });
      ui.text(`積の列の係数 = ${fmt(C_INT.beta[4], 2)}, ${fmt(C_INT.beta[5], 2)}（本当は ${fmt(D.interaction[0][0], 1)}, ${fmt(D.interaction[0][1], 1)}）`, { x: 1320, y: 630, w: 210, size: 17, color: C.muted, at: 3, delay: 0.5, lh: 1.5 });
    },
    draw(ctx, s) {
      const a = s.p(0, 0.8);
      X.levelStrip(ctx, GRID_X - 22, GRID_Y, X.N * CELL.h, { alpha: a, thick: 8 });
      X.codeGrid(ctx, GRID_X, GRID_Y, X.sortedCodeRows, { cellW: CELL.w, cellH: CELL.h, alpha: a, colAlpha: [1, 1, 1, 1, s.p(3, 0.8), s.p(3, 0.8)] });
      const showInt = s.p(3, 1, 0.2);
      X.barChart(ctx, RES_BOX, X.CELL_LABELS, [
        { values: C_BASIS.cellResidual, color: C.blue, alpha: s.p(1, 0.6) },
        { values: C_INT.cellResidual, color: '#7fb4f0', alpha: showInt },
        { values: TRUE_INT, color: C.text2, outline: true },
      ], { yr: [-1, 1], ticks: [-1, -0.5, 0, 0.5, 1], digits: 1, alpha: a, grow: 1, catSize: 14 });
      X.swatches(ctx, [{ color: C.blue, label: '交互作用なし' }, { color: '#7fb4f0', label: '＋交互作用（ほぼ 0）' }, { color: C.text2, outline: true, label: '本当の組のずれ' }], 1270, 200, { alpha: a, vertical: true });
    },
  });

  // ---------------------------------------------------------------- 第6章 理論: 加法カーネル＋交互作用
  SCENES.push({
    id: '6T',
    chapter: 6,
    kind: 'theory',
    title: '加法カーネル＋交互作用 ― 「どちらも同じ」の項を足す',
    beats: [
      beat('加法カーネルでは、水準の組ごとのずれも、平均0、分散 $\\tau_{sm}^2$ の確率変数とみなします。'),
      beat('2点の Scan 方向と Mark 番号がどちらも同じときだけ、$\\tau_{sm}^2$ を足します。2つの「同じなら1」の行列の、要素ごとの積です。', 12),
      beat('増えるハイパーパラメータは、2つの質的変数の組ごとに1つの $\\tau$ だけです。水準が多くても、推定する数はほとんど増えません。', 11),
      beat('交互作用が無ければ $\\tau_{sm}$ は0に近くなり、有れば大きくなります。入れるかどうかを、周辺尤度が決めます。'),
    ],
    build(ui) {
      ui.tex(R`w_{sm} \sim \mathcal N(0,\ \tau_{sm}^2)\quad (\text{水準の組ごと})`, { x: LEFT_X, y: 116, size: 28 });
      ui.tex(R`k(i, j) = \sigma_f^2 g(r_{ij}) + \tau_s^2\delta_s + \tau_m^2\delta_m + \htmlClass{hlC}{\tau_{sm}^2\,\delta_s(i, j)\,\delta_m(i, j)}`, {
        x: LEFT_X, y: 220, size: 32, at: 1, hl: [{ cls: 'hlC', from: 1, to: 2, color: C.orange }],
      });
      ui.table({
        x: LEFT_X, y: 320, widths: [380, 130, 130, 200], size: 21, rowH: 42,
        header: ['2点の水準', '$\\delta_s$', '$\\delta_m$', '$\\delta_s\\delta_m$'],
        rows: [
          ['方向1・Mark 2 と 方向1・Mark 2', '1', '1', '1'],
          ['方向1・Mark 2 と 方向1・Mark 3', '1', '0', '0'],
          ['方向1・Mark 2 と 方向2・Mark 2', '0', '1', '0'],
        ],
        at: 1, delay: 0.5, rowDelay: 0.2,
      });
      ui.tex(R`\theta = (\ell,\ \sigma_f,\ \tau_s,\ \tau_m,\ \tau_{sm},\ \sigma_n),\qquad H = [\,1\,]`, { x: LEFT_X, y: 520, size: 28, at: 2 });
      ui.text('$\\tau_{sm} \\approx 0$ → 交互作用なしと同じ式に戻る', { x: LEFT_X, y: 610, size: 24, color: C.orange, weight: 700, at: 3 });
    },
  });

  // ---------------------------------------------------------------- 第6章 図解
  const HEAT6 = { y: 160, size: 220, xs: [90, 420, 750] };
  const TAU_NAMES = ['$\\tau_s$', '$\\tau_m$', '$\\tau_{sm}$'];
  SCENES.push({
    id: '6V',
    chapter: 6,
    kind: 'visual',
    title: '組の項の行列と、データで変わる τsm',
    beats: [
      beat('Scan 方向の行列と Mark 番号の行列を要素ごとに掛けると、水準の組ごとの細かいブロックになります。'),
      beat(`交互作用の無いデータでは、$\\tau_{sm}$ は下限近くの ${fmt(B_ADDINT.tau[2], 4)} まで小さくなり、加法カーネルと同じ答えになりました。`, 11),
      beat(`交互作用のあるデータでは、$\\tau_{sm}$ は ${fmt(C_ADDINT.tau[2], 2)} と大きくなり、誤差は ${fmt(C_ADDINT.rmse, 2)} nm まで下がりました。交互作用の無い加法カーネルは ${fmt(C_ADD.rmse, 2)} nm です。`, 13),
      beat(`このとき Mark 番号の $\\tau_m$ は ${fmt(C_ADDINT.tau[1], 2)} に小さくなりました。Mark のずれの多くを、組の項が受け持ったためです。`, 11),
      beat('主効果と交互作用の分け方は1通りに決まらないので、組ごとのずれの合計で見ます。合計は、本当の値とよく合っています。', 11),
    ],
    build(ui) {
      ['$\\delta_s$', '$\\delta_m$', '$\\delta_s\\delta_m$'].forEach((t, i) => ui.text(t, { x: HEAT6.xs[i], y: HEAT6.y - 44, w: HEAT6.size, align: 'center', size: 24 }));
      ['×', '＝'].forEach((t, i) => ui.text(t, { x: HEAT6.xs[i] + HEAT6.size + 36, y: HEAT6.y + HEAT6.size / 2 - 26, size: 40, color: C.text2 }));
      ui.table({
        x: 1060, y: 120, widths: [130, 160, 160], size: 21, rowH: 42,
        header: ['', '交互作用なし', '交互作用あり'],
        rows: [
          ...[0, 1, 2].map((k) => [TAU_NAMES[k], fmt(B_ADDINT.tau[k], k === 2 ? 4 : 2), fmt(C_ADDINT.tau[k], 2)]),
          ['$\\sigma_n$', fmt(B_ADDINT.noise, 2), fmt(C_ADDINT.noise, 2)],
          ['誤差', `${fmt(B_ADDINT.rmse, 2)} nm`, `${fmt(C_ADDINT.rmse, 2)} nm`],
        ],
        at: 1, rowDelay: 0.1,
        glowRows: [null, [{ from: 3, to: 4 }], [{ from: 1, to: 3 }], null, [{ from: 2, to: 3 }]],
      });
      ui.text(`${MC.repeats} 回の繰り返しでの $\\tau_{sm}$ の中央値：交互作用なし ${fmt(MC.tauInteractionMedian[1], 2)}、あり ${fmt(MC.tauInteractionMedian[2], 2)}`, { x: 1060, y: 390, w: 470, size: 18, color: C.muted, at: 2, delay: 0.6, lh: 1.5 });
      ui.text('水準の組ごとのずれ [nm]（交互作用のあるデータ）', { x: 90, y: 446, size: 19, color: C.text2, at: 4 });
    },
    draw(ctx, s) {
      const a = s.p(0, 0.8);
      X.heat(ctx, 'h6s', D.kernel.scanSame, HEAT6.xs[0], HEAT6.y, HEAT6.size, { alpha: a });
      X.heat(ctx, 'h6m', D.kernel.markSame, HEAT6.xs[1], HEAT6.y, HEAT6.size, { alpha: a * s.p(0, 0.6, 0.5) });
      X.heat(ctx, 'h6b', D.kernel.bothSame, HEAT6.xs[2], HEAT6.y, HEAT6.size, { alpha: a * s.p(0, 0.6, 1.2) });
      X.levelStrip(ctx, HEAT6.xs[0] - 14, HEAT6.y, HEAT6.size, { alpha: a, thick: 7 });
      const bars = s.p(4, 0.8, 0.2);
      X.barChart(ctx, { x: 140, y: 490, w: 900, h: 170 }, X.CELL_LABELS, [
        { values: C_ADDINT.cells, color: '#f0a36a' },
        { values: X.scenario('C').trueCells, color: C.text2, outline: true },
      ], { yr: [-2.5, 2.5], ticks: [-2, 0, 2], alpha: bars, grow: s.p(4, 1, 0.4), catSize: 14 });
      X.swatches(ctx, [{ color: '#f0a36a', label: '加法カーネル＋交互作用' }, { color: C.text2, outline: true, label: '本当' }], 1080, 560, { alpha: bars, vertical: true });
    },
  });

  // ---------------------------------------------------------------- 第7章 理論: 予測の計算
  SCENES.push({
    id: '7T',
    chapter: 7,
    kind: 'theory',
    title: '評価点の推定値の計算',
    beats: [
      beat('評価点の推定値は、平均の部分と、カーネルの部分の和です。'),
      beat('同時推定では、評価点の効果コードを $h_*$ に入れて $\\hat\\beta$ と掛けます。カーネルの部分は空間の項だけです。'),
      beat('加法カーネルでは、$h_*$ は1だけです。代わりに、評価点と同じ水準の学習点との間に $\\tau^2$ が足されます。'),
      beat('学習点に無い水準の点は、どちらの方式でも、ずれを0、つまり全水準の平均として推定します。'),
    ],
    build(ui) {
      ui.tex(R`\hat\mu(x_*, s_*, m_*) = h_*^{\mathsf T}\hat\beta + k_*^{\mathsf T}\alpha,\qquad \alpha = K_y^{-1}(y - H\hat\beta)`, { x: LEFT_X, y: 112, size: 32 });
      seeThrough(ui.card({ x: LEFT_X, y: 210, w: 690, h: 330, title: '同時推定（＋交互作用）', at: 1, accent: C.blue }));
      ui.tex(R`h_* = \big(1,\ c_s(s_*),\ c_m(m_*),\ [\,c_s c_m\,]\big)`, { x: LEFT_X + 24, y: 280, size: 26, at: 1, delay: 0.2 });
      ui.tex(R`k_{*i} = \sigma_f^2\, g(r_{*i})`, { x: LEFT_X + 24, y: 360, size: 26, at: 1, delay: 0.4 });
      ui.text('ずれは $h_*^{\\mathsf T}\\hat\\beta$ の中に入る', { x: LEFT_X + 24, y: 440, size: 22, color: C.text2, at: 1, delay: 0.6 });
      seeThrough(ui.card({ x: 820, y: 210, w: 690, h: 330, title: '加法カーネル（＋交互作用）', at: 2, accent: C.orange }));
      ui.tex(R`h_* = (1)`, { x: 844, y: 280, size: 26, at: 2, delay: 0.2 });
      ui.tex(R`k_{*i} = \sigma_f^2 g(r_{*i}) + \tau_s^2[s_* = s_i] + \tau_m^2[m_* = m_i]\ (+\tau_{sm}^2[\cdot])`, { x: 844, y: 350, size: 21, at: 2, delay: 0.4 });
      ui.text('ずれは $k_*^{\\mathsf T}\\alpha$ の中に入る（＝ $\\hat u_{s_*} + \\hat v_{m_*}$）', { x: 844, y: 440, size: 22, color: C.text2, at: 2, delay: 0.6 });
      ui.text('学習点に無い水準 → 効果コードは 0 ／ 同じ水準の学習点が無いので $\\tau^2$ の項は 0 → ずれ 0（全水準の平均）', { x: LEFT_X, y: 590, w: 1420, size: 22, color: C.yellow, at: 3 });
    },
  });

  // ---------------------------------------------------------------- 第7章 図解: 比較
  const MODES = X.MODES;
  const SC_LABELS = ['ずれ無し（A）', '主効果だけ（B）', '主効果＋交互作用（C）'];
  const CHART = { x: 700, y: 190, w: 820, h: 400, top: 0.7 };
  SCENES.push({
    id: '7V',
    chapter: 7,
    kind: 'visual',
    title: '推定する数と、繰り返しで比べた誤差',
    beats: [
      beat('推定する数を比べます。同時推定は $\\beta$ が水準とともに増え、加法カーネルは $\\tau$ が質的変数ごとに1つずつ増えます。', 11),
      beat(`${MC.repeats} 回、点の位置・水準・ばらつきを作り直し、学習に使っていない位置と水準の組での誤差を比べました。`, 11),
      beat('ずれが無いときは、使わないが最も小さく、加法カーネルが続きます。同時推定は、推定する $\\beta$ のぶれの分だけ大きくなります。', 11),
      beat(`主効果だけのときは、ずれを入れた4つが、どれも ${fmt(mcOf(1, 'basis'), 1)} nm 前後まで下がりました。使わないは ${fmt(mcOf(1, 'none'), 2)} nm です。`, 11),
      beat(`交互作用があるときは、交互作用を入れた2つだけが ${fmt(mcOf(2, 'additive_int'), 2)} nm まで下がり、ほかは ${fmt(mcOf(2, 'basis'), 2)} nm 以上に残りました。`, 11),
    ],
    build(ui) {
      ui.table({
        x: 60, y: 150, widths: [270, 130, 200], size: 20, rowH: 46, aligns: ['left', 'center', 'center'],
        header: ['扱い方', '係数 $\\beta$', 'ハイパーパラメータ'],
        rows: MODES.map((m) => [X.MODE_LABEL[m], String(X.fitOf('B', m).nBeta), String(X.fitOf('B', m).nHyper)]),
        at: 0, rowDelay: 0.15,
        glowRows: [null, [{ from: 0, to: 1, color: C.blue }], [{ from: 0, to: 1, color: C.blue }], [{ from: 0, to: 1, color: C.orange }], [{ from: 0, to: 1, color: C.orange }]],
      });
      ui.text('例：Scan 方向 2 水準・Mark 番号 3 水準', { x: 70, y: 450, size: 18, color: C.muted, delay: 0.8 });
      ui.text('学習しなかった位置と水準の組の誤差（本当の値との RMSE、平均）[nm]', { x: CHART.x, y: 108, size: 19, color: C.text2, at: 1 });
    },
    draw(ctx, s) {
      const a = s.p(1, 0.8, 0.2);
      if (a <= 0) return;
      const plot = new Plot({ x: CHART.x, y: CHART.y, w: CHART.w, h: CHART.h, xr: [0, 3], yr: [0, CHART.top] });
      plot.axes(ctx, { yticks: [0, 0.2, 0.4, 0.6], alpha: a, fmtY: (v) => fmt(v, 1) });
      const slot = CHART.w / 3;
      const barW = (slot * 0.8) / MODES.length;
      SC_LABELS.forEach((label, sc) => {
        const focus = s.beat <= 1 || s.beat - 2 === sc ? 1 : 0.35;
        canvasText(ctx, label, CHART.x + slot * (sc + 0.5), CHART.y + CHART.h + 28, { size: 17, color: C.text2, align: 'center', alpha: a * focus });
        MODES.forEach((mode, j) => {
          const value = mcOf(sc, mode);
          const grow = s.p(1, 1, 0.4 + 0.15 * j);
          const shown = Math.min(value, CHART.top) * grow;
          const x0 = CHART.x + slot * sc + slot * 0.1 + barW * j;
          ctx.save();
          ctx.globalAlpha = a * focus;
          ctx.fillStyle = X.MODE_COLOR[mode];
          ctx.fillRect(x0 + 2, plot.sy(shown), barW - 5, plot.sy(0) - plot.sy(shown));
          ctx.restore();
          if (value > CHART.top) canvasText(ctx, `${fmt(value, 2)}↑`, x0 + barW / 2, plot.sy(CHART.top) - 8, { size: 14, color: C.text2, align: 'center', alpha: a * focus * grow });
          else canvasText(ctx, fmt(value, 2), x0 + barW / 2, plot.sy(shown) - 8, { size: 13, color: C.muted, align: 'center', alpha: a * focus * grow });
        });
      });
      MODES.forEach((mode, j) => {
        const row = Math.floor(j / 3);
        const col = j % 3;
        X.swatches(ctx, [{ color: X.MODE_COLOR[mode], label: X.MODE_LABEL[mode] }], 70 + col * 200, 540 + row * 40, { alpha: a, size: 15 });
      });
    },
  });

  // ---------------------------------------------------------------- まとめ
  SCENES.push({
    id: '8',
    chapter: 8,
    kind: 'summary',
    title: '全体のふりかえり',
    beats: [
      beat('まとめです。質的変数の扱い方は、水準ごとのずれを、平均に入れるか、カーネルに入れるかの違いでした。'),
      beat('同時推定は、効果コードを $H$ に加え、ずれ $\\beta$ を一般化最小二乗で求めます。ずれの値をそのまま読めます。'),
      beat('加法カーネルは、水準が同じなら $\\tau^2$ を足し、ずれの大きさだけを推定します。ずれは0の方へ縮み、無ければ消えます。', 11),
      beat('交互作用は、同時推定では効果コードの積の列、加法カーネルでは「どちらも同じなら1」の項で表します。'),
      beat('実際のデータでは、扱い方を変えて、学習に使っていない点の誤差で比べてください。', 8),
    ],
    build(ui) {
      const points = [
        [0, '質的変数のずれを入れる場所：平均 $h^{\\mathsf T}\\beta$（同時推定）か、カーネル $k$（加法カーネル）か'],
        [1, '同時推定：$H$ に効果コードの列 → $\\hat\\beta = (H^{\\mathsf T}K_y^{-1}H)^{-1}H^{\\mathsf T}K_y^{-1}y$。ずれ ＝ 固定効果'],
        [2, '加法カーネル：$k = \\sigma_f^2 g + \\sum \\tau^2\\delta$。推定するのは $\\tau$、ずれ $= \\tau^2\\sum\\alpha$ は 0 の方へ縮む'],
        [3, '交互作用：同時推定は積の列 $c_s c_m$（列が急に増える）、加法カーネルは $\\tau_{sm}^2\\delta_s\\delta_m$（$\\tau$ が1つ増える）'],
        [4, '選び方：ずれの値を読みたいなら同時推定、ずれの有無が分からない・水準が多いなら加法カーネル。最後は評価で比べる'],
      ];
      points.forEach(([at, text], i) => ui.text(`<span class="toc-num">${i + 1}</span>${text}`, { x: LEFT_X, y: 116 + i * 64, w: 1420, size: 24, at }));
      ui.text('文献：C. E. Rasmussen, C. K. I. Williams, Gaussian Processes for Machine Learning, MIT Press, 2006（2.7 節 平均の基底関数を含むモデル）', { x: LEFT_X, y: 470, w: 1420, size: 17, color: C.muted, lh: 1.5, at: 4, delay: 0.4 });
      ui.text(`計算：LUCAS（MATLAB アプリ）の alignest.models.gprFitPredict と同じ式を Python で書き直したもの。例のデータ（場面 A〜C）で、LUCAS の推定値との差は 0.00001 nm 未満。カーネルは matern52、例のデータは説明用の合成データ`, { x: LEFT_X, y: 530, w: 1420, size: 17, color: C.muted, lh: 1.5, at: 4, delay: 0.7 });
    },
  });

  // ---------------------------------------------------------------- おわり
  SCENES.push({
    id: 'end',
    chapter: 9,
    kind: 'title',
    title: 'おわり',
    beats: [beat('これで、ガウス過程回帰の質的変数と交互作用の解説は終わりです。ご視聴ありがとうございました。', 7)],
    build(ui) {
      ui.text('おわり', { x: 0, y: 230, w: W, align: 'center', size: 96, weight: 800 });
      ui.text('ご視聴ありがとうございました', { x: 0, y: 390, w: W, align: 'center', size: 36, color: C.text2, delay: 0.4 });
      ui.text('ガウス過程回帰の質的変数と交互作用 ― 同時推定と加法カーネル', { x: 0, y: 490, w: W, align: 'center', size: 24, color: C.muted, delay: 0.8 });
    },
  });
})();
