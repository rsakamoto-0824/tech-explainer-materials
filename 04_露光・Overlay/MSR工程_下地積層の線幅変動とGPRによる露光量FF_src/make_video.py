"""スライドに埋め込む25秒の動画（音声なし）: 積層の各界面で反射した光と入射光が重なって合成波（定在波）をつくり、
下地（SiN）の膜厚・屈折率が変わると合成波が変わってホール径（レジストが抜けた部分の幅）が変わる様子。

見た目は暗い背景に光る波を描く映像風。thinfilm.py の特性行列法で計算するが、波長は KrF の 248 nm（ユーザー提示）とし、
その波長での屈折率（SiN 以外は仮定値）に置き換える。資料の解析（thinfilm.py・demo_analysis.py）の条件は変えない。
左: 積層の断面（レジストは底部だけ）。入射光、反射①〜④、合成した反射光を別々の波で描き、
    反射①〜④は「その界面まで届いて戻った光」（層の中の往復も含む）として、足すと合成した反射光に一致させる。
    背景に入射光と反射光が重なった光の強さ（定在波）を光の帯で描く。
右上: 反射光の足し合わせ（矢印＝強さと位相）。右下: ホールパターンの断面とホール径（狙い 300 nm）。

出力: media/underlayer_interference.mp4 と、表紙画像 media/underlayer_interference_cover.png
"""

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
from matplotlib.animation import FFMpegWriter  # noqa: E402
from matplotlib.colors import LinearSegmentedColormap  # noqa: E402
from matplotlib.patches import Polygon  # noqa: E402

import thinfilm as tf  # noqa: E402

# 動画だけの光学条件。波長 248 nm と SiN 屈折率 2.28 はユーザー提示、他はこの波長での仮定値
VIDEO_WAVELENGTH_NM = 248.0
VIDEO_RESIST_N = 1.76 - 0.005j
VIDEO_SILICON_N = 1.57 - 3.57j
VIDEO_OXIDE_N = 1.508  # NSG・熱酸化膜


def use_video_optics():
    """thinfilm の波長と屈折率を、この動画（このプロセスの中）だけ 248 nm 用に置き換える。"""
    tf.WAVELENGTH_NM = VIDEO_WAVELENGTH_NM
    tf.RESIST_N = VIDEO_RESIST_N
    tf.SILICON_N = VIDEO_SILICON_N
    tf.NOMINAL = dict(tf.NOMINAL, n_NSG=VIDEO_OXIDE_N, n_OX=VIDEO_OXIDE_N)
    tf.NOMINAL_BOTTOM_INTENSITY = tf.resist_fields(tf.NOMINAL)["bottom_intensity"]


use_video_optics()

BASE_DIR = Path(__file__).resolve().parent
OUT_DIR = BASE_DIR / "media"
VIDEO_PATH = OUT_DIR / "underlayer_interference.mp4"
COVER_PATH = OUT_DIR / "underlayer_interference_cover.png"

FPS = 30
WIDTH_PX, HEIGHT_PX = 1280, 720
BITRATE_KBPS = 1500

# 場面の区切り [秒]
T_INCIDENT = 0.8        # 入射光が下りはじめる
T_REFLECT = 2.4         # 反射①が現れる（以後 REFLECT_INTERVAL 秒おき）
T_COMBINE = 6.4         # 合成した反射光と定在波
T_THICKNESS = 10.6      # SiN膜厚を動かす
T_INDEX = 16.0          # SiN屈折率を動かす
T_SUMMARY = 21.4        # まとめ
T_END = 25.0
REFLECT_INTERVAL = 0.8
REVEAL_SEC = 0.8
INCIDENT_DESCENT_SEC = 1.2
STANDING_DELAY_SEC = 0.8
PATTERN_DELAY_SEC = 1.4
WAVE_CYCLES_PER_SEC = 0.8

SIN_T_SWING_NM = 8.0
SIN_N_SWING = 0.12

