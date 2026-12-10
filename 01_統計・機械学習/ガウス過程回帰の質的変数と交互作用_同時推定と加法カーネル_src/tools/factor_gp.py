"""factor_gp.py — 質的変数を入れたガウス過程回帰（LUCAS の alignest.models.gprFitPredict と同じ式）。

扱い方（mode）:
  none         : 平均は定数 β0、カーネルは空間の項だけ
  basis        : 平均に効果コードを加え、β を一般化最小二乗で求める（同時推定・固定効果）
  basis_int    : basis に、2つの質的変数の効果コードの積の列を加える（同時推定＋交互作用）
  additive     : カーネルに τ²·[水準が同じ] を質的変数ごとに足す（加法カーネル・変量効果）
  additive_int : additive に τ_sm²·[2つの水準がどちらも同じ] を足す（加法カーネル＋交互作用）

ハイパーパラメータは対数周辺尤度（β を一般化最小二乗で消したプロファイル尤度）の最大化で求める。
初期値・探索範囲・カーネル（matern52）・効果コードの作り方は LUCAS の gprInitialParams・gprSetup・effectCoding と同じ。
最適化は SciPy の L-BFGS-B（LUCAS の minimizeBox はこれに合わせた簡略版）。
"""
from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
from scipy.optimize import minimize

MODES = ["none", "basis", "basis_int", "additive", "additive_int"]
FAILED_OBJECTIVE = 1e20

# LUCAS の gprInitialParams と同じ探索範囲（σ は学習データの標準偏差に対する倍率）
LENGTH_SCALE_BOUNDS = (1e-3, 1e3)
SIGNAL_STD_BOUNDS = (1e-3, 1e3)
NOISE_STD_BOUNDS = (1e-2, 1e1)
CATEGORICAL_STD_BOUNDS = (1e-4, 1e1)
CATEGORICAL_STD_START = 0.2
MAX_ITERATIONS = 300


def effect_coding(train_levels, test_levels):
    """効果コード（水準の数 − 1 列）。最後の水準の行は全列 −1、学習点にない水準は 0。"""
    levels = np.unique(train_levels)
    columns = max(len(levels) - 1, 0)
    train = np.zeros((len(train_levels), columns))
    test = np.zeros((len(test_levels), columns))
    for c in range(columns):
        train[:, c] = (train_levels == levels[c]).astype(float) - (train_levels == levels[-1])
        test[:, c] = (test_levels == levels[c]).astype(float) - (test_levels == levels[-1])
    return train, test


def same_level(a, b):
    """[水準が同じ] の行列（同じなら 1、違えば 0）"""
    return (np.asarray(a)[:, None] == np.asarray(b)[None, :]).astype(float)


def matern52(r2):
    """matern52 の形 g(r²) と、その r² での微分"""
    r = np.sqrt(np.maximum(r2, 0))
    e = np.exp(-np.sqrt(5) * r)
    profile = (1 + np.sqrt(5) * r + 5 / 3 * r2) * e
    slope = -(5 / 6) * (1 + np.sqrt(5) * r) * e
    return profile, slope


@dataclass
class Setup:
    """学習点・評価点を固定した前計算（LUCAS の gprModeSetup と gprSetup に当たる）"""
    mode: str
    train_sq: np.ndarray
    cross_sq: np.ndarray
    basis_train: np.ndarray
    basis_test: np.ndarray
    comp_names: list = field(default_factory=list)
    comp_train: list = field(default_factory=list)   # [水準が同じ]（学習点 × 学習点）
    comp_cross: list = field(default_factory=list)   # [水準が同じ]（評価点 × 学習点）
    feature_std: float = 1.0


