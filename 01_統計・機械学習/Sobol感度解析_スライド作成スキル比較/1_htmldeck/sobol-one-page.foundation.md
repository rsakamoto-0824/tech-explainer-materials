# Sobol感度解析を1枚で

**Governing idea.** Sobol感度解析は、出力の分散を入力ごとの取り分に分け、S_Tᵢ − Sᵢ で交互作用まで読む方法である。

**Audience and occasion.** 露光・計測の技術者（数式は読めるが感度解析は初めて）。1枚を見て、Sobol 指数の意味と使う前の注意を一度に把握する。

## Narrative spine

1枚の主役は Ishigami 関数の分散の棒で、実際の取り分の幅で描く。棒の上下の括弧で S と S_T の範囲を示し、差が交互作用であることをこの図だけで読ませる。分解・推定・注意点は図の下に3列で添え、推定値と理論値の表は開閉パネルに置く。

## Run record

- 2つの質問への答え：長さは1枚（ユーザーの依頼）。合わせる資料は `共通の内容_1枚.md`。
- ゲート：比較作業の続きとして止めずに進めた（スキルの既定は確認あり）。仕様書は既定どおり書いた。
- 1枚に5つの区画を入れるため、DS-081 の考え方（1枚1論点）より密度が高い。主役を図1つに絞って補った。

## Selections

| Layer | This deck uses | Catalogue |
| :--- | :--- | :--- |
| Archetypes | A-10 | DESIGN-SYSTEM §3.2 |
| Disclosure | 推定値と理論値の表（derivation）。結論は表に出したまま | DESIGN-SYSTEM §5.3 |
| Motion | シェルの入場（rise）だけ | DESIGN-SYSTEM §5.2 |
| Visuals | 分散の棒（SVG、実際の割合の幅） | DESIGN-SYSTEM §4 |

## Quality bar — additions only

none

## Sources and the figure ledger

Sources were read from the parent folder `Sobol感度解析_スライド作成スキル比較/`.

| Slug | Source | What it carries |
| :--- | :--- | :--- |
| 共通の内容_1枚 | 共通の内容_1枚（比較用の原稿） | 見出し・5つの区画・Ishigami 関数の推定値と理論値（run_sobol.py check、2026-12-11） |

| Figure | Value | Origin | Used on |
| :--- | :--- | :--- | :--- |
| x₂ の取り分 S₂ = S_T2 | 0.4424 | 共通の内容_1枚 | 1 |
| x₁ の一次効果 S₁ | 0.3139 | 共通の内容_1枚 | 1 |
| x₁ の総合効果 S_T1 | 0.5576 | 共通の内容_1枚 | 1 |
| x₃ の総合効果 S_T3 | 0.2437 | 共通の内容_1枚 | 1 |
| x₃ の一次効果 推定 | 0.0001 | 共通の内容_1枚 | 1 |
| 理論値との最大差 | 0.0003 | 共通の内容_1枚 | 1 |
| 基本サンプル数 N | 8192 | 共通の内容_1枚 | 1 |
| モデル計算回数 | 40,960 | 共通の内容_1枚 | 1 |

## Outline

| # | Archetype | Title — a claim, not a topic | Bottom line |
| :-- | :--- | :--- | :--- |
| 1 | A-10 | Sobol感度解析は、出力の分散を入力ごとの取り分に分け、S_Tᵢ − Sᵢ で交互作用まで読む | x₃ は一次効果 0.0001 でも総合効果 0.2437 なので、S_Tᵢ と並べて読む。 |
