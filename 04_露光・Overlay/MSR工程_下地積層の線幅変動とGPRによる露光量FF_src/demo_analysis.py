"""報告資料のデモ計算（合成データ）。

thinfilm.py のリソグラフィーモデルで「下地のできばえ → ホール径」の合成データを作り、
重回帰とガウス過程回帰（指数2乗カーネル・ARD）を比べ、露光量フィードフォワード（FF）の効果、
Sobol感度解析、SHAP（交互作用つき）、SHAP依存とリソシミュの傾向の比較を計算する。

出力: figures/*.png と demo_results.json（スライドの数値はすべてここから取る）
注意: 数値はすべて合成データによるデモ値。実工程の結果に差し替えて使う。
"""

import itertools
import json
import warnings
import math
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
from sklearn.gaussian_process import GaussianProcessRegressor  # noqa: E402
from sklearn.gaussian_process.kernels import RBF, ConstantKernel, WhiteKernel  # noqa: E402
from sklearn.linear_model import LinearRegression  # noqa: E402
from sklearn.preprocessing import PolynomialFeatures, StandardScaler  # noqa: E402

import thinfilm as tf  # noqa: E402
from sklearn.exceptions import ConvergenceWarning  # noqa: E402

# 効かない入力は長さスケールが上限に張り付く（＝自動で無視された）だけなので警告を出さない
warnings.filterwarnings("ignore", category=ConvergenceWarning)

BASE_DIR = Path(__file__).resolve().parent
FIG_DIR = BASE_DIR / "figures"
RESULT_PATH = BASE_DIR / "demo_results.json"

RANDOM_SEED = 20261211
N_TRAIN = 200
N_TEST = 150
N_BACKGROUND = 100
SOBOL_BASE_SAMPLES = 8192
# 計測ノイズ（1σ）と、下地では説明できないホール径のばらつき（1σ）
MEASUREMENT_SIGMA = {"t_NSG": 0.3, "n_NSG": 0.0005, "t_SiN": 0.3, "n_SiN": 0.001, "t_OX": 0.1, "n_OX": 0.0005}
CD_PROCESS_SIGMA_NM = 0.4
SIN_INDEX_OFFSET = 0.08  # 図で SiN 屈折率を動かす幅（約2σ）

# 図の体裁（スライドの配色に合わせる）
INK = "#22223B"
SUB = "#4A4E69"
MUTED = "#6C6F7F"
GRID = "#DADDE6"
TEAL = "#2A9D8F"
CORAL = "#E76F51"
PURPLE = "#8D6A9F"
GOLD = "#E9C46A"
FIG_DPI = 200
plt.rcParams.update({
    "font.family": "Hiragino Sans",
    "font.size": 11,
    "axes.edgecolor": MUTED,
    "axes.labelcolor": INK,
    "xtick.color": SUB,
    "ytick.color": SUB,
    "axes.spines.top": False,
    "axes.spines.right": False,
    "axes.grid": True,
    "grid.color": GRID,
    "grid.linewidth": 0.6,
})

LABELS = [tf.FEATURE_LABELS[k] for k in tf.FEATURES]
I_NSG = tf.FEATURES.index("t_NSG")
I_SIN = tf.FEATURES.index("t_SiN")
I_SIN_N = tf.FEATURES.index("n_SiN")


def sample_process(rng, n):
    return np.column_stack([rng.normal(tf.NOMINAL[k], tf.SIGMA[k], n) for k in tf.FEATURES])


def add_measurement_noise(rng, x):
    noise = np.column_stack([rng.normal(0, MEASUREMENT_SIGMA[k], len(x)) for k in tf.FEATURES])
    return x + noise


def three_sigma(values):
    return float(3 * np.std(values, ddof=1))


class ScaledModel:
    """入力を標準化してから学習・予測するモデルの入れ物。"""

    def __init__(self, model):
        self.model = model
        self.scaler = StandardScaler()

    def fit(self, x, y):
        self.model.fit(self.scaler.fit_transform(x), y)
        return self

    def predict(self, x, return_std=False):
        z = self.scaler.transform(x)
        if return_std:
            return self.model.predict(z, return_std=True)
        return self.model.predict(z)


