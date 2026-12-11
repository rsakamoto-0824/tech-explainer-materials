# Sobol感度解析を1枚で — slide-by-slide specification

Expanded from the outline in `sobol-one-page.foundation.md`, page by page. Nine fields per slide, and an optional tenth.

## Slide 1 — Sobol感度解析は、出力の分散を入力ごとの取り分に分け、S_Tᵢ − Sᵢ で交互作用まで読む

- **Archetype.** A-10
- **Title.** Sobol感度解析は、出力の分散を入力ごとの取り分に分け、S_Tᵢ − Sᵢ で交互作用まで読む
- **Bottom line.** x₃ は一次効果 0.0001 でも総合効果 0.2437 なので、S_Tᵢ と並べて読む。
- **Structure.** 見出し、主役の分散の棒（上下に括弧）、その下に3列の説明。推定値と理論値の表は開閉パネル。
- **Text.** 括弧：S₂ = S_T2 = 0.4424、S_T1 = 0.5576、S₁ = 0.3139、S_T3 = 0.2437・S₃ ≈ 0。3列：分散分解と2つの指数／推定方法（A_B^(i)、N(d+2) 回、Saltelli 2010・Jansen 1999）／注意点（独立性・サンプル数）。パネル：x₁〜x₃ の推定値と理論値、最大差 0.0003、N = 8192、40,960 回。
- **Visuals.** 分散の棒。x₂ 44.24％・x₁ 31.39％・x₁×x₃ 24.37％の幅（理論値）。
- **Animations.** シェルの入場だけ。
- **Interactive elements.** derivation パネル（推定値と理論値）。閉じていても結論と取り分は読める。
- **Sources.** 共通の内容_1枚

## Open — needs a decision

| # | The question | Why it matters | Proposed |
| :-- | :--- | :--- | :--- |
| 1 | 1枚に5つの区画を入れていて、スキルの「1枚1論点」より密度が高い | ユーザーの依頼が「1枚で解説」 | 依頼どおり1枚。主役を図1つに絞る |
