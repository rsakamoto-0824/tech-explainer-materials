"""compare_lucas.py — LUCAS（tools/check_lucas.m の出力）と Python 版（factor_gp.py）の推定値・ハイパーパラメータを比べる。
実行: python tools/compare_lucas.py   （先に make_data.py と check_lucas.m を実行しておく）
"""
import json
import pathlib

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
text = (ROOT / "js" / "fgp-data.js").read_text()
data = json.loads(text[text.index("{"):text.rindex("}") + 1])
import sys
sys.path.insert(0, str(ROOT / "tools"))
import make_data as M  # noqa: E402

x = np.array(data["x"]); scan = np.array(data["scan"]); mark = np.array(data["mark"])
worst = 0.0
for name, scenario in data["scenarios"].items():
    y = np.array(scenario["y"])
    for mode, info in scenario["fits"].items():
        lucas = np.loadtxt(ROOT / "data" / f"lucas_{name}_{mode}.csv", delimiter=",")
        _, result = M.run(mode, x, scan, mark, y, np.array(info["logParams"]))
        diff = np.max(np.abs(lucas - result["prediction"]))
        worst = max(worst, diff)
        print(f"{name} {mode:13s} 推定値の差の最大 {diff:.2e} nm")
print(f"全体の最大 {worst:.2e} nm")
