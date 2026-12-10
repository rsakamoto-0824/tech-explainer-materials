"""スライドに埋め込む短い動画: 下地の膜厚が変わると反射光の位相・強度が変わり、線幅が変わる様子。

前半は NSG 膜厚、後半は SiN 膜厚を動かす。左に断面と光の波、右上に下地からの反射（位相と強度）、
右下にリソシミュの線幅を描く。thinfilm.py と同じ物理モデル（デモ用の仮定値）で計算する。

出力: media/underlayer_interference.mp4 と、動画の表紙画像 media/underlayer_interference_cover.png
"""

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
from matplotlib.animation import FFMpegWriter  # noqa: E402
from matplotlib.patches import FancyArrowPatch, Rectangle  # noqa: E402

import thinfilm as tf  # noqa: E402

BASE_DIR = Path(__file__).resolve().parent
OUT_DIR = BASE_DIR / "media"
VIDEO_PATH = OUT_DIR / "underlayer_interference.mp4"
COVER_PATH = OUT_DIR / "underlayer_interference_cover.png"

FPS = 24
FIG_SIZE_INCH = (12.8, 7.2)
VIDEO_DPI = 100  # 1280 x 720
BITRATE_KBPS = 1800

# 場面の秒数
INTRO_SEC = 1.5
NSG_SWEEP_SEC = 8.0
SIN_SWEEP_SEC = 7.5
OUTRO_SEC = 3.0
WAVE_SPEED = 1.2  # 波が流れる速さ（1秒あたりの周期数）

NSG_RANGE = (tf.NOMINAL["t_NSG"] - 18, tf.NOMINAL["t_NSG"] + 18)
SIN_RANGE = (tf.NOMINAL["t_SiN"] - 6, tf.NOMINAL["t_SiN"] + 6)
NSG_DURING_SIN = tf.NOMINAL["t_NSG"] + 10

NAVY = "#22223B"
SUB = "#4A4E69"
MUTED = "#6C6F7F"
GRID = "#DADDE6"
TEAL = "#2A9D8F"
CORAL = "#E76F51"
PURPLE = "#8D6A9F"
GOLD = "#E9C46A"
LAYER_COLORS = {"レジスト": "#F6E7C1", "NSG": "#CFE8F3", "SiN": "#D9CBE6", "熱酸化膜": "#E3F1E6", "Si基板": "#B8BCC8"}
OX_DISPLAY_SCALE = 3.0  # 熱酸化膜は薄いので表示だけ厚くする
RESIST_SHOWN_NM = 650.0  # レジストは厚いので底部だけ描く

plt.rcParams.update({"font.family": "Hiragino Sans", "font.size": 13})


def state_at(time_sec):
    """時刻から (NSG膜厚, SiN膜厚, 場面) を返す。"""
    t1 = INTRO_SEC
    t2 = t1 + NSG_SWEEP_SEC
    t3 = t2 + SIN_SWEEP_SEC
    nominal_nsg, nominal_sin = tf.NOMINAL["t_NSG"], tf.NOMINAL["t_SiN"]
    if time_sec < t1:
        return nominal_nsg, nominal_sin, "intro"
    if time_sec < t2:
        u = (time_sec - t1) / NSG_SWEEP_SEC
        # 公称 → 厚い側 → 薄い側 → 公称 の順に動かす
        offset = np.sin(2 * np.pi * u) * (NSG_RANGE[1] - nominal_nsg)
        return nominal_nsg + offset, nominal_sin, "nsg"
    if time_sec < t3:
        u = (time_sec - t2) / SIN_SWEEP_SEC
        blend = min(1.0, u / 0.12)
        nsg = nominal_nsg + (NSG_DURING_SIN - nominal_nsg) * blend
        offset = np.sin(2 * np.pi * u) * (SIN_RANGE[1] - nominal_sin)
        return nsg, nominal_sin + offset, "sin"
    return NSG_DURING_SIN, nominal_sin, "outro"


def params_for(t_nsg, t_sin):
    return dict(tf.NOMINAL, t_NSG=t_nsg, t_SiN=t_sin)


def resist_amplitudes(params):
    """レジスト上端（レジスト内）での行きの光・戻りの光の複素振幅。"""
    fields = tf.resist_fields(params)
    return fields["forward"], fields["backward"], fields


