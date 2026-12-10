"""make_data.py — 動画の図に使う数値を計算して js/fgp-data.js に書く（約30秒）。

例のデータ（説明用の合成データ）:
  位置 x（-1〜1、Wafer 半径で割った値の1次元版）、質的変数は Scan 方向（2水準）と Mark 番号（3水準）。
  計測値 = 面内の形 f(x) + Scan 方向のずれ + Mark 番号のずれ（+ 交互作用）+ 計測のばらつき
  場面 A は質的変数の効果なし、B は主効果だけ、C は主効果＋交互作用。点の位置・水準・ばらつきは3場面で同じ。
計算は factor_gp.py（LUCAS の gprFitPredict と同じ式）。LUCAS との一致は tools/check_lucas.m で確かめる。
実行: python tools/make_data.py   （NumPy・SciPy が要る）
"""
import json
import pathlib
import sys

import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import factor_gp as F  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT_JS = ROOT / "js" / "fgp-data.js"
OUT_CSV = ROOT / "data"

SEED = 1                     # 例のデータの乱数の種
MC_SEED = 1000               # 繰り返しの比較の乱数の種（1000, 1001, …）
MC_REPEATS = 300
COUNTS = [20, 20, 8]         # Mark 番号ごとの点の数（Mark 3 は少なくする）
NOISE_STD = 0.2              # 計測のばらつき [nm]
SCAN_EFFECT = np.array([0.8, -0.8])
MARK_EFFECT = np.array([-0.5, 0.9, -0.4])
INTERACTION = np.array([[0.5, -0.8, 0.3], [-0.5, 0.8, -0.3]])
GRID = np.linspace(-1, 1, 81)
CELLS = [(s, m) for s in (1, 2) for m in (1, 2, 3)]
TAU_PATH = np.logspace(-2.5, 2.5, 61)   # τ を何倍にするか（縮みの図）


def true_shape(x):
    return 1.2 * np.sin(2.2 * x) + 0.6 * x ** 2


def truth(x, scan, mark, scenario):
    value = true_shape(x)
    if scenario >= 1:
        value = value + SCAN_EFFECT[scan - 1] + MARK_EFFECT[mark - 1]
    if scenario >= 2:
        value = value + INTERACTION[scan - 1, mark - 1]
    return value


def generate(rng):
    n = sum(COUNTS)
    x = np.sort(rng.uniform(-1, 1, n))
    mark = rng.permutation(np.repeat([1, 2, 3], COUNTS))
    scan = rng.integers(1, 3, n)
    noise = rng.normal(0, NOISE_STD, n)
    return x, scan, mark, noise


# 評価点: 位置の格子 × 6つの水準の組
TEST_X = np.tile(GRID, len(CELLS))
TEST_SCAN = np.repeat([c[0] for c in CELLS], len(GRID))
TEST_MARK = np.repeat([c[1] for c in CELLS], len(GRID))


def run(mode, x, scan, mark, y, log_params=None):
    return F.fit_predict(mode, x, TEST_X, {"scan": scan, "mark": mark}, {"scan": TEST_SCAN, "mark": TEST_MARK}, y, log_params)


def cell_offsets(setup, result, mark):
    """水準の組ごとのずれ（推定値 − 空間の項）。位置によらず一定なので格子の先頭の値を使う"""
    prediction = result["prediction"].reshape(len(CELLS), len(GRID))
    spatial = (result["beta"][0] + result["spatial_pred"]).reshape(len(CELLS), len(GRID))
    return (prediction - spatial)[:, 0]


def level_effects(setup, result, scan, mark):
    """Scan 方向・Mark 番号の水準ごとのずれ。同時推定は β（効果コード）、加法カーネルは τ²Σα"""
    beta = result["beta"]
    if setup.mode in ("basis", "basis_int"):
        s = np.array([beta[1], -beta[1]])
        m = np.array([beta[2], beta[3], -beta[2] - beta[3]])
    elif setup.mode in ("additive", "additive_int"):
        q, a = result["q"], result["alpha"]
        s = np.array([q["cat_var"][0] * a[scan == k].sum() for k in (1, 2)])
        m = np.array([q["cat_var"][1] * a[mark == k].sum() for k in (1, 2, 3)])
    else:
        s, m = np.zeros(2), np.zeros(3)
    return s, m