def make_gpr(n_features):
    kernel = (ConstantKernel(1.0, (1e-2, 1e3)) * RBF(np.ones(n_features), (1e-2, 1e5))
              + WhiteKernel(0.05, (1e-5, 1.0)))
    return GaussianProcessRegressor(kernel, normalize_y=True, n_restarts_optimizer=4, random_state=0)


def save(fig, name):
    FIG_DIR.mkdir(exist_ok=True)
    fig.savefig(FIG_DIR / name, dpi=FIG_DPI, bbox_inches="tight", facecolor="white")
    plt.close(fig)


# ---------------------------------------------------------------- 物理の図
def unit_of(feature):
    return " [nm]" if feature.startswith("t_") else ""


def figure_swing():
    """SiN膜厚に対するホール径（SiN屈折率を変えた3本）。非線形と交互作用（膜厚×屈折率）を示す。"""
    t_grid = np.linspace(tf.NOMINAL["t_SiN"] - 18, tf.NOMINAL["t_SiN"] + 18, 260)
    fig, ax = plt.subplots(figsize=(6.4, 3.8))
    step = SIN_INDEX_OFFSET
    nominal_n = tf.NOMINAL["n_SiN"]
    for offset, color in [(-step, TEAL), (0, INK), (step, CORAL)]:
        label = "SiN屈折率 公称" if offset == 0 else f"SiN屈折率 {nominal_n + offset:.2f}"
        cd = [tf.critical_dimension(dict(tf.NOMINAL, t_SiN=t, n_SiN=nominal_n + offset)) for t in t_grid]
        ax.plot(t_grid, cd, color=color, lw=2.2, label=label)
    low, high = tf.NOMINAL["t_SiN"] - 3 * tf.SIGMA["t_SiN"], tf.NOMINAL["t_SiN"] + 3 * tf.SIGMA["t_SiN"]
    ax.axvspan(low, high, color=GOLD, alpha=0.25, lw=0)
    ax.text((low + high) / 2, ax.get_ylim()[1], "工程ばらつき ±3σ", ha="center", va="top", color=SUB, fontsize=10)
    ax.set_xlabel("SiN膜厚 [nm]")
    ax.set_ylabel("ホール径 [nm]（リソシミュ）")
    ax.legend(frameon=False, loc="lower left", fontsize=10)
    save(fig, "fig_swing.png")


def figure_interaction_surface(mlr, gpr):
    """(SiN膜厚, SiN屈折率) 面でのホール径：リソシミュ・重回帰・GPR。"""
    span = 3.5
    t_axis = np.linspace(tf.NOMINAL["t_SiN"] - span * tf.SIGMA["t_SiN"], tf.NOMINAL["t_SiN"] + span * tf.SIGMA["t_SiN"], 61)
    n_axis = np.linspace(tf.NOMINAL["n_SiN"] - span * tf.SIGMA["n_SiN"], tf.NOMINAL["n_SiN"] + span * tf.SIGMA["n_SiN"], 61)
    grid_t, grid_n = np.meshgrid(t_axis, n_axis)
    base = np.array([tf.NOMINAL[k] for k in tf.FEATURES])
    x = np.tile(base, (grid_t.size, 1))
    x[:, I_SIN] = grid_t.ravel()
    x[:, I_SIN_N] = grid_n.ravel()
    surfaces = [
        ("リソシミュ（物理）", tf.critical_dimension_array(x)),
        ("重回帰（線形）", mlr.predict(x)),
        ("GPR（指数2乗カーネル）", gpr.predict(x)),
    ]
    levels = np.linspace(min(v.min() for _, v in surfaces), max(v.max() for _, v in surfaces), 15)
    fig, axes = plt.subplots(1, 3, figsize=(11.5, 3.5), sharey=True)
    for ax, (title, values) in zip(axes, surfaces):
        cs = ax.contourf(grid_t, grid_n, values.reshape(grid_t.shape), levels=levels, cmap="viridis")
        ax.contour(grid_t, grid_n, values.reshape(grid_t.shape), levels=levels, colors="white", linewidths=0.4)
        ax.set_title(title, color=INK, fontsize=12)
        ax.set_xlabel("SiN膜厚 [nm]")
        ax.grid(False)
    axes[0].set_ylabel("SiN屈折率")
    cbar = fig.colorbar(cs, ax=axes, fraction=0.025, pad=0.02, format="%.0f")
    cbar.set_label("ホール径 [nm]")
    save(fig, "fig_interaction_surface.png")