def make_setup(mode, x_train, x_test, factors_train, factors_test):
    """factors_* は {名前: 水準の配列}（並びは scan, mark の順）"""
    if mode not in MODES:
        raise ValueError(f"扱い方が正しくありません: {mode}")
    x_train = np.asarray(x_train, float)
    x_test = np.asarray(x_test, float)
    names = list(factors_train)
    codes = {k: effect_coding(np.asarray(factors_train[k]), np.asarray(factors_test[k])) for k in names}
    main_train = np.hstack([codes[k][0] for k in names])
    main_test = np.hstack([codes[k][1] for k in names])
    inter_train, inter_test = [], []
    inter_names, inter_same_train, inter_same_cross = [], [], []
    for i, first in enumerate(names):
        for second in names[i + 1:]:
            for c in range(codes[first][0].shape[1]):
                inter_train.append(codes[first][0][:, [c]] * codes[second][0])
                inter_test.append(codes[first][1][:, [c]] * codes[second][1])
            inter_names.append(f"{first}_{second}")
            inter_same_train.append(same_level(factors_train[first], factors_train[first]) * same_level(factors_train[second], factors_train[second]))
            inter_same_cross.append(same_level(factors_test[first], factors_train[first]) * same_level(factors_test[second], factors_train[second]))
    ones_train = np.ones((len(x_train), 1))
    ones_test = np.ones((len(x_test), 1))
    comp_names, comp_train, comp_cross = [], [], []
    if mode in ("none", "additive", "additive_int"):
        basis_train, basis_test = ones_train, ones_test
    elif mode == "basis":
        basis_train, basis_test = np.hstack([ones_train, main_train]), np.hstack([ones_test, main_test])
    else:
        basis_train = np.hstack([ones_train, main_train, *inter_train])
        basis_test = np.hstack([ones_test, main_test, *inter_test])
    if mode in ("additive", "additive_int"):
        for k in names:
            comp_names.append(k)
            comp_train.append(same_level(factors_train[k], factors_train[k]))
            comp_cross.append(same_level(factors_test[k], factors_train[k]))
    if mode == "additive_int":
        comp_names += inter_names
        comp_train += inter_same_train
        comp_cross += inter_same_cross
    feature_std = max(np.sqrt(np.var(x_train)), 1e-3)
    return Setup(mode, (x_train[:, None] - x_train[None, :]) ** 2, (x_test[:, None] - x_train[None, :]) ** 2,
                 basis_train, basis_test, comp_names, comp_train, comp_cross, feature_std)


def split(setup, log_params):
    """[log ℓ, log σf, log τ（項ごと）, log σn] を分ける"""
    p = np.asarray(log_params, float)
    nc = len(setup.comp_train)
    return dict(length=np.exp(p[0]), signal_var=np.exp(2 * p[1]), cat_var=np.exp(2 * p[2:2 + nc]), noise_var=np.exp(2 * p[-1]))


def kernel_parts(setup, log_params, part="train"):
    """空間の項 σf² g(r) と、質的変数の項 τ²·[水準が同じ] を別々に返す"""
    q = split(setup, log_params)
    sq = setup.train_sq if part == "train" else setup.cross_sq
    r2 = sq / q["length"] ** 2
    profile, slope = matern52(r2)
    spatial = q["signal_var"] * profile
    comps = setup.comp_train if part == "train" else setup.comp_cross
    categorical = [v * c for v, c in zip(q["cat_var"], comps)]
    return spatial, categorical, slope, r2, q


def objective(setup, log_params, y):
    """負の対数周辺尤度（β を一般化最小二乗で消去）と勾配。LUCAS の gprObjective と同じ式"""
    n = len(y)
    spatial, categorical, slope, r2, q = kernel_parts(setup, log_params)
    kernel = spatial + sum(categorical, np.zeros_like(spatial))
    cov = kernel + q["noise_var"] * np.eye(n)
    try:
        upper = np.linalg.cholesky(cov).T
    except np.linalg.LinAlgError:
        return FAILED_OBJECTIVE, np.zeros(len(log_params))
    inv_factor = np.linalg.solve(upper, np.eye(n))
    cov_inv = inv_factor @ inv_factor.T
    H = setup.basis_train
    kinv_h = cov_inv @ H
    kinv_y = cov_inv @ y
    gram = H.T @ kinv_h
    try:
        beta = np.linalg.solve(gram, H.T @ kinv_y)
    except np.linalg.LinAlgError:
        return FAILED_OBJECTIVE, np.zeros(len(log_params))
    a = kinv_y - kinv_h @ beta
    residual = y - H @ beta
    log_det = 2 * np.sum(np.log(np.diag(upper)))
    value = 0.5 * residual @ a + 0.5 * log_det + 0.5 * n * np.log(2 * np.pi)
    weight = cov_inv - np.outer(a, a)
    grads = [q["signal_var"] * slope * (-2 * r2), 2 * spatial] + [2 * c for c in categorical]
    gradient = np.array([0.5 * np.sum(weight * g) for g in grads] + [q["noise_var"] * np.trace(weight)])
    if not np.isfinite(value) or not np.all(np.isfinite(gradient)):
        return FAILED_OBJECTIVE, np.zeros(len(log_params))
    return value, gradient


