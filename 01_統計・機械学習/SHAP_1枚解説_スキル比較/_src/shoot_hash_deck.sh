#!/bin/bash
# URL の #1, #2, … で1枚ずつ開けるHTMLスライドを、1280×720 の画像に撮る（比較表用）
# 使い方: bash shoot_hash_deck.sh <スライドのHTML> <枚数> <画像名の頭> [出力フォルダ]
# 出力フォルダの既定は、このスクリプトの1つ上の screenshots/
set -euo pipefail

DECK_PATH="$1"
SLIDE_COUNT="$2"
NAME_PREFIX="$3"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
OUTPUT_DIR="${4:-$SCRIPT_DIR/../screenshots}"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
WINDOW_SIZE="1280,720"
WAIT_MILLISECONDS=3000

DECK_URL="$(python3 -c 'import pathlib,sys; print(pathlib.Path(sys.argv[1]).resolve().as_uri())' "$DECK_PATH")"
PROFILE_DIR="$(mktemp -d)"
mkdir -p "$OUTPUT_DIR"

for number in $(seq 1 "$SLIDE_COUNT"); do
  output_file="$OUTPUT_DIR/$(printf '%s_%02d.png' "$NAME_PREFIX" "$number")"
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$PROFILE_DIR" \
    --window-size="$WINDOW_SIZE" --virtual-time-budget="$WAIT_MILLISECONDS" \
    --screenshot="$output_file" "$DECK_URL#$number" >/dev/null 2>&1
  echo "$output_file"
done
rm -rf "$PROFILE_DIR"