def figure_extrapolation(rng):
    """1次元（SiN膜厚のみ）で、学習範囲外の予測を多項式回帰とGPRで比べる。"""
    nominal = tf.NOMINAL["t_SiN"]
    train_t = rng.uniform(nominal - 2.5 * tf.SIGMA["t_SiN"], nominal + 2.5 * tf.SIGMA["t_SiN"], 25)
    train_cd = np.array([tf.critical_dimension(dict(tf.NOMINAL, t_SiN=t)) for t in train_t])
    train_cd += rng.normal(0, CD_PROCESS_SIGMA_NM, len(train_t))
    grid = np.linspace(nominal - 22, nominal + 22, 400)
    truth = np.array([tf.critical_dimension(dict(tf.NOMINAL, t_SiN=t)) for t in grid])

    poly = PolynomialFeatures(5)
    scaler = StandardScaler().fit(train_t[:, None])
    z_train, z_grid = scaler.transform(train_t[:, None]), scaler.transform(grid[:, None])
    poly_fit = LinearRegression().fit(poly.fit_transform(z_train), train_cd)
    poly_pred = poly_fit.predict(poly.transform(z_grid))

    gpr = make_gpr(1).fit(z_train, train_cd)
    gpr_mean, gpr_std = gpr.predict(z_grid, return_std=True)

    fig, ax = plt.subplots(figsize=(6.6, 3.9))
    low, high = train_t.min(), train_t.max()
    ax.axvspan(grid[0], low, color=GRID, alpha=0.6, lw=0)
    ax.axvspan(high, grid[-1], color=GRID, alpha=0.6, lw=0)
    ax.fill_between(grid, gpr_mean - 2 * gpr_std, gpr_mean + 2 * gpr_std, color=TEAL, alpha=0.18, lw=0, label="GPR ±2σ（予測の不確かさ）")
    ax.plot(grid, truth, color=MUTED, lw=1.6, ls="--", label="リソシミュ（真値）")
    ax.plot(grid, poly_pred, color=CORAL, lw=2.2, label="5次多項式回帰")
    ax.plot(grid, gpr_mean, color=TEAL, lw=2.4, label="GPR（平均）")
    ax.scatter(train_t, train_cd, s=16, color=INK, zorder=5, label="学習データ")
    y_low, y_high = truth.min() - 25, truth.max() + 25
    ax.set_ylim(y_low, y_high)
    ax.text((grid[0] + low) / 2, y_high - 3, "外挿", ha="center", va="top", color=SUB, fontsize=11)
    ax.text((grid[-1] + high) / 2, y_high - 3, "外挿", ha="center", va="top", color=SUB, fontsize=11)
    ax.text((low + high) / 2, y_high - 3, "学習範囲（内挿）", ha="center", va="top", color=SUB, fontsize=11)
    ax.set_xlabel("SiN膜厚 [nm]")
    ax.set_ylabel("ホール径 [nm]")
    ax.legend(frameon=False, fontsize=8.5, loc="upper left", bbox_to_anchor=(0.0, 0.9), ncol=1)
    save(fig, "fig_extrapolation.png")

    outside = (grid < low) | (grid > high)
    return {
        "train_range_nm": [round(float(low), 1), round(float(high), 1)],
        "poly_max_abs_error_outside_nm": round(float(np.max(np.abs(poly_pred - truth)[outside])), 1),
        "gpr_max_abs_error_outside_nm": round(float(np.max(np.abs(gpr_mean - truth)[outside])), 1),
        "gpr_std_inside_nm": round(float(np.mean(gpr_std[~outside])), 2),
        "gpr_std_edge_nm": round(float(max(gpr_std[0], gpr_std[-1])), 2),
    }