# 色（暗い背景に光る線）
BG_INNER, BG_OUTER = "#1A1D29", "#040509"
TEXT = "#E8EAF2"
TEXT_SUB = "#8A90A6"
INCIDENT_COLOR = "#9DB4FF"
COMPONENT_COLORS = ["#F2C46D", "#C38CFF", "#4FD8C8", "#6E9BFF"]  # 反射①〜④
TOTAL_COLOR = "#FFFFFF"
CD_COLOR = "#FFB59C"
LAYER_FACE = {"resist": "#141826", "NSG": "#22324A", "SiN": "#3A2C5C", "OX": "#24443F", "Si": "#3E434F"}
SIN_HIGHLIGHT = "#7B5CD6"
STANDING_CMAP = LinearSegmentedColormap.from_list("standing", ["#0A0C16", "#2A2470", "#6F84F0", "#F4F6FF"])

# 断面の配置（画面の座標 [px]、左下が原点）
FACE_LEFT, FACE_RIGHT = 70.0, 690.0
FACE_TOP, STACK_BOTTOM = 640.0, 100.0
DEPTH_DX, DEPTH_DY = 58.0, 32.0
RESIST_SHOWN_NM = 520.0
OX_DISPLAY_SCALE = 3.0         # 熱酸化膜は薄いので表示だけ厚くする
SIN_CHANGE_DISPLAY_SCALE = 3.0  # SiN膜厚の変化は見やすく誇張する
SI_SHOWN_NM = 50.0
LANE_X = {"incident": 140.0, "components": [255.0, 350.0, 445.0, 540.0], "total": 640.0}
WAVE_AMPLITUDE_PX = 30.0
AMPLITUDE_COMPRESS = 0.6  # 反射光の振幅は |r|^0.6 で圧縮して表示（小さい反射①も見えるように）

PHASOR_ORIGIN = (905.0, 495.0)
PHASOR_SCALE_PX = 175.0
PATTERN_CENTER_X, PATTERN_BASE_Y = 1118.0, 150.0
PATTERN_HALF_SPAN_PX = 142.0
PATTERN_NOMINAL_WIDTH_PX = 150.0  # 狙い 300 nm のホール径の表示幅
PATTERN_HEIGHT_PX = 90.0
PATTERN_TAPER_PX = 12.0
PATTERN_EXAGGERATION_PX_PER_NM = 3.0

plt.rcParams.update({"font.family": "Hiragino Sans"})

CAPTIONS = [
    (0.0, "露光の光はレジストを通り、下地の積層へ進む", ""),
    (T_REFLECT, "各界面で一部が反射し、複数の反射光がレジストへ戻る", "界面ごとに、強さと位相の違う反射光（反射①〜④）"),
    (T_COMBINE, "反射光の合成波と入射光が重なり、光の強弱の縞（定在波）ができる", "レジスト底部の光の量が、ホール径を決める"),
    (T_THICKNESS, "SiN膜厚が変わると、反射光の位相がずれて合成波が変わる", "→ 底部の光の量とホール径が変わる"),
    (T_INDEX, "SiN屈折率が変わると、反射の強さと位相が同時に変わる", "位相 2πnd/λ：膜厚と屈折率は掛け算で効く"),
    (T_SUMMARY, "下地の膜厚・屈折率 → 反射光 → 合成波 → ホール径", ""),
]


def smooth(value):
    """0〜1 をなめらかに（始まりと終わりをゆっくり）する。"""
    value = float(np.clip(value, 0.0, 1.0))
    return value * value * (3 - 2 * value)


def fade(time_sec, start, duration=0.6):
    return smooth((time_sec - start) / duration)


def sin_state(time_sec):
    """時刻から SiN の (膜厚, 屈折率) を返す。"""
    t_nom, n_nom = tf.NOMINAL["t_SiN"], tf.NOMINAL["n_SiN"]
    if T_THICKNESS <= time_sec < T_INDEX:
        u = (time_sec - T_THICKNESS) / (T_INDEX - T_THICKNESS)
        return t_nom + SIN_T_SWING_NM * np.sin(2 * np.pi * u), n_nom
    if T_INDEX <= time_sec < T_SUMMARY:
        u = (time_sec - T_INDEX) / (T_SUMMARY - T_INDEX)
        return t_nom, n_nom + SIN_N_SWING * np.sin(2 * np.pi * u)
    return t_nom, n_nom


def stack_reflection(indices, layers):
    """indices[0] の媒質から見た、積層（最後の媒質は半無限）の反射係数。下から順に足し上げる。"""
    reflection = tf.fresnel(indices[-2], indices[-1])
    for j in range(len(indices) - 3, -1, -1):
        n_layer, d_layer = layers[j]
        phase = np.exp(-2j * 2 * np.pi * n_layer * d_layer / tf.WAVELENGTH_NM)
        r_j = tf.fresnel(indices[j], indices[j + 1])
        reflection = (r_j + reflection * phase) / (1 + r_j * reflection * phase)
    return reflection


