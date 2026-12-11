#!/bin/bash
# htmldeck の手順（build.md §1〜§3）でデッキを組み立てる
#   1. shell.py new で空のデッキを作る（シェル＝共通の部品・スクリプト・フォント）
#   2. slides.html と slides.css を差し込み、STAGES と STAGE_ICON を書く
#   3. shell.py icons でアイコンの一覧を使うものだけにそろえる
# 実行: bash build_deck.sh（6枚版）
#       bash build_deck.sh one（1枚版：one_slide.html・one_slide.css → sobol-one-page.html）
#       bash build_deck.sh theory（理論と図解の1枚：theory_figure.html・theory_figure.css → sobol-theory-figure.html）
set -euo pipefail

SOURCE_DIR="$(cd "$(dirname "$0")" && pwd)"
DECK_DIR="$(dirname "$SOURCE_DIR")"
VARIANT="${1:-six}"
HTMLDECK="$(ls -d "$HOME"/.claude/plugins/cache/*/htmldeck/*/ | sort -V | tail -1)"
if [ "$VARIANT" = "theory" ]; then
  DECK_PATH="$DECK_DIR/sobol-theory-figure.html"
  SLIDES_FILE="theory_figure.html"
  CSS_FILE="theory_figure.css"
  DECK_TITLE="Sobol感度解析：理論と図解"
  STAGE_NAMES="['理論と図解']"
  STAGE_ICONS="['i-overview']"
  ICON_SET="overview=split,source=file-text"
elif [ "$VARIANT" = "one" ]; then
  DECK_PATH="$DECK_DIR/sobol-one-page.html"
  SLIDES_FILE="one_slide.html"
  CSS_FILE="one_slide.css"
  DECK_TITLE="Sobol感度解析を1枚で"
  STAGE_NAMES="['全体像']"
  STAGE_ICONS="['i-overview']"
  ICON_SET="overview=split,source=file-text"
else
  DECK_PATH="$DECK_DIR/sobol-variance-shares.html"
  SLIDES_FILE="slides.html"
  CSS_FILE="slides.css"
  DECK_TITLE="Sobol感度解析とは"
  STAGE_NAMES="['目的','仕組み','推定','例','注意点']"
  STAGE_ICONS="['i-purpose','i-mechanism','i-estimate','i-example','i-caution']"
  ICON_SET="purpose=target,mechanism=split,estimate=git-branch,example=chart-column,caution=triangle-alert,source=file-text"
fi

rm -f "$DECK_PATH"
python3 "$HTMLDECK/tools/deck/shell.py" new "$DECK_PATH" \
  --title "$DECK_TITLE" --subtitle "技術解説資料 · htmldeck で作成 · 2026-12-11" >/dev/null

python3 - "$DECK_PATH" "$SOURCE_DIR" "$STAGE_NAMES" "$STAGE_ICONS" "$SLIDES_FILE" "$CSS_FILE" <<'PY'
import sys
from pathlib import Path

deck_path, source_dir, stage_names, stage_icons = sys.argv[1], Path(sys.argv[2]), sys.argv[3], sys.argv[4]
slides_file, css_file = sys.argv[5], sys.argv[6]
deck = Path(deck_path).read_text(encoding="utf-8")
slides = (source_dir / slides_file).read_text(encoding="utf-8")
css = (source_dir / css_file).read_text(encoding="utf-8")

def replace_once(text, old, new):
    if text.count(old) != 1:
        sys.exit(f"差し込み位置が見つかりません: {old[:60]}")
    return text.replace(old, new)

deck = replace_once(deck, "<!-- slides go here, one section.slide each (COMPONENT-CONTRACT.md 3.2) -->", slides)
deck = replace_once(deck, "/* this deck's own layout. The look is the theme region's; the components are the shared block's. */\n", css)
deck = replace_once(deck, "var STAGES = ['Claim'];", f"var STAGES = {stage_names};")
deck = replace_once(deck, "var STAGE_ICON = ['i-info'];", f"var STAGE_ICON = {stage_icons};")
Path(deck_path).write_text(deck, encoding="utf-8")
PY

python3 "$HTMLDECK/tools/deck/shell.py" icons "$DECK_PATH" --set "$ICON_SET" | tail -2
echo "built: $DECK_PATH"