# ---------------------------------------------------------------- 精度とFF
def figure_parity(y_test, pred_mlr, pred_gpr, rmse_mlr, rmse_gpr):
    fig, axes = plt.subplots(1, 2, figsize=(7.6, 3.6), sharex=True, sharey=True)
    low, high = y_test.min() - 2, y_test.max() + 2
    for ax, pred, color, title, rmse in [
        (axes[0], pred_mlr, CORAL, "重回帰", rmse_mlr),
        (axes[1], pred_gpr, TEAL, "GPR", rmse_gpr),
    ]:
        ax.plot([low, high], [low, high], color=MUTED, lw=1, ls="--")
        ax.scatter(y_test, pred, s=14, color=color, alpha=0.8)
        ax.set_title(f"{title}　RMSE {rmse:.2f} nm", color=INK, fontsize=12)
        ax.set_xlabel("実際のホール径 [nm]")
        ax.set_xlim(low, high)
        ax.set_ylim(low, high)
        ax.set_aspect("equal")
    axes[0].set_ylabel("予測したホール径 [nm]")
    save(fig, "fig_parity.png")


def figure_ff_hist(cd_none, cd_mlr, cd_gpr):
    fig, ax = plt.subplots(figsize=(6.4, 3.6))
    bins = np.linspace(min(cd_none.min(), tf.CD_NOMINAL_NM - 12), max(cd_none.max(), tf.CD_NOMINAL_NM + 12), 45)
    for values, color, label, filled in [
        (cd_none, MUTED, "FFなし", True), (cd_mlr, CORAL, "重回帰でFF", False), (cd_gpr, TEAL, "GPRでFF", False),
    ]:
        name = f"{label}（3σ {three_sigma(values):.1f} nm）"
        if filled:
            ax.hist(values, bins=bins, color=color, alpha=0.35, label=name)
        else:
            ax.hist(values, bins=bins, color=color, histtype="step", lw=2.2, label=name)
    ax.axvline(tf.CD_NOMINAL_NM, color=INK, lw=1, ls="--")
    ax.set_xlabel("露光後のホール径 [nm]")
    ax.set_ylabel("ウェーハ数")
    ax.legend(frameon=False, fontsize=9.5, loc="upper right")
    save(fig, "fig_ff_hist.png")


# ---------------------------------------------------------------- Sobol
def sobol_indices(func, rng, n_base):
    """Saltelli のサンプリングと Jansen の推定式で一次効果・総合効果を求める。"""
    d = len(tf.FEATURES)
    a = sample_process(rng, n_base)
    b = sample_process(rng, n_base)
    f_a, f_b = func(a), func(b)
    # 平均を引いてから推定する（ホール径は 300 nm 前後なので、引かないと推定の誤差が大きくなる）
    offset = np.mean(np.concatenate([f_a, f_b]))
    f_a, f_b = f_a - offset, f_b - offset
    variance = np.var(np.concatenate([f_a, f_b]))
    first, total = [], []
    for i in range(d):
        ab = a.copy()
        ab[:, i] = b[:, i]
        f_ab = func(ab) - offset
        first.append(float(np.mean(f_b * (f_ab - f_a)) / variance))
        total.append(float(0.5 * np.mean((f_a - f_ab) ** 2) / variance))
    return first, total


# ---------------------------------------------------------------- SHAP（厳密計算）
def exact_shap(func, x_explain, background):
    """介入型の SHAP 値と SHAP 交互作用値を全部分集合から厳密に計算する（特徴量 6 個なので可能）。"""
    n, d = x_explain.shape
    subsets = list(itertools.product([0, 1], repeat=d))
    value = {}
    for mask in subsets:
        on = np.array(mask, dtype=bool)
        mixed = np.repeat(background[None, :, :], n, axis=0).copy()
        mixed[:, :, on] = x_explain[:, None, on]
        value[mask] = func(mixed.reshape(-1, d)).reshape(n, len(background)).mean(axis=1)
    base_value = float(value[tuple([0] * d)][0])

    def with_bits(mask, *idx):
        m = list(mask)
        for i in idx:
            m[i] = 1
        return tuple(m)

    phi = np.zeros((n, d))
    for i in range(d):
        for mask in subsets:
            if mask[i]:
                continue
            s = sum(mask)
            weight = math.factorial(s) * math.factorial(d - s - 1) / math.factorial(d)
            phi[:, i] += weight * (value[with_bits(mask, i)] - value[mask])

    inter = np.zeros((n, d, d))
    for i, j in itertools.combinations(range(d), 2):
        total = np.zeros(n)
        for mask in subsets:
            if mask[i] or mask[j]:
                continue
            s = sum(mask)
            weight = math.factorial(s) * math.factorial(d - s - 2) / math.factorial(d - 1)
            delta = value[with_bits(mask, i, j)] - value[with_bits(mask, i)] - value[with_bits(mask, j)] + value[mask]
            total += weight * delta
        # SHAP の流儀: 交互作用は (i, j) と (j, i) に半分ずつ載せる
        inter[:, i, j] = inter[:, j, i] = total / 2
    for i in range(d):
        inter[:, i, i] = phi[:, i] - inter[:, i, :].sum(axis=1) + inter[:, i, i]
    return base_value, phi, inter


