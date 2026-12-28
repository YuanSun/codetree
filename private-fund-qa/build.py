#!/usr/bin/env python3
"""Assemble the site: content/qa.json (from extract.py) + data/ + assets/ -> ../hosting/sites/simu.

python3 build.py [OUT_DIR]            the site served by the gateway, with the original .docx beside it
python3 build.py --single FILE.html   one self-contained page (no .docx), handy for a preview
"""
import json, math, pathlib, re, shutil, sys, unicodedata

HERE = pathlib.Path(__file__).resolve().parent


def norm(s):
    return unicodedata.normalize("NFKC", s).lower()


def build_data():
    src = HERE / "content" / "qa.json"
    if not src.is_file():
        sys.exit("Run extract.py first (see README.md).")
    data = json.loads(src.read_text(encoding="utf-8"))
    load = lambda n: json.loads((HERE / "data" / n).read_text(encoding="utf-8"))
    qs = [q for c in data["chapters"] for q in c["questions"]]
    ids = {q["id"] for q in qs}

    seen, quiz = {}, []
    for qid, stem, options, why in load("quiz.json"):
        if qid not in ids:
            sys.exit(f"quiz.json: unknown question {qid}")
        seen[qid] = seen.get(qid, 0) + 1
        quiz.append({"id": f"{qid}.{seen[qid]}", "q": qid, "stem": stem, "o": options, "why": why})

    notes = load("notes.json")
    for n in notes["items"]:
        if set(n["q"]) - ids:
            sys.exit(f"notes.json: unknown question in {n['q']}")

    # concept -> questions: a hit in the title counts most, then the conclusion, then the body
    terms = []
    for name, alias in load("terms.json"):
        keys, hits = [norm(k) for k in [name, *alias]], []
        for q in qs:
            title, first, rest = norm(q["title"]), norm(q["paras"][0]), norm("".join(q["paras"][1:]))
            s = sum(8 * (k in title) + 3 * (k in first) + min(rest.count(k), 3) for k in keys)
            if s:
                hits.append([q["id"], s])
        hits.sort(key=lambda h: -h[1])
        strong = [h for h in hits if h[1] >= 2]
        hits = strong if len(strong) >= 3 else hits[:6]     # passing mentions only when little else is found
        if hits:
            terms.append({"id": len(terms), "term": name, "alias": alias, "hits": hits})
    vec = [{q: s for q, s in t["hits"]} for t in terms]

    def cos(a, b):
        return sum(s * b.get(k, 0) for k, s in a.items()) / math.sqrt(sum(x * x for x in a.values()) * sum(x * x for x in b.values()))

    for t in terms:
        near = sorted(((cos(vec[t["id"]], vec[o["id"]]), o["id"]) for o in terms if o is not t), reverse=True)
        t["rel"] = [i for s, i in near[:10] if s > 0.04]

    laws = [dict(l, id=i) for i, l in enumerate(data["laws"])]
    law_id = {l["key"]: l["id"] for l in laws}
    for q in qs:
        for b in q["basis"]:
            b["law"] = law_id[b.pop("key")]
    return {"chapters": data["chapters"], "laws": laws, "terms": terms, "quiz": quiz, "notes": notes, "source": None, "sync": False,
            "pinyin": load("pinyin.json"), "synonyms": load("synonyms.json")}


def main():
    single = len(sys.argv) == 3 and sys.argv[1] == "--single"
    data = build_data()
    assets = HERE / "assets"
    original = HERE / "content" / "source.docx"
    data["sync"] = not single      # only the hosted site has server.py behind it
    if not single and original.is_file():
        data["source"] = "source.docx"
    js = "const DATA = " + json.dumps(data, ensure_ascii=False).replace("</", "<\\/") + ";\n"
    if single:
        out = pathlib.Path(sys.argv[2])
        html = (assets / "index.html").read_text(encoding="utf-8")
        html = html.replace('<link rel="stylesheet" href="style.css">', "<style>\n" + (assets / "style.css").read_text(encoding="utf-8") + "</style>")
        parts = {"data.js": js, **{n: (assets / n).read_text(encoding="utf-8") for n in ("core.js", "sync.js", "app.js")}}
        html = re.sub(r'<script src="([\w.]+)"></script>', lambda m: "<script>\n" + parts[m.group(1)] + "</script>", html)
        out.write_text(html, encoding="utf-8")
    else:
        out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parent / "hosting" / "sites" / "simu"
        tmp = out.with_name(out.name + ".new")
        shutil.rmtree(tmp, ignore_errors=True)
        shutil.copytree(assets, tmp)
        (tmp / "data.js").write_text(js, encoding="utf-8")
        if data["source"]:
            shutil.copyfile(original, tmp / "source.docx")
        shutil.rmtree(out, ignore_errors=True)
        tmp.rename(out)
    print(f"{sum(len(c['questions']) for c in data['chapters'])} questions, {len(data['quiz'])} quiz items, "
          f"{len(data['terms'])} concepts, {len(data['laws'])} laws -> {out}")


if __name__ == "__main__":
    main()
