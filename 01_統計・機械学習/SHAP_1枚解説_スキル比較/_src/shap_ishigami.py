"""Ishigami 関数の1点について、SHAP 値（Shapley 値）を厳密に計算する

価値関数は「介入型」：v(S) = E[f(x_S, X_~S)]。残りの入力は元の分布 U(−π, π) で平均する。
Ishigami 関数は sin x1 ＋ 7 sin² x2 ＋ 0.1 x3⁴ sin x1 の3項なので、期待値は式で厳密に出せる。
同じ v(S) を乱数（背景データ）で平均した値と並べ、計算が合っていることも確かめる。

実行: python3 shap_ishigami.py  → 同じフォルダに shap_values.json を書き出す
"""

import itertools
import json
import math
from pathlib import Path

import numpy as np

COEFFICIENT_A = 7.0
COEFFICIENT_B = 0.1
INPUT_NAMES = ("x1", "x2", "x3")
EXPLAINED_POINT = (math.pi / 2, math.pi / 2, math.pi)  # 説明する1点
BACKGROUND_SIZE = 2_000_000
RANDOM_SEED = 20261211
OUTPUT_PATH = Path(__file__).resolve().parent / "shap_values.json"

# U(−π, π) での期待値：E[sin x] = 0、E[sin² x] = 1/2、E[x⁴] = π⁴/5
MEAN_SIN = 0.0
MEAN_SIN_SQUARED = 0.5
MEAN_FOURTH_POWER = math.pi**4 / 5


def ishigami(x1, x2, x3):
    return np.sin(x1) + COEFFICIENT_A * np.sin(x2) ** 2 + COEFFICIENT_B * x3**4 * np.sin(x1)


def exact_value(coalition: frozenset) -> float:
    """v(S)：S の入力は説明する点の値に固定し、残りは分布で平均した予測値（式で厳密に計算）"""
    x1, x2, x3 = EXPLAINED_POINT
    sin_x1 = math.sin(x1) if "x1" in coalition else MEAN_SIN
    sin_squared_x2 = math.sin(x2) ** 2 if "x2" in coalition else MEAN_SIN_SQUARED
    fourth_power_x3 = x3**4 if "x3" in coalition else MEAN_FOURTH_POWER
    return sin_x1 + COEFFICIENT_A * sin_squared_x2 + COEFFICIENT_B * fourth_power_x3 * sin_x1


def sampled_value(coalition: frozenset, background: np.ndarray) -> float:
    """v(S) を背景データの平均で求める（確かめ用）"""
    columns = [np.full(len(background), EXPLAINED_POINT[i]) if name in coalition else background[:, i]
               for i, name in enumerate(INPUT_NAMES)]
    return float(np.mean(ishigami(*columns)))


def shapley_weight(size: int, dimension: int) -> float:
    """仲間が size 人いるところへ加わる順番の割合 |S|!(d−|S|−1)!/d!"""
    return math.factorial(size) * math.factorial(dimension - size - 1) / math.factorial(dimension)


def shapley_values(value_function) -> dict:
    """φ_i = Σ_S |S|!(d−|S|−1)!/d! × [v(S∪{i}) − v(S)] を、すべての部分集合で足し合わせる"""
    dimension = len(INPUT_NAMES)
    result = {}
    for name in INPUT_NAMES:
        others = [other for other in INPUT_NAMES if other != name]
        total = 0.0
        for size in range(dimension):
            for subset in itertools.combinations(others, size):
                coalition = frozenset(subset)
                gain = value_function(coalition | {name}) - value_function(coalition)
                total += shapley_weight(size, dimension) * gain
        result[name] = total
    return result


def main() -> None:
    generator = np.random.default_rng(RANDOM_SEED)
    background = generator.uniform(-math.pi, math.pi, size=(BACKGROUND_SIZE, len(INPUT_NAMES)))

    exact = shapley_values(exact_value)
    sampled = shapley_values(lambda coalition: sampled_value(coalition, background))
    baseline = exact_value(frozenset())
    prediction = exact_value(frozenset(INPUT_NAMES))

    # x1 の寄与を「x1 単独の項」と「x3 との組み合わせの項の取り分」に分ける（2人のときの Shapley 値）
    x1, _, x3 = EXPLAINED_POINT
    interaction_at_point = COEFFICIENT_B * x3**4 * math.sin(x1)
    interaction_x1_only = COEFFICIENT_B * MEAN_FOURTH_POWER * math.sin(x1)
    summary = {
        "point": {name: round(value, 6) for name, value in zip(INPUT_NAMES, EXPLAINED_POINT)},
        "baseline_E_f": round(baseline, 4),
        "prediction_f_x": round(prediction, 4),
        "shap_exact": {name: round(value, 4) for name, value in exact.items()},
        "shap_sampled": {name: round(value, 4) for name, value in sampled.items()},
        "sum_of_shap": round(sum(exact.values()), 4),
        "max_abs_difference_exact_vs_sampled": round(max(abs(exact[n] - sampled[n]) for n in INPUT_NAMES), 4),
        "x1_breakdown": {
            "own_term_sin_x1": round(math.sin(x1), 4),
            "share_of_interaction": round((interaction_x1_only + interaction_at_point) / 2, 4),
        },
        "x3_share_of_interaction": round((interaction_at_point - interaction_x1_only) / 2, 4),
        "interaction_term_at_point": round(interaction_at_point, 4),
        "coalitions_count": {str(d): 2**d for d in (3, 10, 20, 30)},
        "background_size": BACKGROUND_SIZE,
    }
    OUTPUT_PATH.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