def reflection_parts(params):
    """反射①〜④を「界面 j まで届いて戻った光」（層の中の往復を含む）に分ける。

    界面 j より下を無いもの（半無限）としたときの反射から、界面 j−1 までのときの反射を引く。
    4つを足すと、特性行列法で求めた下地全体の反射（合成した反射光）にちょうど一致する。
    """
    layers = tf.underlayer_stack(params)
    indices = [tf.RESIST_N] + [n for n, _ in layers] + [tf.SILICON_N]
    cumulative = [0j] + [stack_reflection(indices[:j + 2], layers[:j]) for j in range(len(indices) - 1)]
    return {"components": np.diff(np.array(cumulative)), "total": tf.resist_fields(params)["r_bottom"]}


def glow_line(ax, x, y, color, width=1.6, alpha=1.0, zorder=5):
    """光って見える線（太く薄い線を重ねる）。"""
    if alpha <= 0:
        return
    for scale, a in ((7.0, 0.05), (3.5, 0.13), (1.0, 1.0)):
        ax.plot(x, y, color=color, lw=width * scale, alpha=alpha * a, solid_capstyle="round", zorder=zorder)


def glow_arrow(ax, start, end, color, width=2.2, alpha=1.0, zorder=6):
    if alpha <= 0 or abs(end[0] - start[0]) + abs(end[1] - start[1]) < 1.0:
        return
    glow_line(ax, [start[0], end[0]], [start[1], end[1]], color, width=width * 0.6, alpha=alpha * 0.6, zorder=zorder)
    ax.annotate("", xy=end, xytext=start, zorder=zorder,
                arrowprops={"arrowstyle": "-|>", "color": color, "lw": width, "alpha": alpha,
                            "mutation_scale": 13, "shrinkA": 0, "shrinkB": 0})


def background_image():
    yy, xx = np.mgrid[0:HEIGHT_PX, 0:WIDTH_PX]
    dist = np.hypot((xx - WIDTH_PX * 0.42) / WIDTH_PX, (yy - HEIGHT_PX * 0.55) / HEIGHT_PX)
    weight = np.clip(dist / 0.75, 0, 1)[..., None]
    inner = np.array(matplotlib.colors.to_rgb(BG_INNER))
    outer = np.array(matplotlib.colors.to_rgb(BG_OUTER))
    return inner * (1 - weight) + outer * weight


def layer_geometry(t_sin):
    """各層の表示上の (名前, 上端y, 下端y) と、レジスト底のy・nm→px の倍率を返す。"""
    displayed_nm = (RESIST_SHOWN_NM + tf.NOMINAL["t_NSG"] + tf.NOMINAL["t_SiN"]
                    + tf.NOMINAL["t_OX"] * OX_DISPLAY_SCALE + SI_SHOWN_NM)
    px_per_nm = (FACE_TOP - STACK_BOTTOM) / displayed_nm
    sin_display_nm = tf.NOMINAL["t_SiN"] + (t_sin - tf.NOMINAL["t_SiN"]) * SIN_CHANGE_DISPLAY_SCALE
    resist_bottom = FACE_TOP - RESIST_SHOWN_NM * px_per_nm
    layers = []
    y = resist_bottom
    for name, nm in (("NSG", tf.NOMINAL["t_NSG"]), ("SiN", sin_display_nm), ("OX", tf.NOMINAL["t_OX"] * OX_DISPLAY_SCALE)):
        layers.append((name, y, y - nm * px_per_nm))
        y -= nm * px_per_nm
    layers.append(("Si", y, STACK_BOTTOM - 10.0))
    return layers, resist_bottom, px_per_nm


