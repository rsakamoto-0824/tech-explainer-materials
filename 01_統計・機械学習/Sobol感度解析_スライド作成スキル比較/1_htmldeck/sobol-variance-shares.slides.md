# Sobol感度解析とは — slide-by-slide specification

Expanded from the outline in `sobol-variance-shares.foundation.md`, page by page. Nine fields per slide, and an optional tenth.

## Slide 1 — Sobol感度解析は、出力のばらつきを「どの入力のせいか」に分けて数える

- **Archetype.** A-10
- **Title.** Sobol感度解析は、出力のばらつきを「どの入力のせいか」に分けて数える
- **Bottom line.** 出力の分散 V(Y) を、入力ごとの取り分（％）に分ける。
- **Structure.** 見出しと短い前置き。本体は「入力 → モデル → 出力のばらつき → 取り分」の流れ図。補足は図の下の3項目。
- **Text.** モデル Y = f(X₁, …, X_d)、入力は確率的にばらつく。問い：どの入力を管理すれば出力が一番安定するか。局所感度（1点の傾き）でなく、範囲全体を見る大域的感度解析。
- **Visuals.** 3つの入力から出力へ線を引き、出力の分散を1本の棒にして入力ごとに区切る図。棒の幅は説明用で数値ではない。
- **Animations.** シェルの入場だけ。
- **Interactive elements.** none
- **Sources.** 共通の内容

## Slide 2 — 入力が独立なら、出力の分散は「単独の分」と「組み合わせの分」の和に分かれる

- **Archetype.** A-10
- **Title.** 入力が独立なら、出力の分散は「単独の分」と「組み合わせの分」の和に分かれる
- **Bottom line.** 分散は、入力単独の分 Vᵢ と、組み合わせの分 Vᵢⱼ… の合計になる。
- **Structure.** 式を1行、その下に分散の棒（単独・組み合わせ）を描き、各部分に説明を付ける。
- **Text.** V(Y) = Σ Vᵢ + Σ Vᵢⱼ + … + V₁₂…d。Vᵢ = V(E[Y|Xᵢ])：Xᵢ だけを決めたときの平均の動き。Vᵢⱼ：2つ以上の入力がそろって初めて出る動き（交互作用）。前提：入力の独立（Sobol分解・Hoeffding分解）。
- **Visuals.** 分散の棒（説明用の幅）。
- **Animations.** シェルの入場だけ。
- **Interactive elements.** none
- **Sources.** 共通の内容

## Slide 3 — S_Tᵢ − Sᵢ が、その入力が関わる交互作用の大きさ

- **Archetype.** A-07
- **Title.** S_Tᵢ − Sᵢ が、その入力が関わる交互作用の大きさ
- **Bottom line.** 総合効果から一次効果を引いた差が、その入力の交互作用の取り分になる。
- **Structure.** 同じ棒を2回描き、上に Sᵢ の範囲、下に S_Tᵢ の範囲を示す（違いは「組み合わせ」の部分だけ）。右に読み方3つ。
- **Text.** Sᵢ = Vᵢ / V(Y)：単独の取り分。S_Tᵢ = E[V(Y|X~ᵢ)] / V(Y)：関わる分すべて。S_Tᵢ ≈ 0 → 固定してよい。S_Tᵢ − Sᵢ 大 → 組み合わせで効く。Σ Sᵢ = 1 → 交互作用なし、1 − Σ Sᵢ が交互作用全体。
- **Visuals.** 範囲を示す2本の括弧つき棒。
- **Animations.** シェルの入場だけ。
- **Interactive elements.** none
- **Sources.** 共通の内容

## Slide 4 — 行列を2つ作って1列ずつ入れ替えれば、N(d+2) 回の計算で全部の指数が出る

- **Archetype.** A-08
- **Title.** 行列を2つ作って1列ずつ入れ替えれば、N(d+2) 回の計算で全部の指数が出る
- **Bottom line.** 行列 A・B と、列を1本入れ替えた d 個の行列で、全部の Sᵢ と S_Tᵢ が出る。
- **Structure.** 3段の流れ図（行列を作る → 入れ替える → 計算する）。連結線にラベル。推定式は「derivation」の開閉パネルに置く。
- **Text.** A と B（N 行 × d 列、Sobol列）。A の i 列目を B の i 列目に → A_B^(i) を d 個。f(A)、f(B)、f(A_B^(i)) で N(d+2) 回。パネル：Vᵢ ≈ (1/N) Σ f(B)ⱼ (f(A_B^(i))ⱼ − f(A)ⱼ)（Saltelli ほか 2010）、V_Tᵢ ≈ (1/2N) Σ (f(A)ⱼ − f(A_B^(i))ⱼ)²（Jansen 1999）、V(Y) で割る。
- **Visuals.** 行列のマス目と入れ替え列の強調。
- **Animations.** シェルの入場だけ。
- **Interactive elements.** derivation パネル（推定式）。閉じていても手順と回数は読める。
- **Sources.** 共通の内容

## Slide 5 — x₃ は単独では効かないが、x₁ との組み合わせで出力の24％を動かす

- **Archetype.** A-03
- **Title.** x₃ は単独では効かないが、x₁ との組み合わせで出力の24％を動かす
- **Bottom line.** x₃ の一次効果は 0.0001、総合効果は 0.2437 だった。
- **Structure.** 左に大きな数字 0.2437（x₃ の S_T）と一行の読み、右に結果の表（5列×3行）。
- **Text.** Y = sin x₁ + 7 sin² x₂ + 0.1 x₃⁴ sin x₁、x は独立に U(−π, π)。N = 8192、Sobol列、40,960 回、理論値との差は最大 0.0003。x₂ は単独だけ（S₁ = S_T）、x₁ の S_T − S₁ = 0.24 は x₃ との交互作用。
- **Visuals.** 表。
- **Animations.** シェルの入場だけ。
- **Interactive elements.** none
- **Sources.** 共通の内容

## Slide 6 — 使う前に「入力の独立性」と「サンプル数」を確かめる

- **Archetype.** A-14
- **Title.** 使う前に「入力の独立性」と「サンプル数」を確かめる
- **Bottom line.** 計算の前に、入力の相関と N(d+2) 回の計算ができるかを確かめる。
- **Structure.** 2列の確認項目（独立性・サンプル数）。確かめ方（ブートストラップ・N/4 N/2 N）は condition パネル。
- **Text.** 相関があると分解が一つに決まらない → Shapley 効果など。N(d+2) 回（d = 3、N = 8192 で 40,960 回）、N は 2 のべき乗。小さい指数はノイズに埋もれる（x₃ の S₁ 0.0001）。重いモデルはサロゲート。
- **Visuals.** none
- **Animations.** シェルの入場だけ。
- **Interactive elements.** condition パネル（値が落ち着いたかの確かめ方）。
- **Sources.** 共通の内容

## Open — needs a decision

| # | The question | Why it matters | Proposed |
| :-- | :--- | :--- | :--- |
| 1 | 見出しが日本語の長い一文で、DS-091（見出しは6語以内）の意図より長い | 比較のため、4つのスキルで見出しの文を同じにしている | 比較用としてそのまま。単独で使うなら短くする |
