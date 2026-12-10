// fgp-setup.js — 場面のファイル（scenes-*.js）で共通に使うデータの取り出しと絵の小道具。
// 数値はすべて fgp-data.js（tools/make_data.py が LUCAS と同じ式で計算した結果）から取る。
window.FGPX = (() => {
  const { C, FONT, rgba, canvasText, roundRect, clamp, Plot, fmt, heatmapCanvas, drawImage, seqColor } = KIT;
  const D = FGPDATA;

  // ---- データ ----
  const MODES = ['none', 'basis', 'basis_int', 'additive', 'additive_int'];
  const MODE_LABEL = {
    none: '使わない',
    basis: '同時推定',
    basis_int: '同時推定＋交互作用',
    additive: '加法カーネル',
    additive_int: '加法カーネル＋交互作用',
  };
  const MODE_COLOR = { none: C.muted, basis: C.blue, basis_int: '#7fb4f0', additive: C.orange, additive_int: '#f0a36a' };
  const MARK_COLORS = [C.blue, C.orange, C.aqua];
  const N = D.x.length;
  const scenario = (name) => D.scenarios[name];
  const fitOf = (name, mode) => D.scenarios[name].fits[mode];
  // 水準の組（Scan 方向, Mark 番号）。並びは make_data.py の CELLS と同じ
  const CELLS = D.cells;
  const cellIndex = (s, m) => CELLS.findIndex((c) => c[0] === s && c[1] === m);
  // 点ごとの「推定したずれ」（水準の組のずれ）
  const pointOffsets = (fit) => D.x.map((_, i) => fit.cells[cellIndex(D.scan[i], D.mark[i])]);
  const countOf = (mark) => D.mark.filter((m) => m === mark).length;

  // ---- 1次元の例のグラフ ----
  const Y_RANGE = [-4.2, 4.2];
  const dataPlot = (box) => new Plot({ ...box, xr: [-1.06, 1.06], yr: Y_RANGE });
  function drawAxes(ctx, plot, alpha, { ylabel = '計測値 [nm]' } = {}) {
    plot.axes(ctx, {
      xticks: [-1, -0.5, 0, 0.5, 1],
      yticks: [-4, -2, 0, 2, 4],
      xlabel: '位置 x',
      ylabel,
      alpha,
      fmtX: (v) => fmt(v, v === 0 || Math.abs(v) === 1 ? 0 : 1),
    });
  }

  // 点: 色が Mark 番号、塗りつぶし＝Scan 方向1、白抜き＝方向2
  function point(ctx, px, py, scan, color, { r = 7, alpha = 1 } = {}) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    if (scan === 1) {
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = C.bg;
      ctx.stroke();
    } else {
      ctx.fillStyle = C.bg;
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    ctx.restore();
  }
  // ys: 点の値、shift: 点ごとに引く値（ずれを除く演出）× k、focus: 強調する点（それ以外は薄く）
  function drawPoints(ctx, plot, ys, { alpha = 1, shift = null, k = 0, r = 7, focus = null } = {}) {
    if (alpha <= 0) return;
    ctx.save();
    plot.clip(ctx);
    for (let i = 0; i < N; i++) {
      const y = ys[i] - (shift ? shift[i] * k : 0);
      const a = focus && !focus(i) ? 0.18 : 1;
      point(ctx, plot.sx(D.x[i]), plot.sy(y), D.scan[i], MARK_COLORS[D.mark[i] - 1], { r, alpha: alpha * a });
    }
    ctx.restore();
  }
  // 水準の凡例（Mark 番号の色と、Scan 方向の塗り）
  function levelLegend(ctx, x, y, { alpha = 1, size = 18 } = {}) {
    if (alpha <= 0) return;
    let cx = x;
    for (let m = 1; m <= 3; m++) {
      point(ctx, cx + 8, y - 6, 1, MARK_COLORS[m - 1], { r: 7, alpha });
      canvasText(ctx, `Mark ${m}`, cx + 22, y, { size, color: C.text2, alpha });
      cx += 112;
    }
    cx += 18;
    point(ctx, cx + 8, y - 6, 1, C.text2, { r: 7, alpha });
    canvasText(ctx, 'Scan 方向1', cx + 22, y, { size, color: C.text2, alpha });
    cx += 140;
    point(ctx, cx + 8, y - 6, 2, C.text2, { r: 7, alpha });
    canvasText(ctx, 'Scan 方向2', cx + 22, y, { size, color: C.text2, alpha });
  }

  // ---- 行列の絵 ----
  // 効果コードの行列（値 −1・0・1）を、赤・灰・青のマスで描く。upto: 何行目まで描くか（0〜1）
  const CODE_COLOR = { 1: C.red, 0: '#3a3a37', '-1': C.blue };
  function codeGrid(ctx, x, y, rows, { cellW = 34, cellH = 9, alpha = 1, upto = 1, colAlpha = null, gap = 3 } = {}) {
    if (alpha <= 0) return;
    const count = Math.round(rows.length * clamp(upto));
    ctx.save();
    for (let i = 0; i < count; i++) {
      rows[i].forEach((v, j) => {
        const a = alpha * (colAlpha ? colAlpha[j] : 1);
        if (a <= 0) return;
        ctx.globalAlpha = a;
        ctx.fillStyle = CODE_COLOR[String(Math.round(v))] || '#3a3a37';
        ctx.fillRect(x + j * (cellW + gap), y + i * cellH, cellW, cellH - 1);
      });
    }
    ctx.restore();
  }
  // 学習点の行（並べ替えた順）ごとの効果コード: [1, c_s, c_m1, c_m2, c_s·c_m1, c_s·c_m2]
  const scanCode = (s) => (s === 1 ? 1 : -1);
  const markCode = (m) => (m === 1 ? [1, 0] : m === 2 ? [0, 1] : [-1, -1]);
  const codeRow = (s, m) => {
    const cs = scanCode(s);
    const [a, b] = markCode(m);
    return [1, cs, a, b, cs * a, cs * b];
  };
  const SORTED = D.order;
  const sortedCodeRows = SORTED.map((i) => codeRow(D.scan[i], D.mark[i]));

  // 正方行列を色で描く（0〜max を青の濃さで）
  const heatCache = new Map();
  function heat(ctx, key, matrix, x, y, size, { max = 1, alpha = 1 } = {}) {
    if (alpha <= 0) return;
    if (!heatCache.has(key)) heatCache.set(key, heatmapCanvas(matrix.length, matrix.length, (i, j) => seqColor(clamp(matrix[i][j] / max))));
    drawImage(ctx, heatCache.get(key), x, y, size, size, { alpha });
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.strokeStyle = C.axis;
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 0.5, y - 0.5, size + 1, size + 1);
    ctx.restore();
  }
  // 並べ替えた点の、Scan 方向・Mark 番号の境目（行列の横に帯で示す）
  function levelStrip(ctx, x, y, size, { alpha = 1, vertical = true, thick = 10 } = {}) {
    if (alpha <= 0) return;
    const step = size / N;
    ctx.save();
    ctx.globalAlpha *= alpha;
    SORTED.forEach((i, k) => {
      ctx.fillStyle = MARK_COLORS[D.mark[i] - 1];
      if (vertical) ctx.fillRect(x, y + k * step, thick, step + 0.3);
      else ctx.fillRect(x + k * step, y, step + 0.3, thick);
      ctx.fillStyle = D.scan[i] === 1 ? C.text2 : C.bg;
      if (vertical) ctx.fillRect(x - thick - 3, y + k * step, thick, step + 0.3);
      else ctx.fillRect(x + k * step, y - thick - 3, step + 0.3, thick);
    });
    ctx.restore();
  }

  // ---- 棒グラフ（水準の組ごとの値を並べる） ----
  // series: [{ values, color, label, alpha, outline }]。outline は枠だけの棒（本当の値など）
  function barChart(ctx, box, categories, series, { yr = [-2, 2], ticks = [-2, -1, 0, 1, 2], alpha = 1, digits = 0, catSize = 15, grow = 1, ylabel } = {}) {
    if (alpha <= 0) return;
    const plot = new Plot({ ...box, xr: [0, categories.length], yr });
    plot.axes(ctx, { yticks: ticks, alpha, fmtY: (v) => fmt(v, digits), ylabel });
    const slot = box.w / categories.length;
    const barW = (slot * 0.74) / series.length;
    ctx.save();
    ctx.globalAlpha *= alpha;
    categories.forEach((label, c) => {
      const lines = String(label).split('\n');
      lines.forEach((line, li) => canvasText(ctx, line, box.x + slot * (c + 0.5), box.y + box.h + 24 + li * 20, { size: catSize, color: C.muted, align: 'center' }));
      series.forEach((s, j) => {
        const v = s.values[c] * grow;
        const x0 = box.x + slot * c + slot * 0.13 + barW * j;
        const y0 = plot.sy(0);
        const y1 = plot.sy(v);
        const a = s.alpha ?? 1;
        if (a <= 0) return;
        ctx.globalAlpha = alpha * a;
        if (s.outline) {
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 4]);
          ctx.strokeRect(x0 + 2, Math.min(y0, y1), barW - 6, Math.abs(y1 - y0));
          ctx.setLineDash([]);
        } else {
          ctx.fillStyle = s.color;
          ctx.fillRect(x0 + 2, Math.min(y0, y1), barW - 6, Math.abs(y1 - y0));
        }
      });
    });
    ctx.restore();
    return plot;
  }
  const CELL_LABELS = CELLS.map(([s, m]) => `方向${s}\nMark ${m}`);

  // 棒グラフの凡例（色の見本は棒と同じ濃さで塗る。outline: true は破線の枠）
  function swatches(ctx, items, x, y, { alpha = 1, size = 16, gap = 20, vertical = false } = {}) {
    if (alpha <= 0) return;
    let cx = x;
    let cy = y;
    ctx.save();
    ctx.font = `500 ${size}px ${FONT}`;
    for (const item of items) {
      ctx.globalAlpha = alpha;
      if (item.outline) {
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(cx + 1, cy - 13, 22, 16);
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = item.color;
        ctx.fillRect(cx, cy - 14, 24, 18);
      }
      canvasText(ctx, item.label, cx + 32, cy + 1, { size, color: C.text2, alpha });
      if (vertical) cy += size + 16;
      else cx += 32 + ctx.measureText(item.label).width + gap;
    }
    ctx.restore();
  }

  // ---- 箱と矢印 ----
  function arrow(ctx, x1, y1, x2, y2, { color = C.muted, width = 2.5, alpha = 1, head = 11, dash = null } = {}) {
    if (alpha <= 0) return;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - Math.cos(angle) * head * 0.8, y2 - Math.sin(angle) * head * 0.8);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(angle - 0.42), y2 - head * Math.sin(angle - 0.42));
    ctx.lineTo(x2 - head * Math.cos(angle + 0.42), y2 - head * Math.sin(angle + 0.42));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  function box(ctx, x, y, w, h, label, { color = C.axis, alpha = 1, size = 20, fill = 0.08, active = 0 } = {}) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    roundRect(ctx, x, y, w, h, 12);
    ctx.fillStyle = rgba(active > 0 ? C.yellow : color, fill + 0.22 * active);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = active > 0.5 ? C.yellow : color;
    ctx.stroke();
    ctx.restore();
    const lines = label.split('\n');
    lines.forEach((line, i) => canvasText(ctx, line, x + w / 2, y + h / 2 + 7 + (i - (lines.length - 1) / 2) * (size + 6), { size, color: C.text, align: 'center', weight: 600, alpha }));
  }

  return {
    D, N, MODES, MODE_LABEL, MODE_COLOR, MARK_COLORS, CELLS, CELL_LABELS, SORTED,
    scenario, fitOf, cellIndex, pointOffsets, countOf,
    dataPlot, drawAxes, point, drawPoints, levelLegend,
    codeGrid, codeRow, sortedCodeRows, heat, levelStrip, barChart, swatches, arrow, box,
  };
})();