def slab(ax, top, bottom, face_color, edge_alpha=0.35, face_alpha=1.0, zorder=1):
    """前面と右側面・上面のある板（斜め上から見た断面）。"""
    front = [(FACE_LEFT, bottom), (FACE_RIGHT, bottom), (FACE_RIGHT, top), (FACE_LEFT, top)]
    side = [(FACE_RIGHT, bottom), (FACE_RIGHT + DEPTH_DX, bottom + DEPTH_DY),
            (FACE_RIGHT + DEPTH_DX, top + DEPTH_DY), (FACE_RIGHT, top)]
    side_color = np.array(matplotlib.colors.to_rgb(face_color)) * 0.7
    ax.add_patch(Polygon(side, closed=True, facecolor=side_color, edgecolor=(1, 1, 1, edge_alpha * 0.6), lw=0.6,
                         alpha=face_alpha, zorder=zorder))
    ax.add_patch(Polygon(front, closed=True, facecolor=face_color, edgecolor=(1, 1, 1, edge_alpha), lw=0.7,
                         alpha=face_alpha, zorder=zorder))


def draw_stack(ax, params, time_sec):
    layers, resist_bottom, px_per_nm = layer_geometry(params["t_SiN"])
    appear = fade(time_sec, 0.2, 1.2)
    varying_sin = T_THICKNESS <= time_sec < T_SUMMARY

    # レジスト（底部だけ）と上面
    slab(ax, FACE_TOP, resist_bottom, LAYER_FACE["resist"], face_alpha=appear, zorder=1)
    top_face = [(FACE_LEFT, FACE_TOP), (FACE_RIGHT, FACE_TOP), (FACE_RIGHT + DEPTH_DX, FACE_TOP + DEPTH_DY),
                (FACE_LEFT + DEPTH_DX, FACE_TOP + DEPTH_DY)]
    ax.add_patch(Polygon(top_face, closed=True, facecolor="#1E2333", edgecolor=(1, 1, 1, 0.25), lw=0.6,
                         alpha=appear, zorder=1))
    for name, top, bottom in layers:
        color = LAYER_FACE[name]
        if name == "SiN" and varying_sin:
            pulse = 0.5 + 0.5 * np.sin(2 * np.pi * 1.2 * time_sec)
            mix = 0.35 + 0.25 * pulse
            color = tuple(np.array(matplotlib.colors.to_rgb(color)) * (1 - mix)
                          + np.array(matplotlib.colors.to_rgb(SIN_HIGHLIGHT)) * mix)
        slab(ax, top, bottom, color, edge_alpha=0.6 if name == "SiN" and varying_sin else 0.35,
             face_alpha=appear, zorder=2)

    # 層の名前（右側面の外）
    label_x = FACE_RIGHT + DEPTH_DX + 12
    names = {"NSG": f"NSG  {params['t_NSG']:.0f} nm",
             "SiN": f"SiN  {params['t_SiN']:.1f} nm・n {params['n_SiN']:.3f}",
             "OX": "熱酸化膜  8 nm", "Si": "Si 基板"}
    for name, top, bottom in layers:
        y_mid = (top + max(bottom, STACK_BOTTOM - 10)) / 2 + DEPTH_DY / 2
        is_sin = name == "SiN"
        ax.text(label_x, y_mid, names[name], color=TEXT if is_sin else TEXT_SUB, fontsize=10.5 if is_sin else 9.5,
                va="center", ha="left", alpha=appear, weight="bold" if is_sin else "normal", zorder=8, linespacing=1.3)
    ax.text(label_x, (FACE_TOP + resist_bottom) / 2 + DEPTH_DY / 2, f"レジスト\n{tf.RESIST_THICKNESS_NM:.0f} nm\n（底部だけ表示）",
            color=TEXT_SUB, fontsize=9.5, va="center", ha="left", alpha=appear, zorder=8, linespacing=1.4)
    return layers, resist_bottom, px_per_nm


