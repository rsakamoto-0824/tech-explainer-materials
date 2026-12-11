"""SlideOps の template.html に slides.html を差し込んで、デッキを作る

SlideOps の手順（Step 3）どおり、テンプレートの SLIDES START と SLIDES END の間だけを
置き換え、<title> だけを書き換える。テーマは既定の Ledger Light のまま。
続けて、cite.py --stamp でビルド時のコミットを記録する（引用元: sobol-sensitivity-analyzer）。

実行: python3 build_deck.py
"""

import re
import subprocess
import sys
from pathlib import Path

SOURCE_DIR = Path(__file__).resolve().parent
DECK_PATH = SOURCE_DIR.parent / "Sobol感度解析とは_SlideOps.html"
SLIDES_PATH = SOURCE_DIR / "slides.html"
DECK_TITLE = "Sobol感度解析とは"
PLUGIN_RELATIVE_GLOB = ".claude/plugins/cache/slideops/slideops/*/skills/slideops"
CITED_REPOSITORY = SOURCE_DIR.parents[4] / "sobol-sensitivity-analyzer"


def find_skill_dir() -> Path:
    # 版の番号は並べ替えて一番新しいものを使う（キャッシュには古い版も残るため）
    candidates = sorted(Path.home().glob(PLUGIN_RELATIVE_GLOB), key=lambda p: [int(n) for n in p.parts[-3].split(".")])
    if not candidates:
        sys.exit("SlideOps プラグインが見つかりません（~/.claude/plugins/cache/slideops）")
    return candidates[-1]


def main() -> None:
    skill_dir = find_skill_dir()
    template = (skill_dir / "assets" / "template.html").read_text(encoding="utf-8")
    slides = SLIDES_PATH.read_text(encoding="utf-8")

    pattern = re.compile(r"(<!-- SLIDES START.*?-->)(.*?)(<!-- SLIDES END -->)", re.S)
    if not pattern.search(template):
        sys.exit("テンプレートに SLIDES START / SLIDES END の印がありません")
    deck = pattern.sub(lambda m: "<!-- SLIDES START -->\n" + slides + "\n    " + m.group(3), template, count=1)
    deck = deck.replace("<title>[DECK TITLE]</title>", f"<title>{DECK_TITLE}</title>", 1)
    deck = deck.replace('<html lang="en">', '<html lang="ja">', 1)
    DECK_PATH.write_text(deck, encoding="utf-8")

    if not CITED_REPOSITORY.is_dir():
        sys.exit(f"引用元のリポジトリがありません: {CITED_REPOSITORY}")
    subprocess.run(
        [sys.executable, str(skill_dir / "scripts" / "cite.py"), "--stamp", str(DECK_PATH), "--repo", str(CITED_REPOSITORY)],
        check=True,
    )
    print(f"✓ {DECK_PATH.name}")


if __name__ == "__main__":
    main()
