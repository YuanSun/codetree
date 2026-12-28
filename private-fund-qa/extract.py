#!/usr/bin/env python3
"""Read the Q&A handbook (.docx) into content/qa.json. Standard library only.

Usage: python3 extract.py "/path/to/私募基金会计实务疑难问题解答.docx"
"""
import json, pathlib, re, shutil, sys, zipfile
import xml.etree.ElementTree as ET

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
HERE = pathlib.Path(__file__).resolve().parent
QUESTION = re.compile(r"^【(\d+-\d+)】\s*(.+)$")
CHAPTER = re.compile(r"^第([一二三四五六七八九十]+)章\s*(.+)$")
LAW = re.compile(r"《([^》]+)》|(财税〔\d{4}〕\d+号)")


def text(el):
    return "".join(t.text or "" for t in el.iter(W + "t")).strip()


def is_toc(p):
    style = p.find(f"{W}pPr/{W}pStyle")
    instr = "".join(t.text or "" for t in p.iter(W + "instrText"))
    return p.find(f".//{W}hyperlink") is not None or "HYPERLINK" in instr or "PAGEREF" in instr or (
        style is not None and style.get(W + "val", "").upper().startswith("TOC"))


def law_key(name):
    """One key per law, however it is written (full title, short title, with or without the state prefix)."""
    name = re.sub(r"\s", "", name).replace("中华人民共和国", "")
    m = re.match(r"(企业会计准则第\d+号|私募投资基金备案指引第\d+号)", name)
    return m.group(1) if m else re.sub(r"（.*?）$", "", name)


def split_basis(s):
    """'《A》第一条、第二条；《B》' -> [{key, name, art}]"""
    out = []
    for part in re.split(r"[；;]", s):
        hits = list(LAW.finditer(part))
        for i, m in enumerate(hits):
            end = hits[i + 1].start() if i + 1 < len(hits) else len(part)
            name = m.group(1) or m.group(2)
            art = re.sub(r"^（[^）]*第\d+号）", "", part[m.end():end]).strip(" 、，。及")
            out.append({"key": law_key(name), "name": name, "art": art})
    return out


def parse(path):
    with zipfile.ZipFile(path) as z:
        body = ET.fromstring(z.read("word/document.xml")).find(W + "body")
    chapters, laws, q, ch = [], {}, None, None
    in_appendix = False
    pages = {}      # question id -> printed page number, from the table of contents

    def law(key, name):
        e = laws.setdefault(key, {"key": key, "name": name, "points": []})
        if len(name) > len(e["name"]):
            e["name"] = name
        return e

    for p in body.iter(W + "p"):         # the table of contents may sit inside a content control
        if is_toc(p) and (m := re.match(r"^【(\d+-\d+)】.*?(\d+)$", text(p))):
            pages[m.group(1)] = int(m.group(2))

    for el in body:
        if el.tag == W + "tbl":
            last = None
            for row in list(el.iter(W + "tr"))[1:]:
                name, art, point = [text(c) for c in row.iter(W + "tc")][:3]
                if name != "同上":
                    m = LAW.search(name)
                    title = (m.group(1) or m.group(2)) if m else name
                    last = law(law_key(title), title)
                last["points"].append([art, point])
            continue
        if el.tag != W + "p" or is_toc(el):
            continue
        t = text(el)
        if not t:
            continue
        if m := QUESTION.match(t):
            q = {"id": m.group(1), "title": m.group(2), "page": pages.get(m.group(1)), "paras": [], "basis": []}
            ch["questions"].append(q)
        elif m := CHAPTER.match(t):
            ch = {"id": len(chapters) + 1, "title": m.group(2).strip(), "intro": "", "questions": []}
            chapters.append(ch)
            q = None
        elif re.match(r"^附\s*录", t):
            in_appendix = True
        elif in_appendix or ch is None:
            continue
        elif q is None:
            ch["intro"] += t
        elif re.match(r"^依据[：:]", t):
            q["basisText"] = re.sub(r"^依据[：:]\s*", "", t)
            q["basis"] = split_basis(q["basisText"])
            for b in q["basis"]:
                law(b["key"], b["name"])
        elif q["paras"] and not re.search(r"[。：:；;！？”\"」）]$", q["paras"][-1]):
            q["paras"][-1] += t      # a sentence broken across two paragraphs in the source
        else:
            q["paras"].append(t)
    return {"chapters": chapters, "laws": list(laws.values())}


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    data = parse(sys.argv[1])
    n = sum(len(c["questions"]) for c in data["chapters"])
    if not n:
        sys.exit("No 【x-y】 questions found: is this the right document?")
    out = HERE / "content" / "qa.json"
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    shutil.copyfile(sys.argv[1], out.parent / "source.docx")     # served next to the site as the reference copy
    print(f"{len(data['chapters'])} chapters, {n} questions, {len(data['laws'])} laws -> {out}")