def draw_waves(ax, params, time_sec, layers, resist_bottom, px_per_nm):
    fields = tf.resist_fields(params)
    parts = reflection_parts(params)
    k = 2 * np.pi * tf.RESIST_N / tf.WAVELENGTH_NM
    z = np.linspace(tf.RESIST_THICKNESS_NM - RESIST_SHOWN_NM, tf.RESIST_THICKNESS_NM, 400)
    y = resist_bottom + (tf.RESIST_THICKNESS_NM - z) * px_per_nm
    forward_bottom = fields["forward"] * np.exp(-1j * k * tf.RESIST_THICKNESS_NM)
    down = fields["forward"] * np.exp(-1j * k * z) / abs(forward_bottom)
    rotation = np.exp(1j * 2 * np.pi * WAVE_CYCLES_PER_SEC * time_sec)

    def up(coefficient):
        return coefficient * forward_bottom * np.exp(1j * k * (z - tf.RESIST_THICKNESS_NM)) / abs(forward_bottom)

    def display_scale(coefficient):
        magnitude = abs(coefficient)
        return WAVE_AMPLITUDE_PX * magnitude ** AMPLITUDE_COMPRESS / max(magnitude, 1e-9)

    # 定在波（入射光と合成した反射光の重なり）を光の帯で描く
    standing_alpha = 0.6 * fade(time_sec, T_COMBINE + STANDING_DELAY_SEC, 1.0)
    if standing_alpha > 0:
        intensity = np.abs(down + up(parts["total"])) ** 2
        image = (intensity / (1 + 0.75) ** 2)[:, None]
        ax.imshow(image, extent=(FACE_LEFT, FACE_RIGHT, resist_bottom, FACE_TOP), origin="upper", cmap=STANDING_CMAP,
                  vmin=0, vmax=1, alpha=standing_alpha, aspect="auto", zorder=3, interpolation="bilinear")
        zone_top = resist_bottom + tf.BOTTOM_ZONE_NM * px_per_nm
        ax.plot([FACE_LEFT, FACE_RIGHT], [zone_top, zone_top], color=CD_COLOR, lw=0.9, ls=(0, (4, 3)),
                alpha=standing_alpha, zorder=7)
        ax.text(FACE_LEFT + 8, zone_top + 6, "レジスト底部：ここの光の量がホール径を決める", color=CD_COLOR,
                fontsize=9, alpha=standing_alpha, zorder=8)

    lane_dim = 1.0 - 0.1 * fade(time_sec, T_COMBINE + STANDING_DELAY_SEC, 1.0)

    # 入射光（上から下りてくる）
    front_y = FACE_TOP - (FACE_TOP - resist_bottom) * smooth((time_sec - T_INCIDENT) / INCIDENT_DESCENT_SEC)
    if time_sec >= T_INCIDENT:
        shown = y >= front_y
        x0 = LANE_X["incident"]
        glow_line(ax, x0 + WAVE_AMPLITUDE_PX * np.real(down * rotation)[shown], y[shown], INCIDENT_COLOR,
                  width=1.8, alpha=lane_dim)
        ax.text(x0, FACE_TOP + 8, "入射光 ↓", color=INCIDENT_COLOR, fontsize=10, ha="center", va="bottom",
                alpha=fade(time_sec, T_INCIDENT), zorder=8, weight="bold")

    # 反射①〜④（界面から上へ戻る）
    interface_y = [resist_bottom] + [bottom for _, _, bottom in layers[:3]]
    for j, (x0, color) in enumerate(zip(LANE_X["components"], COMPONENT_COLORS)):
        start = T_REFLECT + REFLECT_INTERVAL * j
        if time_sec < start:
            continue
        grow = smooth((time_sec - start) / REVEAL_SEC)
        y_iface = interface_y[j]
        # 界面から下地の中を通ってレジスト底まで
        rise_end = y_iface + (resist_bottom - y_iface) * min(1.0, grow * 3)
        glow_line(ax, [x0, x0], [y_iface, rise_end], color, width=1.3, alpha=lane_dim, zorder=6)
        ax.plot([x0], [y_iface], "o", color=color, ms=5, alpha=lane_dim, zorder=7)
        reach = resist_bottom + (FACE_TOP - resist_bottom) * grow
        shown = y <= reach
        coefficient = parts["components"][j]
        glow_line(ax, x0 + display_scale(coefficient) * np.real(up(coefficient) * rotation)[shown], y[shown], color,
                  width=1.5, alpha=lane_dim)
        ax.text(x0, FACE_TOP + 8, f"反射{'①②③④'[j]} ↑", color=color, fontsize=10, ha="center", va="bottom",
                alpha=fade(time_sec, start), zorder=8, weight="bold")

    # 合成した反射光
    if time_sec >= T_COMBINE:
        grow = smooth((time_sec - T_COMBINE) / REVEAL_SEC)
        shown = y <= resist_bottom + (FACE_TOP - resist_bottom) * grow
        coefficient = parts["total"]
        glow_line(ax, LANE_X["total"] + display_scale(coefficient) * np.real(up(coefficient) * rotation)[shown],
                  y[shown], TOTAL_COLOR, width=2.0)
        ax.text(LANE_X["total"], FACE_TOP + 8, "合成 ↑", color=TOTAL_COLOR, fontsize=10, ha="center", va="bottom",
                alpha=fade(time_sec, T_COMBINE), zorder=8, weight="bold")
    note_alpha = fade(time_sec, T_REFLECT)
    ax.text(FACE_LEFT + 8, STACK_BOTTOM - 4, "反射光の振幅は見やすさのため圧縮、SiN膜厚の変化は3倍に誇張して表示",
            color=TEXT_SUB, fontsize=8, alpha=0.8 * note_alpha, zorder=8)
    return parts