CAPTIONS = {
    "intro": ("下地積層で光が反射し、レジスト底部で「行きの光」と「戻りの光」が重なる",
              "戻りの光の位相と強度で、レジスト底部が受け取る光の量（＝線幅）が決まる"),
    "nsg": ("NSG膜厚が変わると、下地で反射して戻る光の「位相」が回る",
            "底部での強め合い・弱め合いが変わり、線幅が非線形に変わる"),
    "sin": ("SiN膜厚が変わると、戻りの光の位相と強度の「回り方」そのものが変わる",
            "→ NSG膜厚の効き方がSiN膜厚によって変わる（交互作用）"),
    "outro": ("線幅 ＝ 下地の膜厚・屈折率の、なめらかな非線形関数",
              "→ 無限回微分可能なカーネル（指数2乗）のGPRで予測し、露光量をFFする"),
}


def build_figure():
    fig = plt.figure(figsize=FIG_SIZE_INCH, dpi=VIDEO_DPI, facecolor="white")
    ax_stack = fig.add_axes([0.03, 0.17, 0.42, 0.72])
    ax_phasor = fig.add_axes([0.53, 0.52, 0.20, 0.36])
    ax_cd = fig.add_axes([0.56, 0.235, 0.40, 0.215])
    ax_absorb = fig.add_axes([0.83, 0.535, 0.13, 0.31])
    ax_caption = fig.add_axes([0.0, 0.0, 1.0, 0.13])
    ax_caption.axis("off")
    fig.text(0.03, 0.94, "下地積層による反射光の位相・強度の変化と線幅", fontsize=20, color=NAVY, weight="bold")
    return fig, ax_stack, ax_phasor, ax_cd, ax_absorb, ax_caption


def draw_stack(ax, params, time_sec):
    """断面図。レジストは底部 RESIST_SHOWN_NM だけ描き、上部は省略記号で示す。"""
    ax.clear()
    ax.set_xlim(-0.15, 1.75)
    layers = [
        ("レジスト", RESIST_SHOWN_NM),
        ("NSG", params["t_NSG"]),
        ("SiN", params["t_SiN"]),
        ("熱酸化膜", params["t_OX"] * OX_DISPLAY_SCALE),
        ("Si基板", 90.0),
    ]
    total = sum(d for _, d in layers)
    ax.set_ylim(total + 10, -200)
    ax.axis("off")
    top = 0.0
    for name, thickness in layers:
        ax.add_patch(Rectangle((0, top), 1.0, thickness, facecolor=LAYER_COLORS[name], edgecolor="white", lw=1.5))
        if name == "レジスト":
            label = f"レジスト\n{tf.RESIST_THICKNESS_NM:.0f} nm\n（上部は省略）"
            y_label = top + 120
        else:
            shown = thickness / (OX_DISPLAY_SCALE if name == "熱酸化膜" else 1)
            label = name if name == "Si基板" else f"{name}  {shown:.0f} nm"
            y_label = top + thickness / 2
        ax.text(0.03, y_label, label, va="center", ha="left", fontsize=12 if name != "熱酸化膜" else 10, color=NAVY,
                weight="bold" if name in ("NSG", "SiN") else "normal")
        top += thickness
    # 省略の波線（レジスト上部）
    xs = np.linspace(0, 1.0, 60)
    ax.plot(xs, 8 * np.sin(xs * 40), color="white", lw=6)
    ax.plot(xs, 8 * np.sin(xs * 40), color=MUTED, lw=1)

    forward, backward, fields = resist_amplitudes(params)
    k = 2 * np.pi * tf.RESIST_N / tf.WAVELENGTH_NM
    depth = np.linspace(tf.RESIST_THICKNESS_NM - RESIST_SHOWN_NM, tf.RESIST_THICKNESS_NM, 600)
    y_plot = depth - (tf.RESIST_THICKNESS_NM - RESIST_SHOWN_NM)
    phase_t = 2 * np.pi * WAVE_SPEED * time_sec
    scale_amp = 0.11 / abs(forward * np.exp(-1j * k * depth[-1]))  # 底部の行きの光を基準に表示
    wave_down = np.real(forward * np.exp(1j * (phase_t - k * depth))) * scale_amp
    wave_up = np.real(backward * np.exp(1j * (phase_t + k * depth))) * scale_amp
    ax.plot(0.42 + wave_down, y_plot, color=TEAL, lw=2.0)
    ax.plot(0.78 + wave_up, y_plot, color=CORAL, lw=2.0)
    ax.text(0.42, -40, "行きの光", ha="center", va="bottom", color=TEAL, fontsize=12, weight="bold")
    ax.text(0.78, -40, "戻りの光", ha="center", va="bottom", color=CORAL, fontsize=12, weight="bold")
    ax.add_patch(FancyArrowPatch((0.42, -190), (0.42, -88), arrowstyle="-|>", mutation_scale=22, color=TEAL, lw=2.5))
    ax.add_patch(FancyArrowPatch((0.78, -88), (0.78, -190), arrowstyle="-|>", mutation_scale=22, color=CORAL,
                                 lw=1.0 + 3.0 * abs(fields["r_bottom"])))
    ax.text(0.60, -195, "露光光（i線 365 nm を仮定）", ha="center", va="bottom", fontsize=11, color=SUB)

    # レジスト底部の光の強さ（定在波）と、線幅を決める底部の帯
    intensity = np.abs(forward * np.exp(-1j * k * depth) + backward * np.exp(1j * k * depth)) ** 2 * scale_amp ** 2 / 0.11 ** 2
    ax.fill_betweenx(y_plot, 1.08, 1.08 + 0.16 * intensity, color=GOLD, alpha=0.8, lw=0)
    ax.plot([1.08, 1.08], [0, RESIST_SHOWN_NM], color=MUTED, lw=0.8)
    zone_top = RESIST_SHOWN_NM - tf.BOTTOM_ZONE_NM
    ax.add_patch(Rectangle((1.08, zone_top), 0.62, tf.BOTTOM_ZONE_NM, facecolor="none", edgecolor=CORAL, lw=1.8))
    ax.text(1.40, zone_top - 12, "底部の光の量\n→ 線幅を決める", ha="center", va="bottom", fontsize=10.5, color=CORAL,
            bbox={"facecolor": "white", "edgecolor": "none", "alpha": 0.85, "pad": 2})
    ax.text(1.36, -40, "レジスト内の\n光の強さ", ha="center", va="bottom", fontsize=11, color=SUB)


