"""下地積層（レジスト／NSG／SiN／熱酸化膜／Si）の薄膜干渉を計算する簡易リソグラフィーモデル。

垂直入射の特性行列法（転送行列法）で、レジスト内の行きの光・戻りの光の振幅を求める。
レジストは 4250 nm と厚く、上面との多重干渉は吸収でほぼ消えるため、
パターンはホールで、計測するのはレジストが抜けた部分の幅（ホール径、CD）。
ホール径は「レジスト底部が受け取る光の量」で決まり、光が多いほど広がるとして、露光量-CDの対数モデルで換算する。
底部の光の量は、下地から戻る光の「位相」（定在波の山谷の位置）と「強度」で変わる。

注意: 波長・屈折率・ばらつき・換算係数はデモ用の仮定値であり、実工程の値ではない。
膜厚の公称値（NSG 70 nm・SiN 63 nm・熱酸化膜 8 nm・レジスト 4250 nm）、SiN の屈折率（通常 2.28 程度）、
ホール径の狙い（300 nm）はユーザー提示の値。
"""

import numpy as np

WAVELENGTH_NM = 365.0  # i線を仮定（厚膜レジストのため）

# 公称条件（屈折率は i線での代表的な仮定値）
RESIST_N = 1.70 - 0.010j
RESIST_THICKNESS_NM = 4250.0
SILICON_N = 6.52 - 2.71j
SIN_EXTINCTION = 0.0
BOTTOM_ZONE_NM = 30.0  # 線幅（パターン底部の裾）を決める「レジスト底部」の厚さ

NOMINAL = {
    "t_NSG": 70.0, "n_NSG": 1.470,
    "t_SiN": 63.0, "n_SiN": 2.280,
    "t_OX": 8.0, "n_OX": 1.475,
}
# 工程のばらつき（1σ、デモ用の仮定値）。SiN は膜厚・屈折率とも大きくばらつき、線幅への影響が最大
SIGMA = {
    "t_NSG": 1.0, "n_NSG": 0.003,
    "t_SiN": 3.0, "n_SiN": 0.040,
    "t_OX": 0.3, "n_OX": 0.003,
}
FEATURES = list(NOMINAL.keys())
FEATURE_LABELS = {
    "t_NSG": "NSG膜厚", "n_NSG": "NSG屈折率",
    "t_SiN": "SiN膜厚", "n_SiN": "SiN屈折率",
    "t_OX": "熱酸化膜厚", "n_OX": "熱酸化膜屈折率",
}

# 露光量とホール径の関係: CD = CD0 + BETA * ln(底部の光の量 / 公称の底部の光の量)
CD_NOMINAL_NM = 300.0  # ホール径の狙い（ユーザー提示）
CD_DOSE_SLOPE_NM = 60.0  # 底部の光の量が 1% 増えると約 0.6 nm 広がる（仮定値）


def layer_matrix(n_complex, thickness_nm):
    """1層の特性行列（垂直入射、光学アドミタンスは屈折率で正規化）。"""
    delta = 2 * np.pi * n_complex * thickness_nm / WAVELENGTH_NM
    cos_d, sin_d = np.cos(delta), np.sin(delta)
    return np.array([[cos_d, 1j * sin_d / n_complex], [1j * n_complex * sin_d, cos_d]])


def underlayer_stack(params):
    """レジストより下の層（上から順）を (屈折率, 膜厚) のリストで返す。"""
    return [
        (params["n_NSG"] + 0j, params["t_NSG"]),
        (params["n_SiN"] - 1j * SIN_EXTINCTION, params["t_SiN"]),
        (params["n_OX"] + 0j, params["t_OX"]),
    ]


