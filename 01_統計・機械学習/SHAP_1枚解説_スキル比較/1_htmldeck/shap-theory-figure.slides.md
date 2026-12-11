# SHAP：理論と図解 — slide-by-slide specification

Expanded from the outline in `shap-theory-figure.foundation.md`, page by page. Nine fields per slide, and an optional tenth.

## Slide 1 — SHAP は、1件の予測を「平均からのずれ」として入力ごとの寄与に分ける

- **Archetype.** A-09
- **Title.** SHAP は、1件の予測を「平均からのずれ」として入力ごとの寄与に分ける
- **Bottom line.** 寄与 6.84 ＋ 3.90 ＋ 3.50 は、予測 17.74 − 平均 3.5 にぴったり一致する。
- **Structure.** 4つの段。各段の左に段名・式・一言、右にその図。計算の条件と注意点は開閉パネル。
- **Text.** 段1 Shapley 値の式と v(S)。段2 f(x) = E[f(X)] + Σ φᵢ と数値。段3 交互作用の項の分け方。段4 2^d 通りと KernelSHAP・TreeSHAP。
- **Visuals.** 段1 重みの帯。段2 滝グラフ（厳密計算の値）。段3 x₁ と x₃ の寄与の内訳。段4 部分集合の数（対数）。
- **Animations.** シェルの入場だけ。
- **Interactive elements.** condition パネル（計算の条件・背景データ・因果）。閉じていても式・図・結論は読める。
- **Sources.** 共通の内容

## Open — needs a decision

| # | The question | Why it matters | Proposed |
| :-- | :--- | :--- | :--- |
| 1 | 1枚に4段の式と図を入れていて、スキルの「1枚1論点」より密度が高い | ユーザーの依頼が「同じ要領で1枚」 | 依頼どおり1枚。段の左右対応で読みやすさを補う |