def draw_phasor(ax, params, trail):
    ax.clear()
    theta = np.linspace(0, 2 * np.pi, 200)
    ax.plot(np.cos(theta), np.sin(theta), color=GRID, lw=1)
    ax.axhline(0, color=GRID, lw=0.8)
    ax.axvline(0, color=GRID, lw=0.8)
    if trail is not None:
        ax.plot(trail.real, trail.imag, color=MUTED, lw=1.2, ls="--")
    r_b = tf.resist_fields(params)["r_bottom"]
    ax.annotate("", xy=(r_b.real, r_b.imag), xytext=(0, 0),
                arrowprops={"arrowstyle": "-|>", "color": CORAL, "lw": 2.6, "mutation_scale": 18})
    ax.plot([r_b.real], [r_b.imag], "o", color=CORAL, ms=7)
    ax.set_xlim(-1.15, 1.15)
    ax.set_ylim(-1.15, 1.15)
    ax.set_aspect("equal")
    ax.set_xticks([])
    ax.set_yticks([])
    for spine in ax.spines.values():
        spine.set_visible(False)
    ax.set_title("下地からの反射（矢印）", fontsize=13, color=NAVY)
    ax.text(0, -1.42, f"強さ {abs(r_b):.2f}　位相 {np.degrees(np.angle(r_b)):+.0f}°", ha="center",
            fontsize=12, color=CORAL)


def draw_absorb(ax, params):
    ax.clear()
    absorbed = tf.relative_bottom_dose(params)
    ax.bar([0], [absorbed], color=GOLD, width=0.6)
    ax.axhline(1.0, color=NAVY, lw=1, ls="--")
    ax.set_ylim(0.6, 1.4)
    ax.set_xlim(-0.6, 0.6)
    ax.set_xticks([])
    ax.set_title("レジスト底部の\n光の量（公称比）", fontsize=13, color=NAVY)
    ax.text(0, absorbed + 0.02, f"{absorbed:.2f}", ha="center", va="bottom", fontsize=13, color=NAVY)
    for spine in ("top", "right"):
        ax.spines[spine].set_visible(False)