def figure_shap_waterfall(base_value, phi_row, x_row, prediction):
    order = np.argsort(-np.abs(phi_row))
    fig, ax = plt.subplots(figsize=(6.0, 3.6))
    running = base_value
    for rank, i in enumerate(order):
        value = phi_row[i]
        color = CORAL if value > 0 else TEAL
        ax.barh(rank, value, left=running, color=color, height=0.62)
        unit = "nm" if tf.FEATURES[i].startswith("t_") else ""
        name = f"{LABELS[i]} = {x_row[i]:.3f}" if not unit else f"{LABELS[i]} = {x_row[i]:.1f} nm"
        ax.text(min(running, running + value) - 0.3, rank, name, ha="right", va="center", fontsize=9.5, color=INK)
        ax.text(max(running, running + value) + 0.3, rank, f"{value:+.2f}", ha="left", va="center", fontsize=9.5, color=SUB)
        running += value
    ax.axvline(base_value, color=MUTED, lw=1, ls="--")
    ax.axvline(prediction, color=INK, lw=1.2)
    ax.set_yticks([])
    ax.invert_yaxis()
    ax.set_xlabel("ホール径 [nm]")
    span = max(abs(phi_row).sum(), 4)
    ax.set_xlim(base_value - span * 1.9, base_value + span * 1.3)
    ax.grid(axis="y", visible=False)
    ax.spines["left"].set_visible(False)
    ax.text(base_value - 0.3, len(order) - 0.45, f"平均の予測 {base_value:.1f} nm", ha="right", va="center", fontsize=9.5, color=MUTED)
    ax.text(prediction, -0.95, f"このウェーハの予測 {prediction:.1f} nm", ha="right", va="bottom", fontsize=9.5, color=INK)
    ax.set_ylim(len(order) - 0.1, -1.25)
    save(fig, "fig_shap_waterfall.png")


def figure_shap_interaction_matrix(inter):
    mean_abs = np.abs(inter).mean(axis=0)
    # 対角は主効果、非対角は (i,j)+(j,i) の合計で見せる
    shown = mean_abs.copy()
    for i, j in itertools.combinations(range(len(LABELS)), 2):
        shown[i, j] = shown[j, i] = mean_abs[i, j] * 2
    fig, ax = plt.subplots(figsize=(5.4, 4.4))
    im = ax.imshow(shown, cmap="Blues")
    short = ["NSG膜厚", "NSG屈折率", "SiN膜厚", "SiN屈折率", "酸化膜厚", "酸化膜屈折率"]
    ax.set_xticks(range(len(short)), short, rotation=40, ha="right", fontsize=9.5)
    ax.set_yticks(range(len(short)), short, fontsize=9.5)
    ax.grid(False)
    for i in range(len(short)):
        for j in range(len(short)):
            ax.text(j, i, f"{shown[i, j]:.2f}", ha="center", va="center", fontsize=8.5,
                    color="white" if shown[i, j] > shown.max() * 0.55 else INK)
    cbar = fig.colorbar(im, ax=ax, fraction=0.045, pad=0.03)
    cbar.set_label("平均 |SHAP| [nm]")
    save(fig, "fig_shap_interaction.png")
    return shown


