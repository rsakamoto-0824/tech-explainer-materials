# Sobol感度解析：理論と図解

**Governing idea.** Sobol感度解析は、理論（式・定義）と図解を段ごとに対応させると、分散の取り分と交互作用の関係が1枚で読める。

**Audience and occasion.** 露光・計測の技術者（数式は読めるが感度解析は初めて）。式と図を見比べながら、Sobol 指数の意味と推定の仕組みを確かめる。

## Narrative spine

1枚を4つの段（分散分解・一次効果と総合効果・推定・例）に分け、各段の左に式、右にその式を絵にした図を置く。段2と段4は Ishigami 関数の実際の値で描き、図が説明用か実測かを図の中に書く。注意点は開閉パネルに置き、結論は表に出す。

## Run record

- 2つの質問への答え：長さは1枚、左右に理論と図解を並べる（ユーザーの依頼）。合わせる資料は `共通の内容_理論と図解.md`。
- ゲート：比較作業の続きとして止めずに進めた（スキルの既定は確認あり）。仕様書は既定どおり書いた。

## Selections

| Layer | This deck uses | Catalogue |
| :--- | :--- | :--- |
| Archetypes | A-09 | DESIGN-SYSTEM §3.2 |
| Disclosure | 使う前の注意点（condition）。結論は表に出したまま | DESIGN-SYSTEM §5.3 |
| Motion | シェルの入場（rise）だけ | DESIGN-SYSTEM §5.2 |
| Visuals | 分散の棒、範囲の括弧、行列の入れ替え図、指数の横棒（すべて SVG） | DESIGN-SYSTEM §4 |

## Quality bar — additions only

none

## Sources and the figure ledger

Sources were read from the parent folder `Sobol感度解析_スライド作成スキル比較/`.

| Slug | Source | What it carries |
| :--- | :--- | :--- |
| 共通の内容_理論と図解 | 共通の内容_理論と図解（比較用の原稿） | 4つの段の式・図・Ishigami 関数の推定値（run_sobol.py check、2026-12-11） |

| Figure | Value | Origin | Used on |
| :--- | :--- | :--- | :--- |
| x₁ の一次効果 S₁（理論） | 0.3139 | 共通の内容_理論と図解 | 1 |
| x₁ の総合効果 S_T1（理論） | 0.5576 | 共通の内容_理論と図解 | 1 |
| x₁ の交互作用の差 | 0.2437 | 共通の内容_理論と図解 | 1 |
| x₁ の S₁・S_T（推定） | 0.3138・0.5573 | 共通の内容_理論と図解 | 1 |
| x₂ の S₁・S_T（推定） | 0.4424 | 共通の内容_理論と図解 | 1 |
| x₃ の S₁（推定） | 0.0001 | 共通の内容_理論と図解 | 1 |
| x₃ の S_T（推定） | 0.2437 | 共通の内容_理論と図解 | 1 |
| 基本サンプル数 N | 8192 | 共通の内容_理論と図解 | 1 |
| モデル計算回数 | 40,960 | 共通の内容_理論と図解 | 1 |
| 理論値との最大差 | 0.0003 | 共通の内容_理論と図解 | 1 |

## Outline

| # | Archetype | Title — a claim, not a topic | Bottom line |
| :-- | :--- | :--- | :--- |
| 1 | A-09 | Sobol感度解析は、理論（左）と図解（右）を段ごとに対応させると読める | x₃ は S₁ 0.0001 でも S_T 0.2437 なので、一次効果と総合効果を並べて読む。 |