def draw_cd(ax, params, stage, curves):
    ax.clear()
    for label, (x, y, color) in curves.items():
        ax.plot(x, y, color=color, lw=2.0, label=label)
    cd = tf.critical_dimension(params)
    if stage == "sin":
        x_now = params["t_SiN"]
        ax.set_xlabel("SiN膜厚 [nm]", fontsize=12)
    else:
        x_now = params["t_NSG"]
        ax.set_xlabel("NSG膜厚 [nm]", fontsize=12)
    ax.plot([x_now], [cd], "o", color=CORAL, ms=10, zorder=5)
    ax.set_ylabel("線幅 [nm]", fontsize=12)
    all_y = np.concatenate([c[1] for c in curves.values()])
    ax.set_ylim(min(all_y.min(), cd) - 4, max(all_y.max(), cd) + 8)
    ax.grid(color=GRID, lw=0.6)
    for spine in ("top", "right"):
        ax.spines[spine].set_visible(False)
    ax.text(0.99, 0.95, f"線幅 {cd:.1f} nm", transform=ax.transAxes, ha="right", va="top", fontsize=14,
            color=CORAL, weight="bold")
    if len(curves) > 1:
        ax.legend(frameon=False, fontsize=10, loc="upper left")


def nsg_curve(t_sin, color, label):
    x = np.linspace(*NSG_RANGE, 120)
    return label, (x, np.array([tf.critical_dimension(params_for(t, t_sin)) for t in x]), color)


def sin_curve():
    x = np.linspace(*SIN_RANGE, 120)
    return "NSG膜厚を固定", (x, np.array([tf.critical_dimension(params_for(NSG_DURING_SIN, s)) for s in x]), NAVY)


def nsg_trail(t_sin):
    x = np.linspace(*NSG_RANGE, 120)
    return np.array([tf.resist_fields(params_for(t, t_sin))["r_bottom"] for t in x])


def main():
    OUT_DIR.mkdir(exist_ok=True)
    fig, ax_stack, ax_phasor, ax_cd, ax_absorb, ax_caption = build_figure()
    total_sec = INTRO_SEC + NSG_SWEEP_SEC + SIN_SWEEP_SEC + OUTRO_SEC
    n_frames = int(total_sec * FPS)

    nsg_curves = dict([nsg_curve(tf.NOMINAL["t_SiN"], NAVY, "SiN 公称")])
    sin_curves = dict([sin_curve()])
    outro_curves = dict([
        nsg_curve(SIN_RANGE[0], TEAL, f"SiN {SIN_RANGE[0]:.0f} nm"),
        nsg_curve(tf.NOMINAL["t_SiN"], NAVY, "SiN 公称"),
        nsg_curve(SIN_RANGE[1], CORAL, f"SiN {SIN_RANGE[1]:.0f} nm"),
    ])

    writer = FFMpegWriter(fps=FPS, bitrate=BITRATE_KBPS, codec="libx264",
                          extra_args=["-pix_fmt", "yuv420p", "-profile:v", "high", "-movflags", "+faststart"])
    cover_time = INTRO_SEC + NSG_SWEEP_SEC * 0.2
    with writer.saving(fig, str(VIDEO_PATH), dpi=VIDEO_DPI):
        for frame in range(n_frames):
            time_sec = frame / FPS
            t_nsg, t_sin, stage = state_at(time_sec)
            params = params_for(t_nsg, t_sin)
            draw_stack(ax_stack, params, time_sec)
            trail = nsg_trail(t_sin) if stage in ("nsg", "sin", "outro") else None
            draw_phasor(ax_phasor, params, trail)
            draw_absorb(ax_absorb, params)
            curves = {"nsg": nsg_curves, "intro": nsg_curves, "sin": sin_curves, "outro": outro_curves}[stage]
            draw_cd(ax_cd, params, stage, curves)
            ax_caption.clear()
            ax_caption.axis("off")
            ax_caption.add_patch(Rectangle((0, 0), 1, 1, transform=ax_caption.transAxes, color=NAVY))
            line1, line2 = CAPTIONS[stage]
            ax_caption.text(0.03, 0.64, line1, color="white", fontsize=17, va="center", weight="bold")
            ax_caption.text(0.03, 0.26, line2, color="#D9DBEA", fontsize=14, va="center")
            ax_caption.text(0.98, 0.26, "物理モデルによる模式（仮定値）", color="#A9ACC6", fontsize=10, va="center", ha="right")
            writer.grab_frame()
            if abs(time_sec - cover_time) < 0.5 / FPS:
                fig.savefig(COVER_PATH, dpi=VIDEO_DPI, facecolor="white")
    print(f"{VIDEO_PATH} ({VIDEO_PATH.stat().st_size / 1e6:.1f} MB, {total_sec:.1f} 秒)")


if __name__ == "__main__":
    main()