def resist_fields(params, depth_points=0):
    """反射係数・下地の反射係数・行きと戻りの光の振幅・底部の光の量を返す。"""
    stack = [(RESIST_N, RESIST_THICKNESS_NM)] + underlayer_stack(params)
    total = np.eye(2, dtype=complex)
    for n_c, d in stack:
        total = total @ layer_matrix(n_c, d)
    b, c = total @ np.array([1.0, SILICON_N])
    r = (b - c) / (b + c)  # 空気側（屈折率1）から見た反射係数
    e_top, h_top = 1 + r, 1 - r  # 入射振幅 1 に正規化した (E, H)
    forward = (e_top + h_top / RESIST_N) / 2   # レジスト上端（内側）での行きの光
    backward = (e_top - h_top / RESIST_N) / 2  # 同じく戻りの光

    # レジストから見た下地の反射係数（位相と強度の変動の本体）
    under = np.eye(2, dtype=complex)
    for n_c, d in stack[1:]:
        under = under @ layer_matrix(n_c, d)
    b2, c2 = under @ np.array([1.0, SILICON_N])
    y_under = c2 / b2
    r_bottom = (RESIST_N - y_under) / (RESIST_N + y_under)

    k = 2 * np.pi * RESIST_N / WAVELENGTH_NM
    zone = np.linspace(RESIST_THICKNESS_NM - BOTTOM_ZONE_NM, RESIST_THICKNESS_NM, 61)
    bottom_intensity = np.mean(np.abs(forward * np.exp(-1j * k * zone) + backward * np.exp(1j * k * zone)) ** 2)

    result = {"r": r, "r_bottom": r_bottom, "forward": forward, "backward": backward,
              "bottom_intensity": bottom_intensity}
    if depth_points:
        depths = np.linspace(0, RESIST_THICKNESS_NM, depth_points)
        result["depth_nm"] = depths
        result["intensity"] = np.abs(forward * np.exp(-1j * k * depths) + backward * np.exp(1j * k * depths)) ** 2
    return result


NOMINAL_BOTTOM_INTENSITY = resist_fields(NOMINAL)["bottom_intensity"]


def relative_bottom_dose(params, dose_ratio=1.0):
    """公称の下地に対する、レジスト底部の光の量の比。"""
    return resist_fields(params)["bottom_intensity"] * dose_ratio / NOMINAL_BOTTOM_INTENSITY


def critical_dimension(params, dose_ratio=1.0):
    """リソグラフィーモデルのホール径[nm]。dose_ratio は公称露光量に対する比。"""
    return CD_NOMINAL_NM + CD_DOSE_SLOPE_NM * np.log(relative_bottom_dose(params, dose_ratio))


def critical_dimension_array(x_matrix):
    """各行が FEATURES 順の入力のとき、線幅の配列を返す。"""
    return np.array([critical_dimension(dict(zip(FEATURES, row))) for row in x_matrix])


INTERFACE_LABELS = ["レジスト／NSG", "NSG／SiN", "SiN／熱酸化膜", "熱酸化膜／Si"]


def fresnel(n_upper, n_lower):
    return (n_upper - n_lower) / (n_upper + n_lower)


def reflection_components(params):
    """レジスト底部から見た反射を、界面ごとの1回反射の成分と、多重反射の残りに分ける（動画の説明用）。

    界面 j で1回だけ反射して戻る光 = r_j × (上の界面を往復で通る透過) × (往復の位相遅れ)。
    全部の成分と多重反射の残りを足すと、特性行列法で求めた下地の反射係数に一致する。
    """
    layers = underlayer_stack(params)
    indices = [RESIST_N] + [n for n, _ in layers] + [SILICON_N]
    components = []
    carry = 1.0 + 0j
    for j in range(len(indices) - 1):
        r_j = fresnel(indices[j], indices[j + 1])
        components.append(carry * r_j)
        if j < len(layers):
            n_layer, d_layer = layers[j]
            delta = 2 * np.pi * n_layer * d_layer / WAVELENGTH_NM
            carry = carry * (1 - r_j ** 2) * np.exp(-2j * delta)
    total = resist_fields(params)["r_bottom"]
    return {"components": np.array(components), "multiple": total - sum(components), "total": total}
