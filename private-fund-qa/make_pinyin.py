#!/usr/bin/env python3
"""Regenerate data/pinyin.json after editing data/terms.json. Needs: pip install pypinyin (build.py does not)."""
import json, pathlib, re

from pypinyin import lazy_pinyin, load_phrases_dict

load_phrases_dict({"重整": [["chong"], ["zheng"]], "重整计划": [["chong"], ["zheng"], ["ji"], ["hua"]]})     # not in its dictionary

DATA = pathlib.Path(__file__).resolve().parent / "data"
names = [n for name, alias in json.loads((DATA / "terms.json").read_text(encoding="utf-8")) for n in [name, *alias]]
han = [n for n in names if re.fullmatch(r"[\u4e00-\u9fff]+", n)]
common = {bytes([a, b]).decode("gb2312", "ignore") for a in range(0xB0, 0xD8) for b in range(0xA1, 0xFF)}     # GB2312 level 1
chars = {}
for c in sorted((common | set("".join(han))) - {""}):
    chars.setdefault(lazy_pinyin(c, v_to_u=False)[0], []).append(c)
out = {"terms": {n: " ".join(lazy_pinyin(n)) for n in han}, "chars": {k: "".join(v) for k, v in sorted(chars.items())}}
rows = lambda d: ",\n".join(f"  {json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)}" for k, v in d.items())
(DATA / "pinyin.json").write_text(f'{{\n "terms": {{\n{rows(out["terms"])}\n }},\n "chars": {{\n{rows(out["chars"])}\n }}\n}}\n', encoding="utf-8")
print(len(out["terms"]), "terms,", sum(map(len, out["chars"].values())), "characters")