def litho_partial_dependence(feature_index, grid, background):
    values = []
    for v in grid:
        x = background.copy()
        x[:, feature_index] = v
        values.append(tf.critical_dimension_array(x).mean())
    return np.array(values)


def figure_shap_dependence(x_test, phi, background, mlr):
    results = {}
    fig, axes = plt.subplots(1, 2, figsize=(11.6, 3.9), gridspec_kw={"wspace": 0.42})
    for ax, idx in zip(axes, [I_SIN, I_SIN_N]):
        color_idx = I_SIN_N if idx == I_SIN else I_SIN
        grid = np.linspace(x_test[:, idx].min(), x_test[:, idx].max(), 60)
        pd_litho = litho_partial_dependence(idx, grid, background)
        center = np.mean(np.interp(background[:, idx], grid, pd_litho, left=pd_litho[0], right=pd_litho[-1]))
        pd_litho -= center
        coef = mlr.model.coef_[idx] / mlr.scaler.scale_[idx]
        mlr_line = coef * (grid - background[:, idx].mean())
        sc = ax.scatter(x_test[:, idx], phi[:, idx], c=x_test[:, color_idx], cmap="coolwarm", s=18, alpha=0.9,
                        label="SHAP値（GPR、1点=1ウェーハ）")
        ax.plot(grid, pd_litho, color=INK, lw=2.4, label="リソシミュの傾向")
        ax.plot(grid, mlr_line, color=PURPLE, lw=1.6, ls="--", label="重回帰の傾向（直線）")
        ax.axhline(0, color=MUTED, lw=0.8)
        ax.set_xlabel(f"{LABELS[idx]}{unit_of(tf.FEATURES[idx])}")
        ax.set_ylabel(f"{LABELS[idx]}のSHAP値 [nm]")
        cbar = fig.colorbar(sc, ax=ax, fraction=0.046, pad=0.02)
        cbar.set_label(f"{LABELS[color_idx]}{unit_of(tf.FEATURES[color_idx])}")
        ax.legend(frameon=False, fontsize=9, loc="lower left")
        litho_at_points = np.interp(x_test[:, idx], grid, pd_litho)
        resid = phi[:, idx] - litho_at_points
        results[tf.FEATURES[idx]] = {
            "agreement_r2": round(float(1 - resid.var() / phi[:, idx].var()), 3),
            "rmse_nm": round(float(np.sqrt(np.mean(resid ** 2))), 2),
        }
    save(fig, "fig_shap_dependence.png")
    return results


