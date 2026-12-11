"""pptxgenjs の出力を PowerPoint で開ける形に整えて、正式な名前に置き換える

1. 段落ごとに重複した <a:pPr> を、先頭の1つだけ残して削除する（pptxgenjs 4.0.1 の不具合）
2. 和文フォントの文字セットを日本語（-128）にする（pptxgenjs は中国語 -122 を付ける）
3. [Content_Types].xml の Override のうち、ZIP 内に無い部品を消す
4. DEFLATE で再圧縮する（pptxgenjs は無圧縮で書き出す）

実行: python3 postprocess.py（build_deck.js の後）
      1枚版は python3 postprocess.py Sobol感度解析_1枚_pptx-deck（build_one_slide.js の後）
"""

import re
import sys
import zipfile
from pathlib import Path

DECK_DIR = Path(__file__).resolve().parent.parent
# 引数でファイル名（拡張子なし）を渡すと、6枚版以外（1枚版など）にも使える
BASE_NAME = sys.argv[1] if len(sys.argv) > 1 else "Sobol感度解析とは_pptx-deck"
BUILDING_PATH = DECK_DIR / f"{BASE_NAME}.building.pptx"
FINAL_PATH = DECK_DIR / f"{BASE_NAME}.pptx"
LOCK_PATH = DECK_DIR / ("~$" + FINAL_PATH.name)

PARAGRAPH_PATTERN = re.compile(r"<a:p>(.*?)</a:p>", re.S)
PPR_PATTERN = re.compile(r"<a:pPr\b[^>]*?(?:/>|>.*?</a:pPr>)", re.S)
CHARSET_PATTERN = re.compile(r'(<a:ea typeface="Meiryo UI"[^>]*?)charset="-122"')


def keep_first_ppr(paragraph_match: re.Match) -> str:
    body = paragraph_match.group(1)
    found = list(PPR_PATTERN.finditer(body))
    for extra in reversed(found[1:]):
        body = body[: extra.start()] + body[extra.end():]
    return "<a:p>" + body + "</a:p>"


def fix_slide_xml(xml: str) -> str:
    xml = PARAGRAPH_PATTERN.sub(keep_first_ppr, xml)
    return CHARSET_PATTERN.sub(r'\1charset="-128"', xml)


def fix_content_types(xml: str, names: set[str]) -> str:
    def keep(match: re.Match) -> str:
        return match.group(0) if match.group(1).lstrip("/") in names else ""

    return re.sub(r'<Override PartName="([^"]+)"[^>]*/>', keep, xml)


def main() -> None:
    if LOCK_PATH.exists():
        sys.exit(f"PowerPoint で開いているため中止します: {LOCK_PATH.name} を閉じてから実行してください")
    if not BUILDING_PATH.exists():
        sys.exit(f"先に node build_deck.js を実行してください: {BUILDING_PATH.name} がありません")

    temporary_path = BUILDING_PATH.with_suffix(".tmp")
    with zipfile.ZipFile(BUILDING_PATH) as source:
        names = source.namelist()
        name_set = set(names)
        ordered = ["[Content_Types].xml"] + [n for n in names if n != "[Content_Types].xml"]
        with zipfile.ZipFile(temporary_path, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as target:
            for name in ordered:
                data = source.read(name)
                if name.startswith("ppt/slides/slide") and name.endswith(".xml"):
                    data = fix_slide_xml(data.decode("utf-8")).encode("utf-8")
                elif name == "[Content_Types].xml":
                    data = fix_content_types(data.decode("utf-8"), name_set).encode("utf-8")
                info = zipfile.ZipInfo(name, date_time=source.getinfo(name).date_time)
                info.compress_type = zipfile.ZIP_DEFLATED
                target.writestr(info, data)

    temporary_path.replace(FINAL_PATH)
    BUILDING_PATH.unlink()
    print(f"✓ {FINAL_PATH.name}（{FINAL_PATH.stat().st_size:,} バイト）")


if __name__ == "__main__":
    main()
