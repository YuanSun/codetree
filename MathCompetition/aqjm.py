"""AQJM sample papers: the marking half.

A unit with a page of type "aqjm" has two files (see weeks/aqjm/week.json):
  "file": samples.json   public: the problems, their figures and the answer fields (no answers)
  "key":  answers.json   private: the key and the worked solution of every problem; the server never serves it

The page sends the child's answers to /api/aqjm/grade only when a sample is submitted, and gets the key back then.
Marking is all-or-nothing per problem, like the real contest ("complètement résolu").
"""

from __future__ import annotations

import json
import re
import unicodedata
from pathlib import Path


def _text(value: object) -> str:
    """Compare words, not punctuation: lower case, no accents, no spaces or signs."""
    s = unicodedata.normalize("NFD", str(value or ""))
    return re.sub(r"[^a-z0-9]", "", "".join(c for c in s if unicodedata.category(c) != "Mn").lower())


def _num(value: object) -> float | None:
    s = str(value if value is not None else "").strip().replace(",", ".").replace(" ", "").replace(" ", "")
    m = re.fullmatch(r"[-+]?\d+(?:\.\d+)?", s)
    return float(s) if m else None


def _canon(kind: str, value: object) -> str | None:
    """One comparable form of a typed value (None when it is empty or not a number where one is needed)."""
    if kind == "int":
        n = _num(value)
        return None if n is None else repr(round(n, 9))
    t = _text(value)
    return t or None


def _same(kind: str, given: object, accepted: list[str]) -> bool:
    g = _canon(kind, given)
    return g is not None and g in {_canon(kind, a) for a in accepted}


def load(unit_dir: Path, page: dict) -> tuple[dict, dict]:
    data = json.loads((unit_dir / page["file"]).read_text(encoding="utf-8"))
    key = json.loads((unit_dir / page["key"]).read_text(encoding="utf-8"))
    return data, key


def grade_problem(problem: dict, entry: dict, given: dict) -> bool:
    key, fields = entry["key"], {f["id"]: f for f in problem["fields"]}
    kind_of = lambda fid: fields[fid]["kind"]  # noqa: E731
    if key["t"] == "exact":
        return all(_same(kind_of(fid), given.get(fid), acc) for fid, acc in key["f"].items())
    if key["t"] == "solutions":
        # the contest rule: say how many solutions there are, then give the one (or two different ones)
        kind = kind_of("s1")
        count = _num(given.get("n"))
        if count is None or int(count) != key["n"] or count != int(count):
            return False
        if key["n"] == 1:
            return _same(kind, given.get("s1"), key["valid"])
        a, b = _canon(kind, given.get("s1")), _canon(kind, given.get("s2"))
        return _same(kind, given.get("s1"), key["valid"]) and _same(kind, given.get("s2"), key["valid"]) and a != b
    if key["t"] == "any":
        picked = []
        for group in key["groups"]:
            values = tuple(_canon("int", given.get(fid)) for fid in group)
            ok = any(values == tuple(_canon("int", v) for v in valid) for valid in key["valid"])
            if not ok:
                return False
            picked.append(values)
        return not key.get("distinct") or len(set(picked)) == len(picked)
    raise ValueError(f"unknown key type {key['t']!r}")


def grade(unit_dir: Path, page: dict, sample_id: str, category: str, answers: dict) -> dict:
    """Mark one sample for one category. ``answers`` = {problem number: {field id: text}}."""
    data, keys = load(unit_dir, page)
    sample = next((s for s in data["samples"] if s["id"] == sample_id), None)
    cat = next((c for c in data["categories"] if c["id"] == category), None)
    if sample is None or cat is None:
        raise KeyError("no such sample or category")
    results = []
    for problem in sample["problems"]:
        if problem["n"] > cat["upto"]:
            continue
        entry = keys[sample_id][str(problem["n"])]
        given = answers.get(str(problem["n"])) or {}
        results.append({
            "n": problem["n"],
            "ok": grade_problem(problem, entry, given if isinstance(given, dict) else {}),
            "show": entry["show"],
            "solution": entry["solution"],
            "answered": any(str(v).strip() for v in (given.values() if isinstance(given, dict) else [])),
        })
    return {"score": sum(r["ok"] for r in results), "total": len(results), "results": results}
