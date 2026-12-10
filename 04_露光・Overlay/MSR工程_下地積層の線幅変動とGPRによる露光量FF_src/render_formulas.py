"""スライドに載せる数式を PNG 画像にする（matplotlib の mathtext。数式用フォントは STIX）。

画像は「指定したポイント数の文字サイズ」で描き、formulas/formulas.json にインチ単位の幅・高さを書き出す。
スライド側はその寸法のまま配置する（文字の大きさが本文とそろう）。
"""

import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from PIL import Image  # noqa: E402

OUTPUT_DIR = Path(__file__).resolve().with_name("formulas")
DPI = 300
PAD_INCH = 0.04
INK_COLOR = "#22223B"
WHITE_COLOR = "#FFFFFF"

plt.rcParams["mathtext.fontset"] = "stix"
plt.rcParams["font.family"] = "STIXGeneral"

# key: (数式, 文字サイズpt)
FORMULAS = {
    "cd_model": (r"$\mathrm{CD} = \mathrm{CD}_0 - \beta\,\ln\left(\dfrac{D \cdot A(\mathbf{x})}{D_0 \cdot A_0}\right)$", 18),
    "ff_dose": (r"$D = D_0 \exp\left(\dfrac{\widehat{\mathrm{CD}}(\mathbf{x}) - \mathrm{CD}_{\mathrm{target}}}{\beta}\right)$", 18),
    "phase": (r"$\delta = \dfrac{2\pi\, n\, d}{\lambda}$", 20),
    "mlr": (r"$\hat{y} = \beta_0 + \beta_1 x_1 + \beta_2 x_2 + \cdots + \beta_p x_p$", 18),
    "se_kernel": (r"$k(\mathbf{x}, \mathbf{x}') = \sigma_f^2 \exp\left( -\sum_{i=1}^{p} \dfrac{(x_i - x_i')^2}{2\ell_i^2} \right)$", 19),
    "se_product": (r"$= \sigma_f^2 \prod_{i=1}^{p} \exp\left( -\dfrac{(x_i - x_i')^2}{2\ell_i^2} \right)$", 19),
    "taylor": (r"$e^{-a\Delta_1^2}\, e^{-b\Delta_2^2} = 1 - a\Delta_1^2 - b\Delta_2^2 + ab\,\Delta_1^2 \Delta_2^2 + \cdots$", 17),
    "gpr_mean": (r"$\mu(\mathbf{x}_*) = m + \mathbf{k}_*^{\top} (K + \sigma_n^2 I)^{-1} (\mathbf{y} - m)$", 18),
    "gpr_far": (r"$\mathbf{k}_* \to \mathbf{0}\ \ \Rightarrow\ \ \mu(\mathbf{x}_*) \to m,\ \ \sigma^2(\mathbf{x}_*) \to \sigma_f^2$", 18),
    "sobol_decomp": (r"$V(Y) = \sum_i V_i + \sum_{i<j} V_{ij} + \cdots + V_{12\cdots p}$", 19),
    "sobol_first": (r"$S_i = \dfrac{V\left[\,E(Y \mid X_i)\,\right]}{V(Y)}$", 19),
    "sobol_total": (r"$S_{Ti} = 1 - \dfrac{V\left[\,E(Y \mid X_{\sim i})\,\right]}{V(Y)}$", 19),
    "shap_sum": (r"$f(\mathbf{x}) = \phi_0 + \phi_1 + \phi_2 + \cdots + \phi_p$", 20),
    "shap_def": (r"$\phi_i = \sum_{S \subseteq F \setminus \{i\}} \dfrac{|S|!\,(p-|S|-1)!}{p!} \left[ v(S \cup \{i\}) - v(S) \right]$", 17),
    "shap_inter": (r"$\phi_i = \phi_{ii} + \sum_{j \neq i} \phi_{ij}$", 20),
}
# 濃紺の背景に載せる白い版
WHITE_VARIANTS = {"ff_dose"}


def render(key, tex, size_pt, color):
    fig = plt.figure(figsize=(0.01, 0.01))
    fig.text(0, 0, tex, fontsize=size_pt, color=color)
    path = OUTPUT_DIR / f"{key}.png"
    fig.savefig(path, dpi=DPI, transparent=True, bbox_inches="tight", pad_inches=PAD_INCH)
    plt.close(fig)
    with Image.open(path) as image:
        width_px, height_px = image.size
    return {"file": path.name, "w": round(width_px / DPI, 3), "h": round(height_px / DPI, 3)}


def main():
    OUTPUT_DIR.mkdir(exist_ok=True)
    sizes = {}
    for key, (tex, size_pt) in FORMULAS.items():
        sizes[key] = render(key, tex, size_pt, INK_COLOR)
        if key in WHITE_VARIANTS:
            sizes[f"{key}_white"] = render(f"{key}_white", tex, size_pt, WHITE_COLOR)
    (OUTPUT_DIR / "formulas.json").write_text(json.dumps(sizes, indent=2), encoding="utf-8")
    for key, info in sizes.items():
        print(f"{key:14s} {info['w']:.2f} x {info['h']:.2f} in")


if __name__ == "__main__":
    main()
