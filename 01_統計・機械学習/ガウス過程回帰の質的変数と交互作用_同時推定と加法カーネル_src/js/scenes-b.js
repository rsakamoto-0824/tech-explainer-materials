// scenes-b.js — 第3章（加法カーネル）、第4章（縮み ― 同時推定と加法カーネルの関係）。
(() => {
  const { W, C, Plot, fmt, canvasText, rgba, legend } = KIT;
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
  const ADD_B = X.fitOf('B', 'additive');
  const BASIS_B = X.fitOf('B', 'basis');
  const effectsOf = (fit) => [...fit.scanEffects, ...fit.markEffects];
  const trueEffects = [...D.scanEffect, ...D.markEffect];
  const EFFECT_CATS = ['方向1', '方向2', 'Mark 1', 'Mark 2', 'Mark 3'];

  // ---------------------------------------------------------------- 第3章 理論: 加法カーネル
  SCENES.push({
    id: '3T',
    chapter: 3,
    kind: 'theory',
    title: '加法カーネル ― ずれを確率変数とみる',
    beats: [
      beat('加法カーネルでは、水準ごとのずれを、平均0、分散 $\\tau^2$ の確率変数とみなします。変量効果と呼ぶ見方です。'),
      beat('同じ水準の2点は、同じずれを共有します。そのため、2点の共分散に $\\tau^2$ が足されます。'),
      beat('カーネルは、空間の項に、Scan 方向が同じなら $\\tau_s^2$、Mark 番号が同じなら $\\tau_m^2$ を足したものです。', 10),
      beat('平均は定数だけです。推定するのはずれの値ではなく、ずれの大きさ $\\tau$ で、質的変数ごとに1つです。'),
      beat('$\\tau$ もほかのハイパーパラメータと一緒に、周辺尤度の最大化で求めます。$\\tau$ での微分は、$2\\tau^2$ に「同じなら1」の行列を掛けたものです。', 13),
    ],
    build(ui) {
      ui.tex(R`y_i = \beta_0 + f(x_i) + u_{s_i} + v_{m_i} + \varepsilon_i,\qquad u_s \sim \mathcal N(0, \tau_s^2),\ \ v_m \sim \mathcal N(0, \tau_m^2)`, { x: LEFT_X, y: 112, size: 28, glow: [{ from: 0, to: 1 }] });
      ui.tex(R`\mathrm{Cov}(y_i, y_j) = \sigma_f^2 g(r_{ij}) + \tau_s^2\,[s_i = s_j] + \tau_m^2\,[m_i = m_j] + \sigma_n^2\,[i = j]`, { x: LEFT_X, y: 206, size: 28, at: 1, glow: [{ from: 1, to: 3 }] });
      ui.text('例：方向1・Mark 2 の点と、方向1・Mark 3 の点 → Scan 方向だけ同じなので $+\\tau_s^2$', { x: LEFT_X, y: 276, size: 21, color: C.muted, at: 1, delay: 0.5 });
      ui.tex(R`k(i, j) = \sigma_f^2\, g(r_{ij}) + \tau_s^2\,\delta_s(i, j) + \tau_m^2\,\delta_m(i, j)`, { x: LEFT_X, y: 344, size: 32, at: 2 });
      ui.tex(R`H = [\,1\,]\qquad \theta = (\ell,\ \sigma_f,\ \tau_s,\ \tau_m,\ \sigma_n)`, { x: LEFT_X, y: 440, size: 28, at: 3 });
      ui.tex(R`\frac{\partial K_y}{\partial \log \tau_s} = 2\tau_s^2\,\Delta_s,\qquad \Delta_s = \big[\delta_s(i, j)\big]_{n\times n}`, { x: LEFT_X, y: 540, size: 28, at: 4 });
      ui.text('ずれ $u_s, v_m$ は「確率変数」＝ 変量効果。推定するのは大きさ $\\tau$', { x: LEFT_X, y: 640, size: 24, color: C.orange, weight: 700, at: 3, delay: 0.4 });
    },
  });

  // ---------------------------------------------------------------- 第3章 図解: カーネル行列
  const HEAT = { y: 168, size: 250, xs: [90, 470, 850, 1230] };
  const KMAX = 0.8 * Math.max(...D.kernel.total.flat()); // 少し明るめに塗る（これを超える値は最も明るい色）
  const PARTS = [
    { key: 'kSpatial', m: D.kernel.spatial, v: ADD_B.signal ** 2, label: '$\\sigma_f^2\\,g(r)$', note: `空間（$\\sigma_f$ = ${fmt(ADD_B.signal, 2)}）` },
    { key: 'kScan', m: D.kernel.scanSame, v: ADD_B.tau[0] ** 2, label: '$\\tau_s^2\\,\\delta_s$', note: `Scan 方向（$\\tau_s$ = ${fmt(ADD_B.tau[0], 2)}）` },
    { key: 'kMark', m: D.kernel.markSame, v: ADD_B.tau[1] ** 2, label: '$\\tau_m^2\\,\\delta_m$', note: `Mark 番号（$\\tau_m$ = ${fmt(ADD_B.tau[1], 2)}）` },
    { key: 'kTotal', m: D.kernel.total, v: 1, label: '$k$（加法カーネル）', note: '足し合わせた行列' },
  ];
  SCENES.push({
    id: '3V',
    chapter: 3,
    kind: 'visual',
    title: '加法カーネルの行列と、推定したずれ',
    beats: [
      beat('点を Scan 方向、Mark 番号、位置の順に並べて、カーネル行列を色で表しました。明るいほど大きな値です。'),
      beat('空間の項は、位置が近い点ほど大きく、対角の近くが明るくなります。'),
      beat('Scan 方向の項と Mark 番号の項は、水準が同じ点の組だけが $\\tau^2$ になる、ブロックの形です。'),
      beat(`足し合わせたものが加法カーネルの行列です。推定された $\\tau$ は、Scan 方向が ${fmt(ADD_B.tau[0], 2)}、Mark 番号が ${fmt(ADD_B.tau[1], 2)} でした。`, 11),
      beat(`水準ごとのずれは、$\\tau^2$ に、その水準の点の $\\alpha$ の和を掛けて求めます。値は同時推定とほぼ同じで、誤差も ${fmt(ADD_B.rmse, 2)} nm でした。`, 13),
    ],
    build(ui) {
      PARTS.forEach((p, i) => {
        const at = i === 0 ? 1 : i === 3 ? 3 : 2;
        ui.text(p.label, { x: HEAT.xs[i], y: HEAT.y - 46, w: HEAT.size, align: 'center', size: 24, at: i === 0 ? 0 : at, glow: [{ from: at, to: at + 1 }] });
        ui.text(p.note, { x: HEAT.xs[i] - 20, y: HEAT.y + HEAT.size + 10, w: HEAT.size + 40, align: 'center', size: 18, color: C.muted, at: i === 0 ? 0 : at, delay: 0.3 });
      });
      ['＋', '＋', '＝'].forEach((t, i) => ui.text(t, { x: HEAT.xs[i] + HEAT.size + 30, y: HEAT.y + HEAT.size / 2 - 26, size: 40, color: C.text2, at: i < 2 ? 2 : 3 }));
      ui.tex(R`\hat u_s = \tau_s^2 \sum_{i:\ s_i = s} \alpha_i,\qquad \hat v_m = \tau_m^2 \sum_{i:\ m_i = m} \alpha_i`, { x: LEFT_X, y: 520, size: 28, at: 4 });
      ui.text('（$\\alpha = K_y^{-1}(y - H\\hat\\beta)$。ずれの事後分布の平均）', { x: LEFT_X, y: 600, size: 19, color: C.muted, at: 4, delay: 0.3 });
    },
    draw(ctx, s) {
      PARTS.forEach((p, i) => {
        const at = i === 0 ? 0 : i === 3 ? 3 : 2;
        const a = s.p(at, 0.8, i === 0 ? 0.3 : 0.2);
        X.heat(ctx, p.key, p.m, HEAT.xs[i], HEAT.y, HEAT.size, { max: KMAX / p.v, alpha: a });
        if (i === 0) X.levelStrip(ctx, HEAT.xs[0] - 14, HEAT.y, HEAT.size, { alpha: a, thick: 7 });
      });
      const bars = s.p(4, 0.8, 0.4);
      X.barChart(ctx, { x: 860, y: 530, w: 460, h: 140 }, EFFECT_CATS, [
        { values: effectsOf(ADD_B), color: C.orange },
        { values: effectsOf(BASIS_B), color: C.blue },
        { values: trueEffects, color: C.text2, outline: true },
      ], { yr: [-1.2, 1.2], ticks: [-1, 0, 1], alpha: bars, grow: s.p(4, 1, 0.6), catSize: 14 });
      X.swatches(ctx, [{ color: C.orange, label: '加法カーネル' }, { color: C.blue, label: '同時推定' }, { color: C.text2, outline: true, label: '本当' }], 1350, 556, { alpha: bars, vertical: true });
    },
  });

  // ---------------------------------------------------------------- 第4章 理論: 縮み
  const PATH = D.tauPath;
  const SHRINK_PLOT = new Plot({ x: 1000, y: 150, w: 480, h: 300, xr: [0.01, 10], yr: [0, 1], logx: true });
  const shrink = (n, tau, noise) => (n * tau * tau) / (n * tau * tau + noise * noise);
  const TAU_GRID = Array.from({ length: 121 }, (_, i) => 10 ** (-2 + (3 * i) / 120));
  SCENES.push({
    id: '4T',
    chapter: 4,
    kind: 'theory',
    title: '加法カーネルのずれは 0 の方へ縮む',
    beats: [
      beat('加法カーネルのずれは、同時推定のずれより、少し0の方へ縮みます。空間の項がない簡単な場合で、式を見ます。'),
      beat('水準 $j$ の点が $n_j$ 点のとき、推定されるずれは、水準の平均との差に、この割合を掛けたものです。'),
      beat('$\\tau$ が大きいほど、また点が多いほど、割合は1に近づき、同時推定と同じになります。'),
      beat('$\\tau$ が0に近いと割合も0に近づき、質的変数を使わないのと同じになります。加法カーネルは、その間をデータで決めます。', 11),
    ],
    build(ui) {
      ui.tex(R`y_i = \beta_0 + v_{m_i} + \varepsilon_i,\qquad v_m \sim \mathcal N(0, \tau^2),\ \ \varepsilon_i \sim \mathcal N(0, \sigma_n^2)`, { x: LEFT_X, y: 112, size: 26 });
      ui.tex(R`\hat v_j = \underbrace{\frac{n_j\,\tau^2}{n_j\,\tau^2 + \sigma_n^2}}_{\text{縮みの割合}}\ \big(\bar y_j - \hat\beta_0\big)`, { x: LEFT_X, y: 210, size: 34, at: 1 });
      ui.tex(R`\tau \to \infty\ \text{または}\ n_j \to \infty:\quad \hat v_j \to \bar y_j - \hat\beta_0\quad (\text{同時推定と同じ})`, { x: LEFT_X, y: 400, size: 25, at: 2, color: C.blue });
      ui.tex(R`\tau \to 0:\quad \hat v_j \to 0\quad (\text{使わないと同じ})`, { x: LEFT_X, y: 480, size: 25, at: 3, color: C.muted });
      ui.text('$\\tau$ は周辺尤度で決まる → ずれが小さい・点が少ない水準ほど強く縮む', { x: LEFT_X, y: 570, size: 24, color: C.orange, weight: 700, at: 3, delay: 0.5 });
      ui.text(`縮みの割合（$\\sigma_n$ = ${fmt(ADD_B.noise, 2)} のとき）`, { x: 1000, y: 102, size: 20, color: C.text2, at: 1 });
    },
    draw(ctx, s) {
      const a = s.p(1, 0.8, 0.3);
      if (a <= 0) return;
      SHRINK_PLOT.axes(ctx, { xticks: [0.01, 0.1, 1, 10], yticks: [0, 0.5, 1], alpha: a, fmtX: (v) => (v >= 1 ? fmt(v, 0) : fmt(v, v < 0.1 ? 2 : 1)), fmtY: (v) => fmt(v, 1), xlabel: 'τ' });
      const ns = [[20, C.blue, 'n = 20'], [8, C.aqua, 'n = 8'], [2, C.violet, 'n = 2']];
      ns.forEach(([n, color, label], i) => {
        const ys = TAU_GRID.map((t) => shrink(n, t, ADD_B.noise));
        SHRINK_PLOT.line(ctx, TAU_GRID, ys, { color, alpha: a, upto: s.p(1, 1.2, 0.5 + 0.3 * i) });
      });
      legend(ctx, ns.map(([, color, label]) => ({ color, label })), 1010, 510, { alpha: a, gap: 22, size: 16 });
      const mark = s.p(2, 0.6, 0.3);
      SHRINK_PLOT.vline(ctx, ADD_B.tau[1], { color: C.yellow, alpha: mark });
      SHRINK_PLOT.label(ctx, `例の τm = ${fmt(ADD_B.tau[1], 2)}`, ADD_B.tau[1], 0.1, { dx: -150, size: 16, color: C.yellow, alpha: mark });
    },
  });

  // ---------------------------------------------------------------- 第4章 図解: τ を動かす、ずれの無いデータ
  const PATH_PLOT = new Plot({ x: 140, y: 150, w: 620, h: 430, xr: [PATH.factor[0], PATH.factor[PATH.factor.length - 1]], yr: [-0.8, 1.2], logx: true });
  const A_BASIS = X.fitOf('A', 'basis');
  const A_ADD = X.fitOf('A', 'additive');
  const MC = D.monteCarlo;
  const mcOf = (scenario, mode) => MC.mean[scenario][MC.modes.indexOf(mode)];
  SCENES.push({
    id: '4V',
    chapter: 4,
    kind: 'visual',
    title: 'τ を動かしたときのずれと、ずれの無いデータ',
    beats: [
      beat('例のデータで、推定した $\\tau$ を何倍かにして、Mark 番号のずれがどう変わるかを描きました。ほかのハイパーパラメータは固定です。', 11),
      beat('$\\tau$ を小さくすると、ずれは0に縮み、大きくすると、破線の同時推定の値に近づきます。'),
      beat('推定した $\\tau$ の位置では、ずれは同時推定とほぼ同じです。この例は点が十分あり、ずれも大きいので、縮みはわずかです。', 11),
      beat(`次に、ずれが本当は無いデータです。同時推定はばらつきから小さなずれを推定しますが、加法カーネルは $\\tau$ をほぼ0にして、ずれを消しました。`, 12),
      beat(`${MC.repeats} 回の繰り返しの平均の誤差は、同時推定が ${fmt(mcOf(0, 'basis'), 3)}、加法カーネルが ${fmt(mcOf(0, 'additive'), 3)} nm で、加法カーネルの方が小さくなりました。`, 11),
    ],
    build(ui) {
      ui.text('Mark 番号のずれ [nm]', { x: 140, y: 108, size: 19, color: C.text2 });
      ui.text('$\\tau$ を何倍にしたか（$\\tau_s, \\tau_m$ とも）', { x: 400, y: 640, size: 18, color: C.muted });
      ui.text('ずれの無いデータ（場面 A）', { x: 880, y: 110, size: 24, weight: 700, at: 3 });
      ui.table({
        x: 880, y: 470, widths: [260, 170, 200], size: 20, rowH: 40,
        header: ['扱い方', '例の $\\tau$', `${MC.repeats} 回の平均誤差`],
        rows: [
          ['使わない', '—', `${fmt(mcOf(0, 'none'), 3)} nm`],
          ['同時推定', '—', `${fmt(mcOf(0, 'basis'), 3)} nm`],
          ['加法カーネル', `${fmt(A_ADD.tau[0], 4)}, ${fmt(A_ADD.tau[1], 4)}`, `${fmt(mcOf(0, 'additive'), 3)} nm`],
        ],
        at: 4, rowDelay: 0.2, glowRows: [null, null, [{ from: 4, to: 5, color: C.orange }]],
      });
    },
    draw(ctx, s) {
      const a = s.p(0, 0.8);
      PATH_PLOT.axes(ctx, { xticks: [0.01, 0.1, 1, 10, 100], yticks: [-0.5, 0, 0.5, 1], alpha: a, fmtX: (v) => (v >= 1 ? `×${fmt(v, 0)}` : `×${fmt(v, v < 0.1 ? 2 : 1)}`), fmtY: (v) => fmt(v, 1) });
      const fixed = s.p(1, 0.8, 0.2);
      PATH.fixedMark.forEach((v, j) => PATH_PLOT.hline(ctx, v, { color: X.MARK_COLORS[j], alpha: fixed * 0.9, dash: [7, 6] }));
      [0, 1, 2].forEach((j) => PATH_PLOT.line(ctx, PATH.factor, PATH.mark.map((r) => r[j]), { color: X.MARK_COLORS[j], width: 3.5, alpha: a, upto: s.p(0, 2, 0.6) }));
      [0, 1, 2].forEach((j) => PATH_PLOT.label(ctx, `Mark ${j + 1}`, PATH.factor[PATH.factor.length - 1], PATH.fixedMark[j], { dx: 8, dy: 6, size: 16, color: C.text2, alpha: a * s.p(0, 0.6, 2.4) }));
      const here = s.p(2, 0.6, 0.2);
      PATH_PLOT.vline(ctx, 1, { color: C.yellow, alpha: here });
      PATH_PLOT.label(ctx, '推定した τ', 1, 1.12, { dx: 8, size: 17, color: C.yellow, alpha: here });
      // 右: ずれの無いデータでの推定（Scan 方向・Mark 番号のずれ）
      const bars = s.p(3, 0.8, 0.3);
      X.barChart(ctx, { x: 900, y: 170, w: 560, h: 220 }, EFFECT_CATS, [
        { values: effectsOf(A_BASIS), color: C.blue },
        { values: effectsOf(A_ADD), color: C.orange },
      ], { yr: [-0.1, 0.1], ticks: [-0.1, -0.05, 0, 0.05, 0.1], digits: 2, alpha: bars, grow: s.p(3, 1, 0.5), catSize: 15 });
      X.swatches(ctx, [{ color: C.blue, label: '同時推定' }, { color: C.orange, label: '加法カーネル（ほぼ 0 で見えない）' }], 900, 445, { alpha: bars });
      canvasText(ctx, '本当のずれは すべて 0', 1340, 160, { size: 17, color: C.muted, alpha: bars });
    },
  });
})();