def summary(setup, result, x, scan, mark, y, scenario):
    q = result["q"]
    tt = truth(TEST_X, TEST_SCAN, TEST_MARK, scenario)
    s, m = level_effects(setup, result, scan, mark)
    return dict(
        mode=setup.mode,
        length=float(q["length"]), signal=float(np.sqrt(q["signal_var"])), noise=float(np.sqrt(q["noise_var"])),
        tau=[float(v) for v in np.sqrt(q["cat_var"])], tauNames=setup.comp_names,
        beta=[float(v) for v in result["beta"]], nll=result["nll"],
        spatial=[float(v) for v in (result["beta"][0] + result["spatial_pred"][:len(GRID)])],
        cells=[float(v) for v in cell_offsets(setup, result, mark)],
        scanEffects=[float(v) for v in s], markEffects=[float(v) for v in m],
        rmse=float(np.sqrt(np.mean((result["prediction"] - tt) ** 2))),
        nBeta=int(setup.basis_train.shape[1]), nHyper=int(len(result["log_params"])),
    )


def train_fitted(mode, x, scan, mark, y, log_params):
    """学習点そのものでの推定値（評価点を学習点にして同じ式で計算）"""
    r = F.fit_predict(mode, x, x, {"scan": scan, "mark": mark}, {"scan": scan, "mark": mark}, y, log_params)[1]
    return r["prediction"]