def draw_phasor(ax, parts, time_sec):
    panel_alpha = fade(time_sec, T_REFLECT, 0.8)
    if panel_alpha <= 0:
        return
    ox, oy = PHASOR_ORIGIN
    ax.text(ox - 40, 665, "反射光の足し合わせ", color=TEXT, fontsize=12, alpha=panel_alpha, weight="bold", zorder=8)
    ax.text(ox - 40, 645, "矢印の長さ＝強さ、向き＝位相", color=TEXT_SUB, fontsize=9, alpha=panel_alpha, zorder=8)
    ax.plot([ox - 30, ox + 260], [oy, oy], color="#2E3345", lw=0.8, zorder=4, alpha=panel_alpha)
    ax.plot([ox, ox], [oy - 70, oy + 130], color="#2E3345", lw=0.8, zorder=4, alpha=panel_alpha)
    vectors = [(c, color, T_REFLECT + REFLECT_INTERVAL * j)
               for j, (c, color) in enumerate(zip(parts["components"], COMPONENT_COLORS))]
    point = 0j
    for vector, color, start in vectors:
        a = fade(time_sec, start + 0.3)
        end = point + vector
        glow_arrow(ax, (ox + PHASOR_SCALE_PX * point.real, oy + PHASOR_SCALE_PX * point.imag),
                   (ox + PHASOR_SCALE_PX * end.real, oy + PHASOR_SCALE_PX * end.imag), color, width=1.8, alpha=a)
        point = end
    a = fade(time_sec, T_COMBINE)
    total = parts["total"]
    glow_arrow(ax, (ox, oy), (ox + PHASOR_SCALE_PX * total.real, oy + PHASOR_SCALE_PX * total.imag), TOTAL_COLOR,
               width=2.6, alpha=a, zorder=7)
    ax.text(ox - 40, 398, f"合成した反射光　強さ {abs(total):.2f}　位相 {np.degrees(np.angle(total)):+.0f}°",
            color=TOTAL_COLOR, fontsize=10.5, alpha=a, zorder=8)


def draw_pattern(ax, params, time_sec):
    """ホールパターンの断面。レジストが抜けた部分の幅（ホール径）を、底で測る。"""
    a = fade(time_sec, T_COMBINE + PATTERN_DELAY_SEC, 0.6)
    if a <= 0:
        return
    cd = tf.critical_dimension(params)
    dose = tf.relative_bottom_dose(params)
    cx, base = PATTERN_CENTER_X, PATTERN_BASE_Y
    span, height, taper = PATTERN_HALF_SPAN_PX, PATTERN_HEIGHT_PX, PATTERN_TAPER_PX
    ax.text(cx - span, 345, "ホールパターンの断面", color=TEXT, fontsize=12, alpha=a, weight="bold", zorder=8)
    ax.add_patch(Polygon([(cx - span, base - 20), (cx + span, base - 20), (cx + span, base), (cx - span, base)],
                         closed=True, facecolor="#2C3140", edgecolor=(1, 1, 1, 0.2), lw=0.6, alpha=a, zorder=4))
    width = PATTERN_NOMINAL_WIDTH_PX + (cd - tf.CD_NOMINAL_NM) * PATTERN_EXAGGERATION_PX_PER_NM
    for side in (-1, 1):  # 左右のレジスト（ホールの壁は上ほど開く）
        inner_bottom = cx + side * width / 2
        inner_top = cx + side * (width / 2 + taper)
        outer = cx + side * span
        ax.add_patch(Polygon([(inner_bottom, base), (outer, base), (outer, base + height), (inner_top, base + height)],
                             closed=True, facecolor="#C9CEDA", edgecolor="white", lw=1.0, alpha=0.92 * a, zorder=5))
    # 抜けた部分（光が当たって溶けた部分）をうっすら光らせる
    ax.add_patch(Polygon([(cx - width / 2, base), (cx + width / 2, base), (cx + width / 2 + taper, base + height),
                          (cx - width / 2 - taper, base + height)],
                         closed=True, facecolor=INCIDENT_COLOR, edgecolor="none", alpha=0.12 * a, zorder=4))
    nominal = PATTERN_NOMINAL_WIDTH_PX
    for side in (-1, 1):
        ax.plot([cx + side * nominal / 2, cx + side * (nominal / 2 + taper)], [base, base + height], color=TEXT_SUB,
                lw=0.9, ls=(0, (3, 3)), alpha=a, zorder=6)
    arrow_y = base + 14
    glow_arrow(ax, (cx, arrow_y), (cx - width / 2, arrow_y), CD_COLOR, width=1.4, alpha=a, zorder=7)
    glow_arrow(ax, (cx, arrow_y), (cx + width / 2, arrow_y), CD_COLOR, width=1.4, alpha=a, zorder=7)
    ax.text(cx, base + height + 50, f"ホール径  {cd:.1f} nm", color=CD_COLOR, fontsize=15, ha="center",
            alpha=a, weight="bold", zorder=8)
    ax.text(cx, base + height + 22, f"狙い {tf.CD_NOMINAL_NM:.0f} nm　底部の光の量 {dose:.3f}（公称＝1）", color=TEXT,
            fontsize=10, ha="center", alpha=a, zorder=8)
    ax.text(cx, base - 36, "破線＝公称のホール径　径の変化は誇張して表示", color=TEXT_SUB, fontsize=8.5, ha="center",
            alpha=a, zorder=8)


