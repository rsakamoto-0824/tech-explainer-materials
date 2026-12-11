# SHAP：理論と図解

**Governing idea.** SHAP は、1件の予測を「平均からのずれ」として入力ごとの寄与に分け、その合計は予測と平均の差にぴったり一致する。

**Audience and occasion.** 露光・計測の技術者（数式は読めるが SHAP は初めて）。Sobol の1枚と並べて、式と図を見比べながら SHAP の定義と性質を確かめる。

## Narrative spine

1枚を4つの段（Shapley 値の定義・加法性・交互作用の分け方・計算方法）に分け、各段の左に式、右にその式を絵にした図を置く。例は Sobol の資料と同じ Ishigami 関数の1点 x = (π/2, π/2, π)。計算の条件と注意点は開閉パネルに置き、結論は表に出す。

## Run record

- 2つの質問への答え：長さは1枚、左右に理論と図解を並べる（ユーザーの依頼「SHAP も同じ要領で」）。合わせる資料は `../共通の内容.md`。
- ゲート：比較作業の続きとして止めずに進めた（スキルの既定は確認あり）。仕様書は既定どおり書いた。

## Selections

| Layer | This deck uses | Catalogue |
| :--- | :--- | :--- |
| Archetypes | A-09 | DESIGN-SYSTEM §3.2 |
| Disclosure | 計算の条件と使う前の注意点（condition）。結論は表に出したまま | DESIGN-SYSTEM §5.3 |
| Motion | シェルの入場（rise）だけ | DESIGN-SYSTEM §5.2 |
| Visuals | 重みの帯、滝グラフ、寄与の内訳の横棒、部分集合の数の横棒（すべて SVG） | DESIGN-SYSTEM §4 |

## Quality bar — additions only

none

## Sources and the figure ledger

Sources were read from the parent folder `SHAP_1枚解説_スキル比較/`.

| Slug | Source | What it carries |
| :--- | :--- | :--- |
| 共通の内容 | 共通の内容（SHAP の比較用の原稿） | 4つの段の式・図・Ishigami 関数の SHAP 値（_src/shap_ishigami.py、2026-12-11） |

| Figure | Value | Origin | Used on |
| :--- | :--- | :--- | :--- |
| 平均 E[f(X)] | 3.5 | 共通の内容 | 1 |
| 予測 f(x) | 17.7409 | 共通の内容 | 1 |
| x₁ の SHAP 値 | 6.8445 | 共通の内容 | 1 |
| x₂ の SHAP 値 | 3.5000 | 共通の内容 | 1 |
| x₃ の SHAP 値 | 3.8964 | 共通の内容 | 1 |
| x₁ の単独の項・組み合わせの取り分 | 1.0000・5.8445 | 共通の内容 | 1 |
| 背景データでの計算との最大差 | 0.0036 | 共通の内容 | 1 |

## Outline

| # | Archetype | Title — a claim, not a topic | Bottom line |
| :-- | :--- | :--- | :--- |
| 1 | A-09 | SHAP は、1件の予測を「平均からのずれ」として入力ごとの寄与に分ける | 寄与 6.84 ＋ 3.90 ＋ 3.50 は、予測 17.74 − 平均 3.5 にぴったり一致する。 |
