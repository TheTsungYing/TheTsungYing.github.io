"""
讀出字型裡指定字元的輪廓，以 JSON 印到標準輸出。由 scripts/build-profile-banner.mjs 呼叫，不單獨使用。

需要 fonttools 與 brotli（與 scripts/subset-pixel-font.py 相同，只在產生時使用）。

用法：
  python scripts/lib/glyph-outlines.py <字型檔> <字元>

輸出：
  { "unitsPerEm": 1200, "glyphs": { "A": { "advance": 800, "contours": [[[x, y], …], …] } } }
  座標是字型單位，y 軸向上。字型沒有的字元或含曲線的字形會以錯誤結束。
"""

from __future__ import annotations

import json
import sys

from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont


def contours(glyph_set, name: str) -> list[list[tuple[int, int]]]:
    pen = DecomposingRecordingPen(glyph_set)
    glyph_set[name].draw(pen)
    result: list[list[tuple[int, int]]] = []
    for operator, points in pen.value:
        if operator == "moveTo":
            result.append([points[0]])
        elif operator == "lineTo":
            result[-1].append(points[0])
        elif operator != "closePath":
            raise SystemExit(f"字形 {name} 含有直線以外的線段（{operator}），不是像素字")
    return result


def main() -> int:
    font_path, characters = sys.argv[1:]
    font = TTFont(font_path)
    cmap = font.getBestCmap()
    missing = [char for char in characters if ord(char) not in cmap]
    if missing:
        raise SystemExit("字型沒有這些字元：" + " ".join(missing))
    glyph_set = font.getGlyphSet()
    glyphs = {
        char: {"advance": glyph_set[cmap[ord(char)]].width, "contours": contours(glyph_set, cmap[ord(char)])}
        for char in sorted(set(characters))
    }
    print(json.dumps({"unitsPerEm": font["head"].unitsPerEm, "glyphs": glyphs}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