def draw_caption(ax, time_sec):
    current = [c for c in CAPTIONS if c[0] <= time_sec][-1]
    start, line1, line2 = current
    a = fade(time_sec, start + 0.1, 0.5) if start > 0 else fade(time_sec, 0.4, 0.8)
    ax.text(WIDTH_PX / 2, 50, line1, color=TEXT, fontsize=15, ha="center", va="center", alpha=a, zorder=9)
    if line2:
        ax.text(WIDTH_PX / 2, 22, line2, color=TEXT_SUB, fontsize=11, ha="center", va="center", alpha=a, zorder=9)


def draw_header(ax):
    ax.text(FACE_LEFT, 700, "下地の積層で反射した光と入射光の合成波", color=TEXT, fontsize=13, weight="bold", zorder=9)


def render_frame(ax, background, time_sec):
    ax.clear()
    ax.set_xlim(0, WIDTH_PX)
    ax.set_ylim(0, HEIGHT_PX)
    ax.axis("off")
    ax.imshow(background, extent=(0, WIDTH_PX, 0, HEIGHT_PX), origin="lower", zorder=0)
    t_sin, n_sin = sin_state(time_sec)
    params = dict(tf.NOMINAL, t_SiN=t_sin, n_SiN=n_sin)
    layers, resist_bottom, px_per_nm = draw_stack(ax, params, time_sec)
    parts = draw_waves(ax, params, time_sec, layers, resist_bottom, px_per_nm)
    draw_phasor(ax, parts, time_sec)
    draw_pattern(ax, params, time_sec)
    draw_caption(ax, time_sec)
    draw_header(ax)


def main():
    OUT_DIR.mkdir(exist_ok=True)
    fig = plt.figure(figsize=(WIDTH_PX / 100, HEIGHT_PX / 100), dpi=100)
    ax = fig.add_axes([0, 0, 1, 1])
    background = background_image()
    writer = FFMpegWriter(fps=FPS, bitrate=BITRATE_KBPS, codec="libx264",
                          extra_args=["-pix_fmt", "yuv420p", "-profile:v", "high", "-movflags", "+faststart"])
    n_frames = int(T_END * FPS)
    cover_frame = int((T_THICKNESS + 0.9) * FPS)
    with writer.saving(fig, str(VIDEO_PATH), dpi=100):
        for frame in range(n_frames):
            render_frame(ax, background, frame / FPS)
            writer.grab_frame()
            if frame == cover_frame:
                fig.savefig(COVER_PATH, dpi=100)
    print(f"{VIDEO_PATH} ({VIDEO_PATH.stat().st_size / 1e6:.1f} MB, {T_END:.1f} 秒)")


if __name__ == "__main__":
    main()
