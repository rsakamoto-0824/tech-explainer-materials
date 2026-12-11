# Sobol感度解析：理論と図解 — slide-by-slide specification

Expanded from the outline in `sobol-theory-figure.foundation.md`, page by page. Nine fields per slide, and an optional tenth.

## Slide 1 — Sobol感度解析は、理論（左）と図解（右）を段ごとに対応させると読める

- **Archetype.** A-09
- **Title.** Sobol感度解析は、理論（左）と図解（右）を段ごとに対応させると読める
- **Bottom line.** x₃ は S₁ 0.0001 でも S_T 0.2437 なので、一次効果と総合効果を並べて読む。
- **Structure.** 4つの段。各段の左に段名・式・一言、右にその図。注意点は開閉パネル。
- **Text.** 段1 V(Y) = Σ Vᵢ + Σ Vᵢⱼ + …。段2 Sᵢ = Vᵢ / V(Y)、S_Tᵢ = E[V(Y | X~ᵢ)] / V(Y)。段3 A_B^(i) を d 個、N(d+2) 回、Saltelli 2010・Jansen 1999 の式。段4 Ishigami 関数の式、N = 8192、40,960 回、最大差 0.0003。
- **Visuals.** 段1 分散の棒（説明用）。段2 x₁ の S₁ 0.3139 と S_T1 0.5576 の括弧（実際の割合）。段3 行列の入れ替え。段4 S₁ と S_T の横棒（推定値）。
- **Animations.** シェルの入場だけ。
- **Interactive elements.** condition パネル（独立性・サンプル数）。閉じていても式・図・結論は読める。
- **Sources.** 共通の内容_理論と図解

## Open — needs a decision

| # | The question | Why it matters | Proposed |
| :-- | :--- | :--- | :--- |
| 1 | 1枚に4段の式と図を入れていて、スキルの「1枚1論点」より密度が高い | ユーザーの依頼が「理論と図解を並べて1枚」 | 依頼どおり1枚。段の左右対応で読みやすさを補う |
