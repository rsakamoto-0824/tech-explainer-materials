"""SlideOps の template.html に slides.html を差し込んで、デッキを作る

SlideOps の手順（Step 3）どおり、テンプレートの SLIDES START と SLIDES END の間だけを
置き換え、<title> だけを書き換える。テーマは既定の Ledger Light のまま。
続けて、cite.py --stamp でビルド時のコミットを記録する（引用元: sobol-sensitivity-analyzer）。

実行: python3 build_deck.py（6枚版）
      python3 build_deck.py one_slide.html Sobol感度解析_1枚_SlideOps.html "Sobol感度解析を1枚で"（1枚版）
"""

import argparse
import re
import subprocess
import sys
from pathlib import Path

SOURCE_DIR = Path(__file__).resolve().parent
DEFAULT_SLIDES_NAME = "slides.html"
DEFAULT_DECK_NAME = "Sobol感度解析とは_SlideOps.html"
DEFAULT_DECK_TITLE = "Sobol感度解析とは"
PLUGIN_RELATIVE_GLOB = ".claude/plugins/cache/slideops/slideops/*/skills/slideops"
CITED_REPOSITORY = SOURCE_DIR.parents[4] / "sobol-sensitivity-analyzer"


def find_skill_dir() -> Path:
    # 版の番号は並べ替えて一番新しいものを使う（キャッシュには古い版も残るため）
    candidates = sorted(Path.home().glob(PLUGIN_RELATIVE_GLOB), key=lambda p: [int(n) for n in p.parts[-3].split(".")])
    if not candidates:
        sys.exit("SlideOps プラグインが見つかりません（~/.claude/plugins/cache/slideops）")
    return candidates[-1]


def parse_arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="SlideOps のテンプレートにスライドを差し込む")
    parser.add_argument("slides_name", nargs="?", default=DEFAULT_SLIDES_NAME, help="_src にあるスライドのHTML")
    parser.add_argument("deck_name", nargs="?", default=DEFAULT_DECK_NAME, help="書き出すファイル名（1つ上のフォルダ）")
    parser.add_argument("deck_title", nargs="?", default=DEFAULT_DECK_TITLE, help="<title> に入れる題名")
    return parser.parse_args()


def main() -> None:
    arguments = parse_arguments()
    slides_path = SOURCE_DIR / arguments.slides_name
    deck_path = SOURCE_DIR.parent / arguments.deck_name
    if not slides_path.is_file():
        sys.exit(f"スライドのHTMLがありません: {slides_path}")
    skill_dir = find_skill_dir()
    template = (skill_dir / "assets" / "template.html").read_text(encoding="utf-8")
    slides = slides_path.read_text(encoding="utf-8")

    pattern = re.compile(r"(<!-- SLIDES START.*?-->)(.*?)(<!-- SLIDES END -->)", re.S)
    if not pattern.search(template):
        sys.exit("テンプレートに SLIDES START / SLIDES END の印がありません")
    deck = pattern.sub(lambda m: "<!-- SLIDES START -->\n" + slides + "\n    " + m.group(3), template, count=1)
    deck = deck.replace("<title>[DECK TITLE]</title>", f"<title>{arguments.deck_title}</title>", 1)
    deck = deck.replace('<html lang="en">', '<html lang="ja">', 1)
    deck_path.write_text(deck, encoding="utf-8")

    if not CITED_REPOSITORY.is_dir():
        sys.exit(f"引用元のリポジトリがありません: {CITED_REPOSITORY}")
    subprocess.run(
        [sys.executable, str(skill_dir / "scripts" / "cite.py"), "--stamp", str(deck_path), "--repo", str(CITED_REPOSITORY)],
        check=True,
    )
    print(f"✓ {deck_path.name}")


if __name__ == "__main__":
    main()
