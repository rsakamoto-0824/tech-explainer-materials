#!/bin/bash
# htmldeck の手順（build.md §1〜§3）で「SHAP：理論と図解」の1枚を組み立てる
#   1. shell.py new で空のデッキを作る（シェル＝共通の部品・スクリプト・フォント）
#   2. shap_slide.html と shap_slide.css を差し込み、STAGES と STAGE_ICON を書く
#   3. shell.py icons でアイコンの一覧を使うものだけにそろえる
# 実行: bash build_deck.sh → ../shap-theory-figure.html
set -euo pipefail

SOURCE_DIR="$(cd "$(dirname "$0")" && pwd)"
DECK_DIR="$(dirname "$SOURCE_DIR")"
HTMLDECK="$(ls -d "$HOME"/.claude/plugins/cache/*/htmldeck/*/ | sort -V | tail -1)"
DECK_PATH="$DECK_DIR/shap-theory-figure.html"
SLIDES_FILE="shap_slide.html"
CSS_FILE="shap_slide.css"
DECK_TITLE="SHAP：理論と図解"
STAGE_NAMES="['理論と図解']"
STAGE_ICONS="['i-overview']"
ICON_SET="overview=split,source=file-text"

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
