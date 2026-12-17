"""
產生首頁標語與區塊大標題使用的像素字子集。

來源字型：俐方體 11 號（Cubic 11），SIL Open Font License 1.1。
  https://github.com/ACh-K/Cubic-11
  取用的檔案（固定版本）：
  https://raw.githubusercontent.com/ACh-K/Cubic-11/4c566f7d6cc5c05ee360fe9cff56b5da1fcafd4d/fonts/web/Cubic_11.woff2
  SHA-256 d28e92846e00c3696b30d950d4eddf445dd90b2a970e67cdb629796c1997ef67

需要的工具（只在產生子集時使用，不是網站建置的相依套件）：
  Python 3.10 以上，以及 fonttools 與 brotli：python -m pip install fonttools brotli

用法：
  python scripts/subset-pixel-font.py <下載的 Cubic_11.woff2>

輸出：
  public/fonts/tsungying-pixel.woff2   子集字型
  src/styles/pixelGlyphs.ts            子集涵蓋的字元，建置時據此檢查標語與大標題沒有缺字

授權與命名：
  OFL 的保留字型名稱是「Cubic」與「俐方體」。依 OFL-FAQ 2.6 與 2.8，只保留部分字元的子集屬於修改版本，
  不得使用保留名稱，因此子集的字族名稱改為「TsungYing Pixel」，並移除名稱表中各語言含保留名稱的字族名稱。
  著作權聲明、設計者與授權資訊照原樣保留；授權原文放在 public/fonts/OFL.txt。
"""

from __future__ import annotations

import argparse
import hashlib
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
TEXT_FILE = ROOT / "scripts" / "pixel-font-text.txt"
OUTPUT_FONT = ROOT / "public" / "fonts" / "tsungying-pixel.woff2"
OUTPUT_GLYPHS = ROOT / "src" / "styles" / "pixelGlyphs.ts"

SOURCE_SHA256 = "d28e92846e00c3696b30d950d4eddf445dd90b2a970e67cdb629796c1997ef67"
FAMILY = "TsungYing Pixel"
POSTSCRIPT = "TsungYingPixel-Regular"
RESERVED = ("cubic", "俐方體", "俐方体")

# 固定加入的字元：基本 ASCII 與常用全形標點，日後小改文字時多半不必重做子集。
ASCII = "".join(chr(code) for code in range(0x20, 0x7F))
FULLWIDTH_PUNCTUATION = "，。、；：？！「」『』（）《》〈〉【】…—～・　"

# 保留的名稱表項目：著作權、字族、字重、唯一識別、全名、版本、PostScript 名稱、設計者、授權說明與網址。
KEEP_NAME_IDS = [0, 1, 2, 3, 4, 5, 6, 9, 13, 14]


def read_required_text() -> str:
    lines = TEXT_FILE.read_text(encoding="utf-8").splitlines()
    return "".join(line for line in lines if line.strip() and not line.lstrip().startswith("#"))


def rename(font: TTFont) -> None:
    """把字族相關名稱換成子集自己的名稱，並移除含保留名稱的其他語言字族名稱。"""
    table = font["name"]
    table.names = [
        record
        for record in table.names
        if not (record.nameID in (1, 3, 4, 6, 16, 17) and record.langID != 0x409)
    ]
    version = table.getDebugName(5) or ""
    replacements = {
        1: FAMILY,
        2: "Regular",
        3: f"{FAMILY} {version}".strip(),
        4: FAMILY,
        6: POSTSCRIPT,
    }
    for name_id in (16, 17):
        table.removeNames(nameID=name_id)
    for name_id, value in replacements.items():
        table.removeNames(nameID=name_id)
        table.setName(value, name_id, 3, 1, 0x409)
        table.setName(value, name_id, 1, 0, 0)
    for record in table.names:
        if record.nameID in (1, 3, 4, 6) and any(word in record.toUnicode().lower() for word in RESERVED):
            raise SystemExit(f"名稱表仍含保留名稱：nameID {record.nameID} {record.toUnicode()!r}")


def main() -> int:
    parser = argparse.ArgumentParser(description="產生像素字子集")
    parser.add_argument("source", type=Path, help="Cubic_11.woff2 的路徑")
    args = parser.parse_args()

    digest = hashlib.sha256(args.source.read_bytes()).hexdigest()
    if digest != SOURCE_SHA256:
        print(f"注意：來源檔的 SHA-256 與固定版本不同（{digest}）。換版時請一併更新本檔的網址與雜湊值。", file=sys.stderr)

    required = sorted({char for char in read_required_text() if not char.isspace()})
    optional = sorted(set(ASCII + FULLWIDTH_PUNCTUATION) - set(required))

    source = TTFont(args.source)
    cmap = source.getBestCmap()
    missing_required = [char for char in required if ord(char) not in cmap]
    if missing_required:
        print("來源字型沒有這些字，無法用像素字顯示：" + " ".join(missing_required), file=sys.stderr)
        return 1
    skipped = [char for char in optional if ord(char) not in cmap]

    options = subset.Options()
    options.flavor = "woff2"
    options.name_IDs = KEEP_NAME_IDS
    options.name_languages = ["*"]
    options.notdef_outline = True
    options.drop_tables += ["DSIG"]
    subsetter = subset.Subsetter(options)
    subsetter.populate(text="".join(required + optional))
    subsetter.subset(source)
    rename(source)

    OUTPUT_FONT.parent.mkdir(parents=True, exist_ok=True)
    source.flavor = "woff2"
    source.save(OUTPUT_FONT)

    covered = sorted(chr(code) for code in TTFont(OUTPUT_FONT).getBestCmap() if not chr(code).isspace())
    glyphs = "".join(covered).replace("\\", "\\\\").replace("'", "\\'")
    OUTPUT_GLYPHS.write_text(
        "/**\n"
        " * 像素字子集（public/fonts/tsungying-pixel.woff2）涵蓋的字元，不含空白。\n"
        " * 由 scripts/subset-pixel-font.py 產生，不要手動修改。\n"
        " */\n"
        f"export const pixelGlyphs = '{glyphs}'\n",
        encoding="utf-8",
        newline="\n",
    )

    print(f"子集：{OUTPUT_FONT.relative_to(ROOT)}，{OUTPUT_FONT.stat().st_size} bytes，{len(covered)} 個字元")
    if skipped:
        print("來源字型沒有、因此略過的固定字元：" + " ".join(skipped))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