def main():
    rng = np.random.default_rng(RANDOM_SEED)
    figure_swing()

    # 合成データ: 真の下地 → ホール径（リソシミュ＋工程ノイズ）、学習に使うのは計測値
    x_true = sample_process(rng, N_TRAIN + N_TEST)
    cd = tf.critical_dimension_array(x_true) + rng.normal(0, CD_PROCESS_SIGMA_NM, len(x_true))
    x_meas = add_measurement_noise(rng, x_true)
    x_train, x_test = x_meas[:N_TRAIN], x_meas[N_TRAIN:]
    y_train, y_test = cd[:N_TRAIN], cd[N_TRAIN:]

    mlr = ScaledModel(LinearRegression()).fit(x_train, y_train)
    gpr = ScaledModel(make_gpr(len(tf.FEATURES))).fit(x_train, y_train)
    pred_mlr, pred_gpr = mlr.predict(x_test), gpr.predict(x_test)

    def rmse(pred):
        return float(np.sqrt(np.mean((pred - y_test) ** 2)))

    def r2(pred):
        return float(1 - np.mean((pred - y_test) ** 2) / np.var(y_test))

    figure_parity(y_test, pred_mlr, pred_gpr, rmse(pred_mlr), rmse(pred_gpr))
    figure_interaction_surface(mlr, gpr)

    # FF: 予測ホール径のずれを打ち消す露光量に変える → 露光後のホール径 = 実際 − 予測 + 狙い
    cd_none = y_test
    cd_ff_mlr = y_test - pred_mlr + tf.CD_NOMINAL_NM
    cd_ff_gpr = y_test - pred_gpr + tf.CD_NOMINAL_NM
    figure_ff_hist(cd_none, cd_ff_mlr, cd_ff_gpr)

    extrapolation = figure_extrapolation(np.random.default_rng(RANDOM_SEED + 1))

    # Sobol: GPR（予測モデル）とリソシミュ（物理）の両方で計算して比べる
    s1_gpr, st_gpr = sobol_indices(gpr.predict, np.random.default_rng(RANDOM_SEED + 2), SOBOL_BASE_SAMPLES)
    s1_phys, st_phys = sobol_indices(tf.critical_dimension_array, np.random.default_rng(RANDOM_SEED + 2), SOBOL_BASE_SAMPLES)

    # SHAP: 背景データは学習データから、説明するのはテストデータ
    background = x_train[np.random.default_rng(RANDOM_SEED + 3).choice(N_TRAIN, N_BACKGROUND, replace=False)]
    base_value, phi, inter = exact_shap(gpr.predict, x_test, background)
    shap_matrix = figure_shap_interaction_matrix(inter)
    example = int(np.argmax(np.abs(pred_gpr - base_value)))
    figure_shap_waterfall(base_value, phi[example], x_test[example], float(pred_gpr[example]))
    dependence = figure_shap_dependence(x_test, phi, background, mlr)

    mean_abs_phi = np.abs(phi).mean(axis=0)
    pair_strength = {f"{tf.FEATURES[i]}×{tf.FEATURES[j]}": round(float(shap_matrix[i, j]), 3)
                     for i, j in itertools.combinations(range(len(tf.FEATURES)), 2)}
    strongest_pair = max(pair_strength, key=pair_strength.get)

    results = {
        "note": "合成データによるデモ値（thinfilm.py の仮定値に基づく）。実工程の結果に差し替えること。",
        "conditions": {
            "wavelength_nm": tf.WAVELENGTH_NM, "resist_thickness_nm": tf.RESIST_THICKNESS_NM,
            "nominal": tf.NOMINAL, "sigma": tf.SIGMA, "measurement_sigma": MEASUREMENT_SIGMA,
            "cd_process_sigma_nm": CD_PROCESS_SIGMA_NM, "n_train": N_TRAIN, "n_test": N_TEST,
            "cd_dose_slope_nm": tf.CD_DOSE_SLOPE_NM, "cd_nominal_nm": tf.CD_NOMINAL_NM,
            "bottom_zone_nm": tf.BOTTOM_ZONE_NM,
        },
        "gpr_kernel": str(gpr.model.kernel_),
        "gpr_length_scales_std_units": [round(float(v), 2) for v in gpr.model.kernel_.k1.k2.length_scale],
        "accuracy": {
            "mlr": {"rmse_nm": round(rmse(pred_mlr), 2), "r2": round(r2(pred_mlr), 3)},
            "gpr": {"rmse_nm": round(rmse(pred_gpr), 2), "r2": round(r2(pred_gpr), 3)},
        },
        "ff_three_sigma_nm": {
            "none": round(three_sigma(cd_none), 2),
            "mlr": round(three_sigma(cd_ff_mlr), 2),
            "gpr": round(three_sigma(cd_ff_gpr), 2),
        },
        "extrapolation": extrapolation,
        "sobol": {
            "features": tf.FEATURES, "labels": LABELS,
            "gpr": {"first": [round(v, 3) for v in s1_gpr], "total": [round(v, 3) for v in st_gpr]},
            "litho": {"first": [round(v, 3) for v in s1_phys], "total": [round(v, 3) for v in st_phys]},
        },
        "shap": {
            "base_value_nm": round(base_value, 2),
            "mean_abs_shap_nm": [round(float(v), 3) for v in mean_abs_phi],
            "main_effect_matrix_diag_nm": [round(float(shap_matrix[i, i]), 3) for i in range(len(LABELS))],
            "pair_interaction_nm": pair_strength,
            "strongest_pair": strongest_pair,
            "example_index": example,
            "example_prediction_nm": round(float(pred_gpr[example]), 2),
            "example_phi_nm": [round(float(v), 2) for v in phi[example]],
            "example_x": [round(float(v), 4) for v in x_test[example]],
            "dependence_vs_litho": dependence,
        },
    }
    RESULT_PATH.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(results, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
