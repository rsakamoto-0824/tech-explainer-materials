# MSR工程 ホール径ばらつき低減（GPRによる露光量FF）成果報告資料の生成元

`../MSR工程_線幅ばらつき低減_GPRによる露光量FF_成果報告.pptx`（本編16枚＋付録3枚、全スライドに発表者ノート付き、15分報告＋5分質疑向け）を作るためのファイル一式。

## 注意

- **結果の数値はすべて合成データによるデモ値**。各結果スライドの「デモ値（合成データ）→ 実績値に差し替え」の札を目印に、実績値へ差し替えて使う。
- パターンはホールで、計測対象はレジストが抜けた部分の幅（ホール径、狙い 300 nm）。資料では「線幅」ではなく「ホール径」と書く（ファイル名は従来のまま）。
- 膜厚の公称値（NSG 70 nm・SiN 63 nm・熱酸化膜 8 nm・レジスト 4250 nm）、SiN の屈折率（通常 2.28 程度）、ホール径の狙い（300 nm）はユーザー提示の値。露光波長（i線 365 nm）、SiN 以外の屈折率、ばらつき、露光量感度（β = 60 nm）、下地で説明できないばらつき（0.4 nm）は仮定値。
- ホール径に最も効く因子は SiN 膜で、膜厚と屈折率の両方が変動する（ユーザー提示）。デモではこれに合わせて SiN のばらつきを大きく設定している（Sobol 一次効果：SiN膜厚 約0.74、SiN屈折率 約0.15、NSG膜厚 約0.09）。
- SiN の屈折率 2.28 では、工程ばらつきの範囲でのホール径の曲がりが小さく、GPR と重回帰の差はデモでは約13%（RMSE 0.76 → 0.66 nm）にとどまる。
- 文字は Meiryo UI（Windows のフォント）。Mac では別のフォントで表示されるため、文字幅は実機と少し違う。

## 資料の構成

| スライド | 内容 |
|---|---|
| 1〜2 | 表紙、結論（3つの成果） |
| 3〜5 | 背景（下地積層）、メカニズム（埋め込み動画 25秒・音声なし、KrF 248 nm：界面の反射光と入射光の合成波）、モデルへの3つの要件 |
| 6〜9 | 露光量FFの流れ、候補モデルの比較、GPRが交互作用を扱える理由、外挿での安定性 |
| 10〜11 | 結果①予測精度、結果②ホール径ばらつき |
| 12〜15 | Sobol感度解析とは、SHAPとは、結果③交互作用の評価、結果④SHAP依存とリソシミュの一致 |
| 16 | まとめと今後 |
| 17〜19 | 付録：想定質問と回答（2枚）、計算条件 |

## ファイル

| ファイル | 役割 |
|---|---|
| `thinfilm.py` | 特性行列法による薄膜干渉モデル（レジスト底部の光の量 → ホール径。光が多いほど広がる） |
| `demo_analysis.py` | 合成データで重回帰と GPR を比較し、FF・外挿・Sobol・SHAP（厳密計算）を計算。`figures/` と `demo_results.json` を出力 |
| `make_video.py` | 埋め込み動画 `media/underlayer_interference.mp4`（1280×720、30fps、25秒、音声なし。動画だけ波長 KrF 248 nm（ユーザー提示）とその波長での屈折率で計算し、反射①〜④は層の中の往復を含めて足すと合成光に一致させる。反射①〜④と合成波・定在波、SiN膜厚と屈折率の変化によるホール径の変化）と表紙画像 |
| `render_formulas.py` | 数式の PNG（`formulas/`） |
| `build_deck.js` | pptxgenjs でスライドを組み立てる |
| `postprocess.py` / `check_deck.py` | フォント指定・ノートマスターの正規化と機械検査（計測点の最適配置資料から流用） |

## 作り直す手順

Python に numpy・scipy・matplotlib・scikit-learn・Pillow、Node.js に pptxgenjs 4.0.1、ffmpeg が入っている前提。このフォルダで実行する。

```bash
python3 demo_analysis.py
python3 make_video.py
python3 render_formulas.py
NODE_PATH="$(npm root -g)" node build_deck.js deck_raw.pptx
python3 postprocess.py deck_raw.pptx deck.building.pptx
python3 check_deck.py deck.building.pptx 19
```

確認後、`deck.building.pptx` を親フォルダの正本の名前に置き換える（PowerPoint で開いていないことを確認してから）。