def initial_params(setup, y):
    """LUCAS の gprInitialParams と同じ初期値と探索範囲"""
    std_y = max(np.std(y), 1e-6)
    nc = len(setup.comp_train)
    start = [np.log(setup.feature_std), np.log(std_y / np.sqrt(2))] + [np.log(CATEGORICAL_STD_START * std_y)] * nc + [np.log(std_y / np.sqrt(2))]
    lower = [np.log(LENGTH_SCALE_BOUNDS[0]), np.log(SIGNAL_STD_BOUNDS[0] * std_y)] + [np.log(CATEGORICAL_STD_BOUNDS[0] * std_y)] * nc + [np.log(NOISE_STD_BOUNDS[0] * std_y)]
    upper = [np.log(LENGTH_SCALE_BOUNDS[1]), np.log(SIGNAL_STD_BOUNDS[1] * std_y)] + [np.log(CATEGORICAL_STD_BOUNDS[1] * std_y)] * nc + [np.log(NOISE_STD_BOUNDS[1] * std_y)]
    return np.array(start), list(zip(lower, upper))


def condition(setup, log_params, y):
    """ハイパーパラメータを固定して β と α = K_y⁻¹(y − Hβ) を求める（LUCAS の gprCondition）"""
    n = len(y)
    spatial, categorical, _, _, q = kernel_parts(setup, log_params)
    cov = spatial + sum(categorical, np.zeros_like(spatial)) + q["noise_var"] * np.eye(n)
    cov = cov + 1e-10 * np.trace(cov) / n * np.eye(n)
    cov_inv = np.linalg.inv(cov)
    H = setup.basis_train
    gram = H.T @ cov_inv @ H
    beta = np.linalg.solve(gram, H.T @ cov_inv @ y)
    alpha = cov_inv @ (y - H @ beta)
    return beta, alpha


def fit(setup, y, log_params=None):
    """ハイパーパラメータを推定し（log_params を渡せば固定）、β・α・推定値の部品を返す"""
    y = np.asarray(y, float)
    if log_params is None:
        start, bounds = initial_params(setup, y)
        result = minimize(lambda p: objective(setup, p, y), start, jac=True, method="L-BFGS-B", bounds=bounds,
                          options=dict(maxiter=MAX_ITERATIONS))
        log_params = result.x
        nll = result.fun
    else:
        nll = objective(setup, log_params, y)[0]
    beta, alpha = condition(setup, log_params, y)
    spatial_cross, cat_cross, _, _, q = kernel_parts(setup, log_params, "cross")
    spatial_pred = spatial_cross @ alpha                    # 空間の項の推定（平均を除く）
    cat_pred = [c @ alpha for c in cat_cross]                # 質的変数の項の推定（加法カーネル）
    prediction = setup.basis_test @ beta + spatial_pred + sum(cat_pred, np.zeros_like(spatial_pred))
    return dict(log_params=np.asarray(log_params), nll=float(nll), beta=beta, alpha=alpha, q=q,
                spatial_pred=spatial_pred, cat_pred=cat_pred, prediction=prediction)


def fit_predict(mode, x_train, x_test, factors_train, factors_test, y, log_params=None):
    setup = make_setup(mode, x_train, x_test, factors_train, factors_test)
    return setup, fit(setup, y, log_params)