def main():
    rng = np.random.default_rng(SEED)
    x, scan, mark, noise = generate(rng)
    order = np.lexsort((x, mark, scan))   # カーネル行列の図: Scan 方向 → Mark 番号 → 位置の順に並べる
    example = dict(x=x.tolist(), scan=scan.tolist(), mark=mark.tolist(), grid=GRID.tolist(), cells=CELLS,
                   trueShape=true_shape(GRID).tolist(), scanEffect=SCAN_EFFECT.tolist(), markEffect=MARK_EFFECT.tolist(),
                   interaction=INTERACTION.tolist(), noiseStd=NOISE_STD, counts=COUNTS, order=order.tolist(), scenarios={})
    OUT_CSV.mkdir(exist_ok=True)
    for scenario, name in enumerate("ABC"):
        y = truth(x, scan, mark, scenario) + noise
        fits = {}
        for mode in F.MODES:
            setup, result = run(mode, x, scan, mark, y)
            info = summary(setup, result, x, scan, mark, y, scenario)
            residual = y - train_fitted(mode, x, scan, mark, y, result["log_params"])
            info["cellResidual"] = [float(residual[(scan == s) & (mark == m)].mean()) for s, m in CELLS]
            info["logParams"] = [float(v) for v in result["log_params"]]
            fits[mode] = info
            if mode == "additive" and scenario == 1:
                additive_setup, additive_result = setup, result
        trueCells = [float(truth(np.array([0.0]), np.array([s]), np.array([m]), scenario)[0] - true_shape(0.0)) for s, m in CELLS]
        example["scenarios"][name] = dict(y=y.tolist(), fits=fits, trueCells=trueCells)
        # LUCAS（MATLAB）で同じ計算をするためのデータ
        np.savetxt(OUT_CSV / f"example_{name}.csv", np.column_stack([x, scan, mark, y]), delimiter=",",
                   header="x,scan,mark,y", comments="", fmt="%.17g")

    # カーネル行列の部品（場面 B の加法カーネル＋交互作用の値で、並べ替えた学習点）
    setup_int, result_int = run("additive_int", x, scan, mark, np.array(example["scenarios"]["B"]["y"]))
    spatial, categorical, _, _, q = F.kernel_parts(setup_int, result_int["log_params"])
    pick = lambda M: np.round(M[np.ix_(order, order)], 4).tolist()
    tau_add = example["scenarios"]["B"]["fits"]["additive"]
    example["kernel"] = dict(
        spatial=pick(spatial / q["signal_var"]),        # g(r)（0〜1）
        scanSame=pick(F.same_level(scan, scan)),
        markSame=pick(F.same_level(mark, mark)),
        bothSame=pick(F.same_level(scan, scan) * F.same_level(mark, mark)),
        # 加法カーネル（場面 B の推定値）の和
        total=pick(tau_add["signal"] ** 2 * matern(x, tau_add["length"]) + tau_add["tau"][0] ** 2 * F.same_level(scan, scan)
                   + tau_add["tau"][1] ** 2 * F.same_level(mark, mark)),
    )

    # 縮みの図: 場面 B の加法カーネルで、τ（2つとも）を何倍かにしたときの Mark 番号のずれ（ほかのハイパーパラメータは固定）
    y_b = np.array(example["scenarios"]["B"]["y"])
    base = additive_result["log_params"].copy()
    path = []
    for factor in TAU_PATH:
        p = base.copy()
        p[2:4] += np.log(factor)
        setup, result = run("additive", x, scan, mark, y_b, p)
        path.append(level_effects(setup, result, scan, mark)[1].tolist())
    # 同じ ℓ・σf・σn で、同時推定（固定効果）のずれ
    setup_basis = F.make_setup("basis", x, TEST_X, {"scan": scan, "mark": mark}, {"scan": TEST_SCAN, "mark": TEST_MARK})
    fixed = F.fit(setup_basis, y_b, np.r_[base[:2], base[-1]])
    example["tauPath"] = dict(factor=TAU_PATH.tolist(), mark=path, fixedMark=level_effects(setup_basis, fixed, scan, mark)[1].tolist(),
                              tauMark=float(np.exp(base[3])), noise=float(np.exp(base[-1])))

    # 繰り返しの比較
    rmse = np.zeros((3, len(F.MODES), MC_REPEATS))
    tau_int = np.zeros((3, MC_REPEATS))
    for rep in range(MC_REPEATS):
        x_r, scan_r, mark_r, noise_r = generate(np.random.default_rng(MC_SEED + rep))
        for scenario in range(3):
            y_r = truth(x_r, scan_r, mark_r, scenario) + noise_r
            tt = truth(TEST_X, TEST_SCAN, TEST_MARK, scenario)
            for j, mode in enumerate(F.MODES):
                setup, result = run(mode, x_r, scan_r, mark_r, y_r)
                rmse[scenario, j, rep] = np.sqrt(np.mean((result["prediction"] - tt) ** 2))
                if mode == "additive_int":
                    tau_int[scenario, rep] = np.sqrt(result["q"]["cat_var"][2])
    best = rmse.argmin(axis=1)
    example["monteCarlo"] = dict(
        repeats=MC_REPEATS, modes=F.MODES,
        mean=np.round(rmse.mean(axis=2), 4).tolist(), std=np.round(rmse.std(axis=2), 4).tolist(),
        wins=[[int((best[s] == j).sum()) for j in range(len(F.MODES))] for s in range(3)],
        tauInteractionMedian=np.round(np.median(tau_int, axis=1), 3).tolist(),
    )
    OUT_JS.write_text("// 自動生成（python tools/make_data.py）。手で直さない\nwindow.FGPDATA = " + json.dumps(example, ensure_ascii=False) + ";\n")
    print(f"{OUT_JS}  {OUT_JS.stat().st_size / 1024:.0f} KB")
    for name in "ABC":
        fits = example["scenarios"][name]["fits"]
        print(name, {m: round(fits[m]["rmse"], 3) for m in F.MODES})
        for m in F.MODES:
            f = fits[m]
            print(f"   {m:13s} ℓ={f['length']:.3f} σf={f['signal']:.3f} σn={f['noise']:.3f} τ={np.round(f['tau'], 3)} β={np.round(f['beta'], 3)} "
                  f"scan={np.round(f['scanEffects'], 3)} mark={np.round(f['markEffects'], 3)} nll={f['nll']:.3f}")
    mc = example["monteCarlo"]
    print("MC mean", mc["mean"]); print("MC std", mc["std"]); print("wins", mc["wins"]); print("τsm median", mc["tauInteractionMedian"])
    print("tauPath fixed", np.round(example["tauPath"]["fixedMark"], 3), "at ×1", np.round(path[len(path) // 2], 3), "ends", np.round(path[0], 3), np.round(path[-1], 3))


def matern(x, length):
    return F.matern52((x[:, None] - x[None, :]) ** 2 / length ** 2)[0]


if __name__ == "__main__":
    main()
