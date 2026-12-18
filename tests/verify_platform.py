"""Automated regression & baseline verification suite for ช่างหัวใจฟู (CEP).

Supports both the baseline single-file `index.html` layout and future modular
files (`css/*.css`, `config/*.js`, `js/**/*.js`) without external dependencies.
"""

from __future__ import annotations

import argparse
import datetime
import hashlib
import json
import math
import pathlib
import re
import subprocess
import sys
from typing import Any

ROOT = pathlib.Path(__file__).resolve().parent.parent
BASELINE_PATH = pathlib.Path(__file__).resolve().parent / "baseline_snapshot.json"

FORBIDDEN_LEGACY_WORDS = ["หนังสือ", "ตัวอย่าง", "ตย.", "บทที่"]
UI_EMOJIS = ["🔒", "🔓", "⚠", "ℹ", "↺", "✅", "❌", "🔥", "🚀"]

REQUIRED_IDS = [
    "pname", "area", "theme", "ovh", "cont", "vat", "rows",
    "sMat", "sLab", "sDirect", "sPre", "sTotal", "sPerSqm", "bar", "barSplit",
    "copyCsv", "printBtn", "clearAll", "addPreset", "addBlank", "preset", "msg", "sumBox",
    "beamCard", "soilCard", "footCard", "colCard",
    "beam-preview", "soil-preview", "foot-preview", "col-preview",
    "bAdd", "bAll", "bReset", "bex",
    "sAdd", "sReset", "sex", "swarn",
    "fAdd", "fAll", "fReset", "fResetTab", "fex", "fwarn",
    "cAdd", "cAll", "cReset", "cResetTab", "cex", "cwarn",
    "preview-dialog", "dev-dialog", "devBtn", "devForm", "devPin",
]

SVG_TEMPLATE_NAMES = [
    "FOOT_SEC_FLAT", "FOOT_SEC_BENT", "FOOT_SEC_TRAP", "FOOT_SEC_COMB",
    "FOOT_PLAN_CARD", "FOOT_ISO_CARD", "COL_ISO_CARD", "COL_ELEV_PED",
    "COL_ELEV_FLOOR", "COL_SEC_CARD", "SOIL_ISO_CARD", "GFIG",
]
SINGLE_SVG_TEMPLATES = {
    "FOOT_SEC_FLAT", "FOOT_SEC_BENT", "FOOT_SEC_TRAP", "FOOT_SEC_COMB",
    "COL_ELEV_PED", "COL_ELEV_FLOOR", "GFIG",
}
REQUIRED_3D_SYMBOLS = [
    "beamIsoSvg", "soilIsoSvg", "footIsoSvg", "colIsoSvg",
    "data-biso", "data-siso", "data-iso", "data-ciso",
    "BISO", "SISO", "FISO", "CISO",
]

FORMULA_SIGNATURES = {
    "beam": [
        ["L + W - 2 * C + 2 * H"],
        ["B * Math.SQRT2"],
        ["2 * h * len"],
        ["(b + 2 * h) * len"],
        ["area * g('pct') / 100 * .3", "area * g('pct') / 100 * 0.3"],
        ["area * .25", "area * 0.25"],
        ["steel * .03", "steel * 0.03"],
        ["Math.ceil(len - 1e-9)"],
    ],
    "soilCompute": [
        ["A * B * H * (1 + p / 100)"],
        ["(A + 2 * gap) * (B + 2 * gap) * H"],
        ["3.14 * r * r * h"],
        ["(a1 + a2 + Math.sqrt(a1 * a2)) * h / 3"],
        ["V0 * (1 + fp / 100)"],
    ],
    "footCompute": [
        ["(S3 / 4) * (W * W - 3 * ch * ch)"],
        ["3 * (W - ch)"],
        ["area * t1 + (area + A2 + Math.sqrt(area * A2)) * ts / 3"],
        ["Math.PI * rad * rad"],
        ["sRaw * 1.25"],
        ["formArea * (pct / 100) * 0.30", "formArea * (pct / 100) * 0.3"],
        ["formArea * 0.25"],
        ["(mainWt + tieWt) * 0.03"],
    ],
    "colCompute": [
        ["PI = 3.14"],
        ["aEff + fb / 3 + hkVal"],
        ["H - 2 * C + 2 * hkVal"],
        ["perimTie - 8 * C + 2 * th"],
        ["Math.ceil(hTot / sp - 1e-9) + 1"],
        ["(mainWt + tieWt) * 0.03"],
    ],
    "calc": [
        ["D * num($(\"ovh\").value) / 100"],
        ["D * num($(\"cont\").value) / 100"],
        ["pre * num($(\"vat\").value) / 100"],
    ],
}

HASHED_FUNCTIONS = [
    "beam", "soilCompute", "footCompute", "colCompute",
    "wt", "triPts", "triInset", "clipLinePoly", "triBarSegments",
]


# ---------------------------------------------------------------------------
# JS-Accurate Rounding & Hashing Helpers
# ---------------------------------------------------------------------------

def js_round(x: float) -> int:
    """Replicate JS Math.round(x) for positive/half-up numbers (avoid Python banker's rounding)."""
    return math.floor(x + 0.5)


def r2(x: float) -> float:
    return js_round((x + 1e-9) * 100.0) / 100.0


def r2s(x: float) -> float:
    return js_round(x * 100.0) / 100.0


def f2(x: float) -> float:
    """Replicate JS f(n) numeric precision (2 decimals, half-up)."""
    return js_round(x * 100.0) / 100.0


def dev_hash(s: str) -> str:
    h = 0x811C9DC5
    for ch in s:
        h ^= ord(ch)
        h = (h * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


# ---------------------------------------------------------------------------
# Asset Discovery & Loading
# ---------------------------------------------------------------------------

def _is_external_ref(ref: str) -> bool:
    low = ref.strip().lower()
    return low.startswith(("http://", "https://", "//", "data:"))


def _resolve_local_asset(root: pathlib.Path, ref: str, kind: str) -> pathlib.Path:
    clean = ref.split("?", 1)[0].split("#", 1)[0].strip()
    if clean.startswith("/"):
        raise AssertionError(f"{kind} path must be relative for GitHub Pages (found leading '/'): {ref}")
    resolved = (root / clean).resolve()
    try:
        resolved.relative_to(root.resolve())
    except ValueError as exc:
        raise AssertionError(f"{kind} path escapes repository root: {ref}") from exc
    if not resolved.is_file():
        raise AssertionError(f"Missing {kind} file referenced by index.html: {ref} ({resolved})")
    return resolved


def load_project_assets(root: pathlib.Path) -> dict[str, Any]:
    index_path = root / "index.html"
    if not index_path.is_file():
        raise AssertionError(f"Missing index.html at {index_path}")
    html = index_path.read_text(encoding="utf-8")

    css_sources: list[tuple[str, str]] = []
    js_sources: list[tuple[str, str]] = []
    referenced_rel_paths: list[str] = []

    # Discover <link ... rel="stylesheet" ... href="...">
    for m in re.finditer(r"<link\b([^>]*)>", html, re.I):
        attrs = m.group(1)
        rel_m = re.search(r"""rel\s*=\s*(['"])(.*?)\1""", attrs, re.I)
        if not rel_m or "stylesheet" not in rel_m.group(2).lower().split():
            continue
        href_m = re.search(r"""href\s*=\s*(['"])(.*?)\1""", attrs, re.I)
        if not href_m:
            continue
        href = href_m.group(2).strip()
        if _is_external_ref(href):
            continue
        path = _resolve_local_asset(root, href, "CSS")
        referenced_rel_paths.append(href)
        css_sources.append((href, path.read_text(encoding="utf-8")))

    # Inline <style>...</style>
    for idx, m in enumerate(re.finditer(r"<style\b[^>]*>([\s\S]*?)</style>", html, re.I), start=1):
        css_sources.append((f"index.html:<style#{idx}>", m.group(1)))

    # Discover <script ...>...</script> in document order
    inline_js_idx = 0
    for m in re.finditer(r"<script\b([^>]*)>([\s\S]*?)</script>", html, re.I):
        attrs, body = m.group(1), m.group(2)
        src_m = re.search(r"""src\s*=\s*(['"])(.*?)\1""", attrs, re.I)
        if src_m:
            src = src_m.group(2).strip()
            if _is_external_ref(src):
                continue
            path = _resolve_local_asset(root, src, "JS")
            referenced_rel_paths.append(src)
            js_sources.append((src, path.read_text(encoding="utf-8")))
        elif body.strip():
            inline_js_idx += 1
            js_sources.append((f"index.html:<script#{inline_js_idx}>", body))

    return {
        "html": html,
        "html_bytes": len(html.encode("utf-8")),
        "html_lines": len(html.splitlines()),
        "referenced_paths": referenced_rel_paths,
        "css_sources": css_sources,
        "js_sources": js_sources,
        "combined_css": "\n".join(code for _, code in css_sources),
        "combined_js": "\n".join(code for _, code in js_sources),
    }


# ---------------------------------------------------------------------------
# Lexical Checkers (CSS & JS)
# ---------------------------------------------------------------------------

def check_css_syntax(css_text: str, label: str) -> None:
    i, n = 0, len(css_text)
    depth = 0
    while i < n:
        c = css_text[i]
        if c == "/" and i + 1 < n and css_text[i + 1] == "*":
            end = css_text.find("*/", i + 2)
            assert end != -1, f"Unclosed CSS block comment in {label}"
            i = end + 2
            continue
        if c in ('"', "'"):
            q = c
            i += 1
            while i < n and css_text[i] != q:
                i += 2 if css_text[i] == "\\" else 1
            assert i < n, f"Unclosed CSS string {q} in {label}"
            i += 1
            continue
        if c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
            assert depth >= 0, f"Extra closing '}}' in CSS {label} at offset {i}"
        i += 1
    assert depth == 0, f"Unclosed '{{' in CSS {label}: depth={depth}"


def scan_js_balance_and_top_funcs(code: str, label: str) -> list[str]:
    """Validate (), [], {} balance (handling comments, strings, regexes, nested template literals)
    and return list of top-level (depth == 0) `function name(` declarations."""
    i, n = 0, len(code)
    stack: list[str] = []
    pairs = {")": "(", "]": "[", "}": "{"}
    opens = {"(", "[", "{"}
    closes = {")", "]", "}"}
    tstack: list[int] = []
    prev_tok = ""
    top_funcs: list[str] = []

    while i < n:
        c = code[i]
        if c == "/" and i + 1 < n and code[i + 1] == "/":
            j = code.find("\n", i)
            i = n if j == -1 else j + 1
            continue
        if c == "/" and i + 1 < n and code[i + 1] == "*":
            j = code.find("*/", i + 2)
            assert j != -1, f"Unclosed block comment in {label}"
            i = j + 2
            continue
        if c in ('"', "'"):
            q = c
            i += 1
            while i < n and code[i] != q:
                i += 2 if code[i] == "\\" else 1
            assert i < n, f"Unclosed string {q} in {label}"
            i += 1
            prev_tok = "str"
            continue
        if c == "/" and prev_tok in ("", "(", "[", "{", ",", ";", ":", "=", "!", "?", "&", "|", "return", "op"):
            i += 1
            in_cls = False
            while i < n:
                if code[i] == "\\":
                    i += 2
                    continue
                if code[i] == "[":
                    in_cls = True
                elif code[i] == "]":
                    in_cls = False
                elif code[i] == "/" and not in_cls:
                    break
                i += 1
            assert i < n, f"Unclosed regex literal in {label}"
            i += 1
            while i < n and code[i].isalpha():
                i += 1
            prev_tok = "re"
            continue
        if c == "`":
            i += 1
            while i < n:
                if code[i] == "\\":
                    i += 2
                    continue
                if code[i] == "$" and i + 1 < n and code[i + 1] == "{":
                    stack.append("{")
                    tstack.append(len(stack))
                    i += 2
                    prev_tok = "{"
                    break
                if code[i] == "`":
                    i += 1
                    prev_tok = "str"
                    break
                i += 1
            else:
                raise AssertionError(f"Unclosed template literal in {label}")
            continue
        if c in opens:
            stack.append(c)
            prev_tok = c
        elif c in closes:
            assert stack and stack[-1] == pairs[c], f"Mismatch '{c}' in {label} at {i}, stack top={stack[-1:]}"
            if c == "}" and tstack and len(stack) == tstack[-1]:
                stack.pop()
                tstack.pop()
                i += 1
                while i < n:
                    if code[i] == "\\":
                        i += 2
                        continue
                    if code[i] == "$" and i + 1 < n and code[i + 1] == "{":
                        stack.append("{")
                        tstack.append(len(stack))
                        i += 2
                        prev_tok = "{"
                        break
                    if code[i] == "`":
                        i += 1
                        prev_tok = "str"
                        break
                    i += 1
                else:
                    raise AssertionError(f"Unclosed template literal after interpolation in {label}")
                continue
            stack.pop()
            prev_tok = c
        elif not c.isspace():
            if not stack and code.startswith("function", i) and (i == 0 or not (code[i - 1].isalnum() or code[i - 1] in "_$")):
                fn_m = re.match(r"function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(", code[i:])
                if fn_m:
                    top_funcs.append(fn_m.group(1))
            if code.startswith("return", i) and (i + 6 == n or not (code[i + 6].isalnum() or code[i + 6] in "_$")):
                prev_tok = "return"
                i += 6
                continue
            if c in "+-*/%&|^~=!<>,;:?":
                prev_tok = "op" if c not in ",;:?" else c
            else:
                prev_tok = "id"
        i += 1
    assert not stack, f"Unclosed delimiters in {label}: {stack}"
    return top_funcs


# ---------------------------------------------------------------------------
# Live JS Constant & Function Body Extractors
# ---------------------------------------------------------------------------

def _scan_js_value_end(code: str, start: int) -> int:
    """Starting at the beginning of a JS expression value, return index where expression ends."""
    i, n = start, len(code)
    stack: list[str] = []
    tstack: list[int] = []
    while i < n:
        c = code[i]
        if c == "/" and i + 1 < n and code[i + 1] == "/":
            j = code.find("\n", i)
            i = n if j == -1 else j + 1
            continue
        if c == "/" and i + 1 < n and code[i + 1] == "*":
            j = code.find("*/", i + 2)
            i = n if j == -1 else j + 2
            continue
        if c in ('"', "'"):
            q = c
            i += 1
            while i < n and code[i] != q:
                i += 2 if code[i] == "\\" else 1
            i += 1
            if not stack:
                return i
            continue
        if c == "`":
            i += 1
            while i < n:
                if code[i] == "\\":
                    i += 2
                    continue
                if code[i] == "$" and i + 1 < n and code[i + 1] == "{":
                    stack.append("{")
                    tstack.append(len(stack))
                    i += 2
                    break
                if code[i] == "`":
                    i += 1
                    if not stack:
                        return i
                    break
                i += 1
            continue
        if c in "([{":
            stack.append(c)
        elif c in ")]}":
            if stack:
                if c == "}" and tstack and len(stack) == tstack[-1]:
                    stack.pop()
                    tstack.pop()
                    i += 1
                    while i < n:
                        if code[i] == "\\":
                            i += 2
                            continue
                        if code[i] == "$" and i + 1 < n and code[i + 1] == "{":
                            stack.append("{")
                            tstack.append(len(stack))
                            i += 2
                            break
                        if code[i] == "`":
                            i += 1
                            break
                        i += 1
                    if not stack:
                        return i
                    continue
                stack.pop()
                if not stack and c in "]}":
                    return i + 1
            else:
                return i
        elif not stack and c in ";,\n":
            return i
        i += 1
    return n


def extract_js_const_raw(js_text: str, name: str) -> str:
    patterns = [
        rf"(?:^|[;\n])\s*(?:const|let|var)\s+{re.escape(name)}\s*=\s*",
        rf"(?:^|[;\n])\s*(?:const|let|var)\s+[^;\n{{}}]+,\s*{re.escape(name)}\s*=\s*",
        rf"(?:^|[;\n])\s*(?:CEP(?:\.[A-Za-z0-9_$]+)+)\.{re.escape(name)}\s*=\s*",
        rf"(?:^|[,\n{{])\s*{re.escape(name)}\s*:\s*",
    ]
    for pat in patterns:
        m = re.search(pat, js_text, re.M)
        if m:
            start = m.end()
            while start < len(js_text) and js_text[start].isspace():
                start += 1
            end = _scan_js_value_end(js_text, start)
            return js_text[start:end].strip()
    raise AssertionError(f"Could not find JS constant '{name}' in loaded scripts")


def parse_js_literal(raw: str) -> Any:
    """Safely convert a JS object/array/string/number literal (or `new Set([...])`) into Python via JSON."""
    s = raw.strip()
    set_m = re.match(r"^new\s+Set\s*\(([\s\S]*)\)$", s)
    if set_m:
        s = set_m.group(1).strip()

    # Tokenize string literals, comments, identifiers/keys, numbers cleanly
    out: list[str] = []
    i, n = 0, len(s)
    while i < n:
        c = s[i]
        if c == "/" and i + 1 < n and s[i + 1] == "/":
            j = s.find("\n", i)
            i = n if j == -1 else j + 1
            continue
        if c == "/" and i + 1 < n and s[i + 1] == "*":
            j = s.find("*/", i + 2)
            assert j != -1
            i = j + 2
            continue
        if c in ('"', "'"):
            q = c
            i += 1
            chars: list[str] = []
            while i < n and s[i] != q:
                if s[i] == "\\" and i + 1 < n:
                    nxt = s[i + 1]
                    if nxt == "'":
                        chars.append("'")
                    elif nxt == '"':
                        chars.append('\\"')
                    elif nxt in ('\\', '/', 'b', 'f', 'n', 'r', 't', 'u'):
                        chars.append("\\" + nxt)
                    else:
                        chars.append(nxt)
                    i += 2
                elif s[i] == '"':
                    chars.append('\\"')
                    i += 1
                else:
                    chars.append(s[i])
                    i += 1
            assert i < n, f"Unclosed JS literal string in: {raw[:60]}"
            i += 1
            out.append('"' + "".join(chars) + '"')
            continue
        # Check unquoted object key: IDENT or INT followed by ':'
        if c.isalpha() or c == "_" or c == "$":
            j = i
            while j < n and (s[j].isalnum() or s[j] in "_$"):
                j += 1
            word = s[i:j]
            k = j
            while k < n and s[k].isspace():
                k += 1
            if k < n and s[k] == ":":
                out.append(f'"{word}"')
                i = j
                continue
            out.append(word)
            i = j
            continue
        # Numeric key or leading-dot number
        if c.isdigit():
            j = i
            while j < n and (s[j].isdigit() or s[j] == "."):
                j += 1
            num_tok = s[i:j]
            k = j
            while k < n and s[k].isspace():
                k += 1
            if k < n and s[k] == ":":
                out.append(f'"{num_tok}"')
            else:
                out.append(num_tok)
            i = j
            continue
        if c == "." and i + 1 < n and s[i + 1].isdigit():
            j = i + 1
            while j < n and s[j].isdigit():
                j += 1
            out.append("0." + s[i + 1:j])
            i = j
            continue
        # Trailing commas before } or ]
        if c == ",":
            k = i + 1
            while k < n and s[k].isspace():
                k += 1
            if k < n and s[k] in "}]":
                i += 1
                continue
        out.append(c)
        i += 1

    json_str = "".join(out)
    try:
        return json.loads(json_str)
    except json.JSONDecodeError as exc:
        raise AssertionError(f"Failed parsing JS literal as JSON: {exc}\nRaw: {raw[:200]}\nConverted: {json_str[:200]}") from exc


def extract_constants(js_text: str) -> dict[str, Any]:
    names = [
        "KEY", "DEV_KEY", "DEV_HASH", "FLOOR_PCT", "SOILMAT", "HK",
        "barMass", "legacyMass", "FOOT_HOOK", "TIE_HOOK", "COL_TIE_HOOK",
        "FOOT_BARS", "TIE_BARS", "READY_CATS",
    ]
    extracted: dict[str, Any] = {}
    for name in names:
        raw = extract_js_const_raw(js_text, name)
        val = parse_js_literal(raw)
        # Normalize object keys to string (JSON naturally stores keys as strings)
        extracted[name] = val
    return extracted


def extract_function_body(js_text: str, fn_name: str) -> str:
    """Locate `function fn_name(...) { ... }` or arrow/method `fn_name = (...) => { ... }`."""
    pat = re.compile(rf"(?:\bfunction\s+{re.escape(fn_name)}\s*\(|\b{re.escape(fn_name)}\s*(?:=|:)\s*(?:function\s*)?\([^)]*\)\s*(?:=>)?\s*\{{)")
    m = pat.search(js_text)
    if not m:
        raise AssertionError(f"Function '{fn_name}' not found in loaded JS")
    brace_start = js_text.find("{", m.end() - 1)
    assert brace_start != -1, f"Opening brace not found for function '{fn_name}'"
    end_idx = _scan_js_value_end(js_text, brace_start)
    return js_text[brace_start:end_idx]


def normalize_ws(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def compute_formula_hashes(js_text: str) -> dict[str, str]:
    hashes: dict[str, str] = {}
    for fn_name in HASHED_FUNCTIONS:
        body = extract_function_body(js_text, fn_name)
        hashes[fn_name] = hashlib.sha256(normalize_ws(body).encode("utf-8")).hexdigest()[:16]
    return hashes


# ---------------------------------------------------------------------------
# Engineering Formulas & Geometry Replication (Using Live Extracted Constants)
# ---------------------------------------------------------------------------

def wt_live(code: str, bar_mass: dict[str, dict[str, float]], legacy_mass: dict[str, float]) -> float:
    fam = code[:2]
    size_str = code[2:]
    size = int(size_str)
    fam_map = bar_mass.get(fam, {})
    if size_str in fam_map:
        return float(fam_map[size_str])
    if size_str in legacy_mass:
        return float(legacy_mass[size_str])
    return 0.00617 * size * size


def hk_live(d: int, hk_table: dict[str, float]) -> float:
    key = str(d)
    if key in hk_table:
        return float(hk_table[key])
    return r2(0.016 * d)


def parse_bar(val: Any, default_fam: str = "DB") -> tuple[str, int]:
    m = re.match(r"^(DB|RB)(\d+)$", str(val))
    if m:
        return m.group(1), int(m.group(2))
    return default_fam, int(float(val))


def tri_pts(W: float, ch: float) -> list[list[float]]:
    S3 = math.sqrt(3.0)
    h = W * S3 / 2.0
    c = min(max(ch, 0.0), W * 0.48)
    if c > 1e-6:
        return [
            [-W / 2.0 + c, -h / 3.0],
            [W / 2.0 - c, -h / 3.0],
            [W / 2.0 - c / 2.0, -h / 3.0 + c * S3 / 2.0],
            [c / 2.0, 2.0 * h / 3.0 - c * S3 / 2.0],
            [-c / 2.0, 2.0 * h / 3.0 - c * S3 / 2.0],
            [-W / 2.0 + c / 2.0, -h / 3.0 + c * S3 / 2.0],
        ]
    return [[-W / 2.0, -h / 3.0], [W / 2.0, -h / 3.0], [0.0, 2.0 * h / 3.0]]


def signed_area_2d(pts: list[list[float]]) -> float:
    s = 0.0
    for i in range(len(pts)):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        s += a[0] * b[1] - b[0] * a[1]
    return s / 2.0


def poly_perim(pts: list[list[float]]) -> float:
    s = 0.0
    for i in range(len(pts)):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        s += math.hypot(b[0] - a[0], b[1] - a[1])
    return s


def tri_inset(W: float, ch: float, cov: float) -> list[list[float]] | None:
    S3 = math.sqrt(3.0)
    Wi = W - 2.0 * S3 * cov
    if Wi <= 0.04:
        return None
    ci = max(0.0, ch - 2.0 * cov / S3)
    return tri_pts(Wi, ci)


def clip_line_poly(poly: list[list[float]], ox: float, oy: float, dx: float, dy: float):
    t0, t1 = -1e9, 1e9
    for i in range(len(poly)):
        p, q = poly[i], poly[(i + 1) % len(poly)]
        ex, ey = q[0] - p[0], q[1] - p[1]
        den = ex * dy - ey * dx
        numv = ex * (oy - p[1]) - ey * (ox - p[0])
        if abs(den) < 1e-12:
            if numv < -1e-9:
                return None
        else:
            t = -numv / den
            if den > 0:
                t0 = max(t0, t)
            else:
                t1 = min(t1, t)
    if t1 - t0 <= 1e-6:
        return None
    return [[ox + t0 * dx, oy + t0 * dy], [ox + t1 * dx, oy + t1 * dy]]


def tri_bar_segments(W: float, ch: float, cov: float, cnt_dir: int):
    poly = tri_inset(W, ch, cov)
    if not poly or cnt_dir <= 0:
        return []
    S3 = math.sqrt(3.0)
    Wi = W - 2.0 * S3 * cov
    r_in = Wi / (2.0 * S3)
    band_w = max(0.08, Wi * S3 / 2.0 * 0.38)
    segs = []
    for d in range(3):
        th = d * 2.0 * math.pi / 3.0
        cd, sd = math.cos(th), math.sin(th)
        for i in range(cnt_dir):
            dist = band_w * 0.5 if cnt_dir == 1 else 0.02 + min(band_w, r_in * 1.35) * i / (cnt_dir - 1)
            u = -r_in + dist
            ox, oy = -u * sd, u * cd
            cl = clip_line_poly(poly, ox, oy, cd, sd)
            if cl:
                ln = math.hypot(cl[1][0] - cl[0][0], cl[1][1] - cl[0][1])
                if ln > 0.03:
                    segs.append({"dir": d, "a": cl[0], "b": cl[1], "len": ln})
    return segs


def sim_earthwork_pit(method: str, pct: float, gap: float, A: float, B: float, H: float, n: int,
                      sand: float = 0.0, lean: float = 0.0, ft: float = 0.0,
                      cw: float = 0.0, cl: float = 0.0, ch: float = 0.0) -> dict[str, Any]:
    pc = method == "pct"
    v = (A * B * H * (1.0 + pct / 100.0) if pc else (A + 2.0 * gap) * (B + 2.0 * gap) * H) * n
    d_one = A * B * (sand + lean + ft) + cw * cl * ch
    d = d_one * n
    back = v - d
    out: dict[str, Any] = {"excav": f2(v)}
    if d > 0 and back > 0:
        out["displace"] = f2(d)
        out["backfill"] = f2(back)
    return out


def sim_earthwork_fill(consts: dict[str, Any], shape: str, mode: str, mat: str, h: float, **dims: float) -> dict[str, Any]:
    soilmat = consts["SOILMAT"]
    mt = soilmat.get(mat, soilmat["soil"])
    fp = float(mt[1] if mode == "machine" else mt[2])
    if shape == "circle":
        r = dims["d"] / 2.0
        v0 = 3.14 * r * r * h
    elif shape == "prism":
        a1 = dims["tw"] * dims["tl"]
        a2 = dims["bw"] * dims["bl"]
        v0 = (a1 + a2 + math.sqrt(a1 * a2)) * h / 3.0
    else:
        v0 = dims["w"] * dims["l"] * h
    vq = v0 * (1.0 + fp / 100.0)
    return {"V0": f2(v0), "pct": fp, "VQ": f2(vq)}


def sim_footing(consts: dict[str, Any], g: dict[str, Any]) -> dict[str, Any]:
    floor_pct = consts["FLOOR_PCT"]
    bar_mass = consts["barMass"]
    legacy_mass = consts["legacyMass"]
    fs = g.get("fshape", "rect")
    W = float(g["W"])
    L = W if fs in ("circle", "tri") else float(g["L"])
    t = float(g["t"])
    n = int(round(float(g["n"])))
    sand = float(g.get("sand", 0.0))
    lean = float(g.get("lean", 0.0))
    fl = int(g.get("fl", 1))
    pct = float(floor_pct.get(str(fl), 80))
    C = float(g["C"])
    H = float(g["H"])
    ch = min(max(float(g.get("ch", 0.0)), 0.0), W * 0.45) if fs == "tri" else 0.0
    t1 = min(max(float(g.get("t1", t)), 0.05), max(t, 0.05)) if fs == "trap" else t
    tw = min(max(float(g.get("tw", W)), 0.15), max(W, 0.15)) if fs == "trap" else W
    tl = min(max(float(g.get("tl", L)), 0.15), max(L, 0.15)) if fs == "trap" else L
    layers = 2 if (fs == "comb" and int(g.get("layers", 1)) == 2) else 1

    form_h = t
    if fs == "tri":
        S3 = math.sqrt(3.0)
        area = (S3 / 4.0) * (W * W - 3.0 * ch * ch)
        perim = 3.0 * (W - ch)
        form_perim = perim
        conc1 = area * t
    elif fs == "trap":
        area = W * L
        perim = 2.0 * (W + L)
        form_perim = perim
        form_h = t1
        a2 = tw * tl
        ts = max(0.0, t - t1)
        conc1 = area * t1 + (area + a2 + math.sqrt(area * a2)) * ts / 3.0
    elif fs == "circle":
        rad = W / 2.0
        area = math.pi * rad * rad
        perim = math.pi * W
        form_perim = perim
        conc1 = area * t
    elif fs == "strip":
        area = W * L
        perim = 2.0 * (W + L)
        form_perim = 2.0 * L
        conc1 = area * t
    else:
        area = W * L
        perim = 2.0 * (W + L)
        form_perim = perim
        conc1 = area * t

    pile_qty = int(round(float(g.get("pileN", 0)))) * n if (g.get("ftype") == "pile" and g.get("pileN", 0) > 0) else 0
    sand_qty = area * sand * n * 1.25 if sand > 0 else 0.0
    lean_qty = area * lean * n if lean > 0 else 0.0
    conc_qty = conc1 * n
    form_area = form_perim * form_h * n
    batten = form_area * (pct / 100.0) * 0.30
    nails = form_area * 0.25

    eff_h = t1 if fs == "trap" else t
    bend_leg = 2.0 * max(0.0, eff_h - 2.0 * C) if g.get("shape") == "bent" else 0.0
    sp = float(g.get("sp", 0.0))
    mass = wt_live(g["bar"], bar_mass, legacy_mass)

    len_w = len_l = main_len = main_wt = tie_cut = tie_len = tie_wt = 0.0
    cnt_w = cnt_l = 0
    if fs == "tri":
        band_w = max(0.08, (W - 2.0 * math.sqrt(3.0) * C) * math.sqrt(3.0) / 2.0 * 0.38)
        cnt_dir = math.ceil(band_w / sp - 1e-9) + 1 if (g.get("mode") == "spacing" and sp > 0) else int(round(float(g["nx"])))
        segs = tri_bar_segments(W, ch, C, cnt_dir)
        sum_tri = 0.0
        max_seg = 0.0
        for sg in segs:
            max_seg = max(max_seg, sg["len"])
            sum_tri += r2(sg["len"] + bend_leg + 2.0 * H)
        len_w = r2(max_seg + bend_leg + 2.0 * H) if max_seg > 0 else 0.0
        len_l = len_w
        cnt_w, cnt_l = cnt_dir, cnt_dir * 2
        main_len = sum_tri * n
    elif fs == "circle":
        Re = max(0.05, W / 2.0 - C)
        cnt_dir = math.ceil(W / sp - 1e-9) + 1 if (g.get("mode") == "spacing" and sp > 0) else int(round(float(g["nx"])))
        cnt_w = cnt_l = cnt_dir
        sum1 = 0.0
        for i in range(cnt_dir):
            y = 0.0 if cnt_dir == 1 else -Re + (2.0 * Re) * (i + 0.5) / cnt_dir
            ch_len = 2.0 * math.sqrt(max(0.0, Re * Re - y * y))
            sum1 += r2(ch_len + bend_leg + 2.0 * H)
        len_w = r2(2.0 * Re + bend_leg + 2.0 * H)
        len_l = len_w
        main_len = sum1 * 2.0 * n
    elif fs == "strip":
        len_w = r2(max(0.05, W - 2.0 * C) + bend_leg + 2.0 * H)
        len_l = r2(max(0.05, L - 2.0 * C) + 2.0 * H)
        cnt_w = math.ceil(L / sp - 1e-9) + 1 if (g.get("mode") == "spacing" and sp > 0) else int(round(float(g["nx"])))
        cnt_l = int(round(float(g["longN"])))
        main_len = (len_w * cnt_w + len_l * cnt_l) * n
    else:
        len_w = r2(max(0.0, W - 2.0 * C) + bend_leg + 2.0 * H)
        len_l = r2(max(0.0, L - 2.0 * C) + bend_leg + 2.0 * H)
        if g.get("mode") == "spacing" and sp > 0:
            cnt_w = math.ceil(L / sp - 1e-9) + 1
            cnt_l = math.ceil(W / sp - 1e-9) + 1
        else:
            cnt_w = int(round(float(g["nx"])))
            cnt_l = int(round(float(g["ny"])))
        main_len = (len_w * cnt_w + len_l * cnt_l) * layers * n

    main_wt = main_len * mass
    if float(g.get("tieN", 0)) > 0 and fs != "strip":
        tn = int(round(float(g["tieN"])))
        th = float(g["tieH"])
        if fs == "tri":
            ip = tri_inset(W, ch, C)
            tie_cut = r2(max(0.1, poly_perim(ip) + 2.0 * th)) if ip else 0.0
        elif fs == "circle":
            tie_cut = r2(math.pi * max(0.1, W - 2.0 * C) + 2.0 * th)
        else:
            tie_cut = r2(2.0 * (W + L) - 8.0 * C + 2.0 * th)
        tie_len = tie_cut * tn * n
        t_mass = wt_live(g["tieBar"], bar_mass, legacy_mass)
        tie_wt = tie_len * t_mass
    wire = (main_wt + tie_wt) * 0.03

    return {
        "area": f2(area),
        "perim": f2(perim),
        "pileQty": pile_qty,
        "sandQty": f2(sand_qty),
        "leanQty": f2(lean_qty),
        "concQty": f2(conc_qty),
        "formArea": f2(form_area),
        "batten": f2(batten),
        "nails": f2(nails),
        "lenW": len_w,
        "lenL": len_l,
        "cntW": cnt_w,
        "cntL": cnt_l,
        "mainLen": f2(main_len),
        "mainWt": f2(main_wt),
        "tieCut": tie_cut,
        "tieLen": f2(tie_len),
        "tieWt": f2(tie_wt),
        "wire": f2(wire),
    }


def sim_column(consts: dict[str, Any], g: dict[str, Any]) -> dict[str, Any]:
    floor_pct = consts["FLOOR_PCT"]
    bar_mass = consts["barMass"]
    legacy_mass = consts["legacyMass"]
    PI = 3.14
    is_ped = g["ctype"] == "pedestal"
    is_circ = g["cshape"] == "circle"
    W = float(g["W"])
    L = W if is_circ else float(g["L"])
    H = float(g["H"])
    n = int(round(float(g["n"])))
    fl = int(g["fl"])
    pct = float(floor_pct.get(str(fl), 80))
    r = W / 2.0
    area = PI * r * r if is_circ else W * L
    perim = 2.0 * PI * r if is_circ else 2.0 * (W + L)
    conc_qty = area * H * n
    form_area = perim * H * n
    batten = form_area * (pct / 100.0) * 0.30
    nails = form_area * 0.25

    bar_n = int(round(float(g["barN"])))
    C = float(g["C"])
    hk_val = float(g["hook"])
    tf = float(g.get("tf", 0.2))
    fb = float(g.get("fb", 1.5))
    cf = float(g.get("cf", 0.075))
    h_tot = H + tf if is_ped else H

    if is_ped:
        a_eff = max(0.0, h_tot - cf)
        main_cut = r2(max(0.0, a_eff + fb / 3.0 + hk_val))
    else:
        main_cut = r2(max(0.0, H - 2.0 * C + 2.0 * hk_val))
    main_len = main_cut * bar_n * n
    main_wt = main_len * wt_live(g["bar"], bar_mass, legacy_mass)

    sp = float(g["tieSp"])
    th = float(g["tieH"])
    perim_tie = r2(perim) if is_circ else perim
    tie_cut = r2(max(0.0, perim_tie - 8.0 * C + 2.0 * th))
    tie_cnt = math.ceil(h_tot / sp - 1e-9) + 1
    tie_len = tie_cut * tie_cnt * n
    tie_wt = tie_len * wt_live(g["tieBar"], bar_mass, legacy_mass)
    wire = (main_wt + tie_wt) * 0.03

    return {
        "concQty": f2(conc_qty),
        "formArea": f2(form_area),
        "batten": f2(batten),
        "nails": f2(nails),
        "mainCut": main_cut,
        "mainLen": f2(main_len),
        "mainWt": f2(main_wt),
        "tieCut": tie_cut,
        "tieCnt": tie_cnt,
        "tieLen": f2(tie_len),
        "tieWt": f2(tie_wt),
        "wire": f2(wire),
    }


BEAM_DEFAULTS = {
    "type": "B", "b": 0.2, "h": 0.4, "W": 0.2, "C": 0.03, "pct": 60,
    "tn": 3, "td": 16, "tn2": 0, "bn": 3, "bd": 16, "bn2": 0, "layerGap": 0.025,
    "kn": 0, "kd": 16, "sn": 2, "sd": 12, "sm": "book", "sf": 0.75, "sh": 0,
    "zd": 6, "zs": 0.2, "zh": 0.07, "zf": "plain",
}


def sim_beam(consts: dict[str, Any], overrides: dict[str, Any], spans: list[dict[str, Any]]) -> dict[str, Any]:
    v = {**BEAM_DEFAULTS, **overrides}
    hk_table = consts["HK"]
    bar_mass = consts["barMass"]
    legacy_mass = consts["legacyMass"]
    b, h, W, C, ty = float(v["b"]), float(v["h"]), float(v["W"]), float(v["C"]), str(v["type"])
    bars: dict[str, float] = {}
    total_len = sum(float(sp["L"]) * float(sp["n"]) for sp in spans)

    def add_bar(code: str, cut: float, count: float, n_spans: float) -> None:
        if count <= 0:
            return
        bars[code] = bars.get(code, 0.0) + cut * count * n_spans

    for sp in spans:
        L = float(sp["L"])
        n = float(sp["n"])
        if not L or not n:
            continue
        for cnt_k, size_k in (("tn", "td"), ("bn", "bd")):
            fam, dia = parse_bar(v[size_k], "DB")
            H = hk_live(dia, hk_table)
            add_bar(f"{fam}{dia}", max(0.0, r2(L + W - 2.0 * C + 2.0 * H)), float(v[cnt_k]), n)
        if float(v["kn"]) > 0:
            fam, dia = parse_bar(v["kd"], "DB")
            B_val = max(0.0, h - 2.0 * C)
            H = hk_live(dia, hk_table)
            diag = r2(B_val * math.sqrt(2.0))
            cut_k = max(0.0, r2(L - 2.0 * B_val + W - 2.0 * C + 2.0 * H + 2.0 * diag))
            add_bar(f"{fam}{dia}", cut_k, float(v["kn"]), n)
        if float(v["sn"]) > 0:
            fam, dia = parse_bar(v["sd"], "DB")
            if v["sm"] == "mid":
                cut_s = max(0.0, r2(L * float(v["sf"]) + 2.0 * float(v["sh"])))
            else:
                H = hk_live(dia, hk_table)
                rim = max(0.0, r2((L / 4.0 + W / 2.0 - C + 2.0 * H) * 2.0))
                mid = max(0.0, r2(2.0 * L / 3.0))
                cut_s = max(0.0, r2(rim + mid + 2.0 * H))
            add_bar(f"{fam}{dia}", cut_s, float(v["sn"]), n)
        if float(v["zs"]) > 0:
            spacing = float(v["zs"])
            hook = float(v["zh"])
            cnt = math.ceil(L / spacing + 1.0 - 1e-9)
            cut_z = max(0.0, r2((h + b) * 2.0 - 8.0 * C + 2.0 * hook))
            add_bar(f"RB{int(float(v['zd']))}", cut_z, cnt, n)

    conc_qty = b * h * total_len
    form_area = 2.0 * h * total_len if ty == "GB" else (b + 2.0 * h) * total_len
    batten = form_area * float(v["pct"]) / 100.0 * 0.3
    props = 0 if ty == "GB" else math.ceil(total_len - 1e-9)
    nails = form_area * 0.25

    bar_out: dict[str, dict[str, float]] = {}
    steel_wt = 0.0
    for code, blen in bars.items():
        if blen <= 0:
            continue
        mass = wt_live(code, bar_mass, legacy_mass)
        w = blen * mass
        steel_wt += w
        bar_out[code] = {"len": f2(blen), "wt": f2(w)}
    wire = steel_wt * 0.03

    return {
        "len": f2(total_len),
        "concQty": f2(conc_qty),
        "formArea": f2(form_area),
        "batten": f2(batten),
        "props": props,
        "nails": f2(nails),
        "bars": bar_out,
        "wire": f2(wire),
    }


def sim_boq_summary(M: float = 100000.0, L: float = 50000.0, ovh: float = 12.0, cont: float = 3.0, vat: float = 7.0, area: float = 150.0) -> dict[str, float]:
    D = M + L
    ov = D * ovh / 100.0
    ct = D * cont / 100.0
    pre = D + ov + ct
    v = pre * vat / 100.0
    T = pre + v
    return {
        "direct": f2(D),
        "ov": f2(ov),
        "cont": f2(ct),
        "pre": f2(pre),
        "vat": f2(v),
        "total": f2(T),
        "perSqm": f2(T / area),
    }


# ---------------------------------------------------------------------------
# Case Definitions (Exact Preset Inputs Matching index.html)
# ---------------------------------------------------------------------------

EARTHWORK_CASES = {
    "e31": {"kind": "pit", "method": "pct", "pct": 30, "gap": 0.5, "A": 1.2, "B": 1.2, "H": 1.3, "n": 15, "sand": 0.05, "lean": 0.05, "ft": 0.2, "cw": 0.2, "cl": 0.2, "ch": 1.0},
    "e32": {"kind": "pit", "method": "pct", "pct": 30, "gap": 0.5, "A": 0.66, "B": 0.66, "H": 0.52, "n": 1},
    "e33": {"kind": "pit", "method": "gap", "pct": 30, "gap": 0.5, "A": 1.2, "B": 1.2, "H": 1.3, "n": 15, "sand": 0.05, "lean": 0.05, "ft": 0.2, "cw": 0.2, "cl": 0.2, "ch": 1.0},
    "e35": {"kind": "fill", "shape": "circle", "mode": "machine", "mat": "laterite", "d": 100.0, "h": 1.5},
    "e36": {"kind": "fill", "shape": "prism", "mode": "machine", "mat": "laterite", "tw": 17.0, "tl": 24.0, "bw": 8.0, "bl": 16.0, "h": 1.5},
}

FOOTING_CASES = {
    "e41": {"fshape": "rect", "ftype": "shallow", "fl": 1, "W": 1.5, "L": 1.5, "t": 0.2, "n": 15, "sand": 0.05, "lean": 0.05, "pileN": 0, "shape": "flat", "bar": "DB12", "mode": "spacing", "sp": 0.2, "nx": 9, "ny": 9, "C": 0.075, "H": 0.19, "tieBar": "RB6", "tieN": 0, "tieH": 0.06},
    "e42": {"fshape": "rect", "ftype": "shallow", "fl": 2, "W": 1.6, "L": 2.0, "t": 0.3, "n": 7, "sand": 0.1, "lean": 0.1, "pileN": 0, "shape": "flat", "bar": "DB16", "mode": "spacing", "sp": 0.25, "nx": 9, "ny": 8, "C": 0.075, "H": 0.25, "tieBar": "RB6", "tieN": 0, "tieH": 0.06},
    "e43": {"fshape": "rect", "ftype": "pile", "fl": 2, "W": 0.8, "L": 0.8, "t": 0.6, "n": 9, "sand": 0.1, "lean": 0.1, "pileN": 1, "shape": "bent", "bar": "DB25", "mode": "count", "sp": 0.15, "nx": 6, "ny": 6, "C": 0.075, "H": 0.42, "tieBar": "RB9", "tieN": 1, "tieH": 0.08},
    "t_tri": {"fshape": "tri", "ftype": "pile", "fl": 2, "W": 1.80, "L": 1.80, "ch": 0.45, "t": 0.60, "n": 6, "sand": 0.10, "lean": 0.10, "pileN": 3, "shape": "bent", "bar": "DB16", "mode": "count", "sp": 0.15, "nx": 4, "ny": 4, "C": 0.075, "H": 0.25, "tieBar": "RB9", "tieN": 1, "tieH": 0.08},
    "t_trap": {"fshape": "trap", "ftype": "shallow", "fl": 1, "W": 1.80, "L": 1.80, "t": 0.45, "t1": 0.20, "tw": 0.45, "tl": 0.45, "n": 8, "sand": 0.05, "lean": 0.05, "pileN": 0, "shape": "flat", "bar": "DB16", "mode": "spacing", "sp": 0.20, "nx": 9, "ny": 9, "C": 0.075, "H": 0.25, "tieBar": "RB6", "tieN": 0, "tieH": 0.06},
    "t_comb": {"fshape": "comb", "ftype": "shallow", "fl": 2, "W": 1.40, "L": 3.20, "colSp": 1.80, "layers": 2, "t": 0.40, "n": 2, "sand": 0.10, "lean": 0.10, "pileN": 0, "shape": "flat", "bar": "DB16", "mode": "spacing", "sp": 0.20, "nx": 16, "ny": 7, "C": 0.075, "H": 0.25, "tieBar": "RB6", "tieN": 0, "tieH": 0.06},
    "t_strip": {"fshape": "strip", "ftype": "shallow", "fl": 1, "W": 0.80, "L": 10.00, "longN": 4, "t": 0.25, "n": 1, "sand": 0.05, "lean": 0.05, "pileN": 0, "shape": "flat", "bar": "DB12", "mode": "spacing", "sp": 0.20, "nx": 51, "ny": 4, "C": 0.05, "H": 0.19, "tieBar": "RB6", "tieN": 0, "tieH": 0.06},
    "t_circ": {"fshape": "circle", "ftype": "shallow", "fl": 1, "W": 1.60, "L": 1.60, "t": 0.35, "n": 4, "sand": 0.05, "lean": 0.05, "pileN": 0, "shape": "flat", "bar": "DB12", "mode": "spacing", "sp": 0.20, "nx": 9, "ny": 9, "C": 0.075, "H": 0.19, "tieBar": "RB6", "tieN": 0, "tieH": 0.06},
}

COLUMN_CASES = {
    "e51": {"ctype": "pedestal", "cshape": "rect", "fl": 3, "W": 0.25, "L": 0.25, "H": 1.00, "n": 15, "tf": 0.20, "fb": 1.50, "cf": 0.075, "bar": "DB16", "barN": 6, "C": 0.035, "hook": 0.25, "tieBar": "RB6", "tieSp": 0.20, "tieH": 0.07},
    "e52": {"ctype": "floor", "cshape": "rect", "fl": 1, "W": 0.20, "L": 0.20, "H": 3.20, "n": 12, "tf": 0.20, "fb": 1.50, "cf": 0.075, "bar": "DB12", "barN": 4, "C": 0.035, "hook": 0.19, "tieBar": "RB6", "tieSp": 0.15, "tieH": 0.07},
    "e53": {"ctype": "floor", "cshape": "circle", "fl": 2, "W": 0.30, "L": 0.30, "H": 3.00, "n": 9, "tf": 0.20, "fb": 1.50, "cf": 0.075, "bar": "DB20", "barN": 6, "C": 0.035, "hook": 0.15, "tieBar": "RB9", "tieSp": 0.15, "tieH": 0.08},
    "t_c8": {"ctype": "floor", "cshape": "rect", "fl": 3, "W": 0.30, "L": 0.30, "H": 3.50, "n": 8, "tf": 0.25, "fb": 1.60, "cf": 0.075, "bar": "DB16", "barN": 8, "C": 0.035, "hook": 0.25, "tieBar": "RB9", "tieSp": 0.15, "tieH": 0.08},
}

BEAM_CASES = {
    "gb1": {"v": {"type": "GB", "b": 0.15, "h": 0.4, "W": 0.15, "pct": 80, "tn": 2, "td": 12, "bn": 3, "bd": 12, "kn": 0, "sn": 0, "zd": 6, "zs": 0.15}, "sp": [{"L": 4, "n": 4}, {"L": 3.5, "n": 6}]},
    "gb2": {"v": {"type": "GB", "b": 0.2, "h": 0.4, "W": 0.2, "pct": 80, "tn": 2, "td": 16, "bn": 3, "bd": 12, "kn": 2, "kd": 16, "sn": 0, "zd": 6, "zs": 0.15}, "sp": [{"L": 1.5, "n": 3}]},
    "b1": {"v": {}, "sp": [{"L": 3.5, "n": 13}, {"L": 3, "n": 3}]},
    "detail1": {"v": {"b": 0.20, "h": 0.40, "tn": 2, "td": 12, "bn": 2, "bd": 16, "sn": 2, "sd": 16, "sm": "mid", "sf": 0.75, "sh": 0, "zd": 6, "zs": 0.15, "zf": "hooks"}, "sp": [{"L": 3.5, "n": 1}]},
    "detail2": {"v": {"b": 0.20, "h": 0.45, "tn": 5, "td": 16, "tn2": 2, "bn": 5, "bd": 16, "bn2": 2, "sn": 0, "zd": 9, "zs": 0.15, "zf": "hooks"}, "sp": [{"L": 3.5, "n": 1}]},
}


def compute_all_golden_master(consts: dict[str, Any]) -> dict[str, Any]:
    ew = {}
    for k, cfg in EARTHWORK_CASES.items():
        if cfg["kind"] == "pit":
            params = {pk: pv for pk, pv in cfg.items() if pk != "kind"}
            ew[k] = sim_earthwork_pit(**params)
        else:
            params = {pk: pv for pk, pv in cfg.items() if pk != "kind"}
            ew[k] = sim_earthwork_fill(consts, **params)

    ft = {k: sim_footing(consts, cfg) for k, cfg in FOOTING_CASES.items()}
    col = {k: sim_column(consts, cfg) for k, cfg in COLUMN_CASES.items()}
    bm = {k: sim_beam(consts, cfg["v"], cfg["sp"]) for k, cfg in BEAM_CASES.items()}
    return {
        "earthwork": ew,
        "footing": ft,
        "column": col,
        "beam": bm,
        "boq_summary": sim_boq_summary(),
    }


def check_geometry_invariants() -> None:
    # 1. triPts CCW winding
    assert signed_area_2d(tri_pts(1.80, 0.45)) > 0, "triPts(1.80, 0.45) must be CCW"
    assert signed_area_2d(tri_pts(1.80, 0.0)) > 0, "triPts(1.80, 0.0) must be CCW"

    # 2. Clipped triangular footing rebar clearance >= 0.0749m
    outer_tri = tri_pts(1.80, 0.45)
    segs = tri_bar_segments(1.80, 0.45, 0.075, 4)
    assert len(segs) == 12, f"Expected 12 clipped bars (3x4), got {len(segs)}"
    for sg in segs:
        for pt in (sg["a"], sg["b"]):
            for i in range(len(outer_tri)):
                p, q = outer_tri[i], outer_tri[(i + 1) % len(outer_tri)]
                ex, ey = q[0] - p[0], q[1] - p[1]
                elen = math.hypot(ex, ey)
                dist_in = (ex * (pt[1] - p[1]) - ey * (pt[0] - p[0])) / elen
                assert dist_in >= 0.0749, f"Bar point {pt} violates clearance at edge {i}: {dist_in}"

    # 3. Trap footing bent bar height clamp uses t1 (0.20), not t (0.45)
    trap_eff_h = 0.20
    trap_bend = 2.0 * max(0.0, trap_eff_h - 2.0 * 0.075)
    assert abs(trap_bend - 0.10) < 1e-9, f"Expected trap bent leg 0.10, got {trap_bend}"

    # 4. 3D isometric projection viewport bounds across 8 yaw angles for all 6 shapes
    VW, VH = 460.0, 300.0
    shapes = [
        ("rect", 1.5, 1.5, 0.2), ("tri", 1.8, 1.8, 0.6), ("trap", 1.8, 1.8, 0.45),
        ("comb", 1.4, 3.2, 0.4), ("strip", 0.8, 10.0, 0.25), ("circle", 1.6, 1.6, 0.35),
    ]
    for sh, W, L, t in shapes:
        Lvis = min(L, max(W * 3.2, 2.4)) if sh == "strip" else L
        hw, hl = W / 2.0, Lvis / 2.0
        if sh == "tri":
            base_ring = tri_pts(W, 0.45)
        elif sh == "circle":
            base_ring = [[hw * math.cos(2.0 * math.pi * i / 24), hw * math.sin(2.0 * math.pi * i / 24)] for i in range(24)]
        else:
            base_ring = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]]
        colH = max(0.32, min(W, Lvis) * 0.40)
        cw, cl = min(0.26, W * 0.30), min(0.26, Lvis * 0.30)
        for yaw in (0, 38, 90, 135, 180, 225, 270, 315):
            yr, pr = yaw * math.pi / 180.0, 28.0 * math.pi / 180.0
            cy, sy, cp, sp = math.cos(yr), math.sin(yr), math.cos(pr), math.sin(pr)
            rot = lambda x, y, z: (x * cy - y * sy, -z * cp - (x * sy + y * cy) * sp)
            pts = [rot(vx, vy, z) for vx, vy in base_ring for z in (0.0, t)]
            pts += [rot(x, y, t + colH) for x in (-cw / 2.0, cw / 2.0) for y in (-cl / 2.0, cl / 2.0)]
            x0, x1 = min(p[0] for p in pts), max(p[0] for p in pts)
            y0, y1 = min(p[1] for p in pts), max(p[1] for p in pts)
            sc = min((VW - 132.0) / max(x1 - x0, 0.2), (VH - 82.0) / max(y1 - y0, 0.2))
            ox = VW / 2.0 - (x0 + x1) / 2.0 * sc
            oy = VH / 2.0 - (y0 + y1) / 2.0 * sc + 4.0
            for vx, vy in base_ring:
                for z in (0.0, t):
                    rx, ry = rot(vx, vy, z)
                    px, py = ox + rx * sc, oy + ry * sc
                    assert 10.0 <= px <= VW - 10.0 and 10.0 <= py <= VH - 10.0, (
                        f"{sh} yaw={yaw} out of bounds: ({px:.1f}, {py:.1f})"
                    )


def self_audit_reference_values(gm: dict[str, Any]) -> None:
    """Assert generated baseline values agree with verified textbook/engineering references in index.html."""
    ew, ft, col, bm, boq = gm["earthwork"], gm["footing"], gm["column"], gm["beam"], gm["boq_summary"]

    # Earthwork
    assert ew["e31"] == {"excav": 36.5, "displace": 7.08, "backfill": 29.42}, ew["e31"]
    assert ew["e32"] == {"excav": 0.29}, ew["e32"]
    assert ew["e33"] == {"excav": 94.38, "displace": 7.08, "backfill": 87.3}, ew["e33"]
    assert ew["e35"] == {"V0": 11775.0, "pct": 60.0, "VQ": 18840.0}, ew["e35"]
    assert ew["e36"] == {"V0": 382.26, "pct": 60.0, "VQ": 611.62}, ew["e36"]

    # Footing e41..e43
    assert ft["e41"]["sandQty"] == 2.11 and ft["e41"]["leanQty"] == 1.69 and ft["e41"]["concQty"] == 6.75
    assert ft["e41"]["formArea"] == 18.0 and ft["e41"]["batten"] == 4.32 and ft["e41"]["nails"] == 4.5
    assert ft["e41"]["mainLen"] == 467.1 and ft["e41"]["mainWt"] == 414.78 and ft["e41"]["wire"] == 12.44

    assert ft["e42"]["sandQty"] == 2.8 and ft["e42"]["leanQty"] == 2.24 and ft["e42"]["concQty"] == 6.72
    assert ft["e42"]["formArea"] == 15.12 and ft["e42"]["batten"] == 3.18 and ft["e42"]["nails"] == 3.78
    assert ft["e42"]["mainLen"] == 254.45 and ft["e42"]["mainWt"] == 401.52 and ft["e42"]["wire"] == 12.05

    assert ft["e43"]["pileQty"] == 9 and ft["e43"]["sandQty"] == 0.72 and ft["e43"]["leanQty"] == 0.58
    assert ft["e43"]["concQty"] == 3.46 and ft["e43"]["formArea"] == 17.28 and ft["e43"]["batten"] == 3.63
    assert ft["e43"]["nails"] == 4.32 and ft["e43"]["mainLen"] == 258.12 and ft["e43"]["mainWt"] == 994.54
    assert ft["e43"]["tieLen"] == 24.84 and ft["e43"]["tieWt"] == 12.4 and ft["e43"]["wire"] == 30.21

    # Column e51..e53
    assert col["e51"] == {
        "concQty": 0.94, "formArea": 15.0, "batten": 2.7, "nails": 3.75,
        "mainCut": 1.88, "mainLen": 169.2, "mainWt": 267.0,
        "tieCut": 0.86, "tieCnt": 7, "tieLen": 90.3, "tieWt": 20.05, "wire": 8.61,
    }, col["e51"]
    assert col["e52"] == {
        "concQty": 1.54, "formArea": 30.72, "batten": 7.37, "nails": 7.68,
        "mainCut": 3.51, "mainLen": 168.48, "mainWt": 149.61,
        "tieCut": 0.66, "tieCnt": 23, "tieLen": 182.16, "tieWt": 40.44, "wire": 5.7,
    }, col["e52"]
    assert col["e53"] == {
        "concQty": 1.91, "formArea": 25.43, "batten": 5.34, "nails": 6.36,
        "mainCut": 3.23, "mainLen": 174.42, "mainWt": 430.12,
        "tieCut": 0.82, "tieCnt": 21, "tieLen": 154.98, "tieWt": 77.34, "wire": 15.22,
    }, col["e53"]

    # Beam gb1, gb2, b1
    assert bm["gb1"]["concQty"] == 2.22 and bm["gb1"]["formArea"] == 29.6 and bm["gb1"]["nails"] == 7.4 and bm["gb1"]["props"] == 0
    assert bm["gb1"]["bars"]["DB12"]["len"] == 208.5 and bm["gb1"]["bars"]["RB6"]["len"] == 262.0
    assert bm["gb2"]["concQty"] == 0.36 and bm["gb2"]["formArea"] == 3.6 and bm["gb2"]["props"] == 0
    assert bm["gb2"]["bars"]["DB12"]["len"] == 18.18 and bm["gb2"]["bars"]["DB16"]["len"] == 27.36 and bm["gb2"]["bars"]["RB6"]["len"] == 36.3
    assert bm["b1"]["concQty"] == 4.36 and bm["b1"]["formArea"] == 54.5 and bm["b1"]["batten"] == 9.81
    assert bm["b1"]["props"] == 55 and bm["b1"]["nails"] == 13.63
    assert bm["b1"]["bars"]["DB16"]["len"] == 388.44 and bm["b1"]["bars"]["DB12"]["len"] == 168.04 and bm["b1"]["bars"]["RB6"]["len"] == 324.5

    # BOQ summary
    assert boq == {
        "direct": 150000.0, "ov": 18000.0, "cont": 4500.0,
        "pre": 172500.0, "vat": 12075.0, "total": 184575.0, "perSqm": 1230.5,
    }, boq


# ---------------------------------------------------------------------------
# The 8 Automated Verification Checks
# ---------------------------------------------------------------------------

def check_files_and_paths(root: pathlib.Path, assets: dict[str, Any]) -> None:
    assert (root / ".nojekyll").is_file(), "Missing .nojekyll file required for GitHub Pages"
    assert (root / "serve.py").is_file(), "Missing serve.py local dev server"
    exclude_path = root / ".git" / "info" / "exclude"
    assert exclude_path.is_file(), "Missing .git/info/exclude"
    exclude_lines = [ln.strip() for ln in exclude_path.read_text(encoding="utf-8").splitlines() if ln.strip() and not ln.strip().startswith("#")]
    assert "serve.py" in exclude_lines, "serve.py is missing from .git/info/exclude"
    print(f"[PASS] Check 1: Files & relative paths OK ({len(assets['referenced_paths'])} external local assets)")


def check_syntax_balance(assets: dict[str, Any]) -> None:
    for label, css_code in assets["css_sources"]:
        check_css_syntax(css_code, label)
    assert "@media print" in assets["combined_css"], "Missing @media print rules in CSS"

    global_funcs: list[str] = []
    for label, js_code in assets["js_sources"]:
        top = scan_js_balance_and_top_funcs(js_code, label)
        dups_local = sorted({fn for fn in top if top.count(fn) > 1})
        assert not dups_local, f"Duplicate top-level functions in {label}: {dups_local}"
        global_funcs.extend(top)
    dups_global = sorted({fn for fn in global_funcs if global_funcs.count(fn) > 1})
    assert not dups_global, f"Duplicate global functions across scripts: {dups_global}"
    print(f"[PASS] Check 2: CSS & JS syntax balanced ({len(assets['css_sources'])} CSS, {len(assets['js_sources'])} JS sources)")


def check_constants(consts: dict[str, Any], baseline: dict[str, Any]) -> None:
    expected = baseline["constants"]
    for k, exp_v in expected.items():
        got_v = consts.get(k)
        if k == "READY_CATS":
            assert set(["งานดิน", "งานฐานราก", "งานเสา", "งานคาน"]).issubset(set(got_v or [])), (
                f"READY_CATS missing core categories: {got_v}"
            )
            assert got_v == exp_v, f"READY_CATS mismatch: expected {exp_v}, got {got_v}"
        else:
            assert got_v == exp_v, f"Constant '{k}' mutated!\nExpected: {exp_v}\nGot:      {got_v}"
    assert isinstance(consts.get("DEV_HASH"), str) and re.fullmatch(r"[0-9a-f]{8}", consts["DEV_HASH"]), "Invalid DEV_HASH format"
    assert dev_hash("cep-fnv1a-check") == "d8151ae7", "FNV-1a dev_hash self-test failed"
    print(f"[PASS] Check 3: All {len(expected)} engineering constants & keys match baseline 100%")


def check_formula_signatures(js_text: str, baseline: dict[str, Any]) -> None:
    for fn_name, groups in FORMULA_SIGNATURES.items():
        body = normalize_ws(extract_function_body(js_text, fn_name))
        for alts in groups:
            assert any(normalize_ws(alt) in body for alt in alts), (
                f"Missing mandatory formula signature in {fn_name}(): expected one of {alts}"
            )

    current_hashes = compute_formula_hashes(js_text)
    baseline_hashes = baseline.get("formula_hashes", {})
    changed = [fn for fn, h in current_hashes.items() if baseline_hashes.get(fn) != h]
    if changed:
        print(f"[PASS] Check 4: Formula signatures OK (function body hashes [CHANGED - inspect]: {', '.join(changed)})")
    else:
        print(f"[PASS] Check 4: All {len(FORMULA_SIGNATURES)} formula modules & {len(current_hashes)} function hashes [EXACT MATCH]")


def check_dom_and_svg(assets: dict[str, Any]) -> None:
    combined_source = assets["html"] + "\n" + assets["combined_js"]
    missing_ids = [
        req for req in REQUIRED_IDS
        if f'id="{req}"' not in combined_source and f"id='{req}'" not in combined_source
    ]
    assert not missing_ids, f"Missing required DOM element IDs: {missing_ids}"

    js_text = assets["combined_js"]
    for name in SVG_TEMPLATE_NAMES:
        raw = extract_js_const_raw(js_text, name)
        assert raw.count("<svg") == raw.count("</svg>"), f"<svg> mismatch in {name}"
        if name in SINGLE_SVG_TEMPLATES:
            assert raw.count("<svg") == 1, f"Expected 1 <svg> in {name}"
        assert raw.count("<g") == raw.count("</g>"), f"<g> mismatch in {name}"

    ffig_raw = extract_js_const_raw(js_text, "FFIG")
    assert ffig_raw.count("<svg") == 3 and ffig_raw.count("</svg>") == 3, "FFIG must contain 3 balanced SVGs"
    assert ffig_raw.count("<g") == ffig_raw.count("</g>"), "<g> mismatch in FFIG"

    for sym in REQUIRED_3D_SYMBOLS:
        assert sym in js_text, f"Missing 3D viewer symbol '{sym}'"
    print(f"[PASS] Check 5: All {len(REQUIRED_IDS)} DOM IDs, SVG templates & 3D viewers verified")


def check_golden_master(consts: dict[str, Any], baseline: dict[str, Any]) -> None:
    gm = compute_all_golden_master(consts)
    expected = baseline["golden_master"]
    mismatches: list[str] = []
    for section in ("earthwork", "footing", "column", "beam"):
        for cid, exp_res in expected[section].items():
            got_res = gm[section].get(cid)
            if got_res != exp_res:
                mismatches.append(f"{section}.{cid}: expected {exp_res}, got {got_res}")
    if gm["boq_summary"] != expected["boq_summary"]:
        mismatches.append(f"boq_summary: expected {expected['boq_summary']}, got {gm['boq_summary']}")
    assert not mismatches, "Golden Master calculation mismatch:\n  " + "\n  ".join(mismatches)

    check_geometry_invariants()
    total_cases = sum(len(expected[s]) for s in ("earthwork", "footing", "column", "beam"))
    print(f"[PASS] Check 6: All {total_cases} Golden Master cases + geometry + BOQ summary match 100%")


def check_clean_labels(assets: dict[str, Any]) -> None:
    text_pool = [assets["html"]] + [code for _, code in assets["css_sources"]] + [code for _, code in assets["js_sources"]]
    combined = "\n".join(text_pool)
    found = [w for w in FORBIDDEN_LEGACY_WORDS if w in combined]
    assert not found, f"Forbidden textbook/example labels found in source: {found}"

    assert "cleanLegacyName" in assets["combined_js"], "Missing cleanLegacyName() localStorage cleaner"
    # Verify legacy cleaner regex equivalent
    clean_legacy = lambda s: re.sub(
        r"^\(([^()]+)\)$", r"\1",
        re.sub(r"^\u0e15\u0e22\.[\d.]+\s*", "", re.sub(r"\s*\(\u0e15\u0e22\.[\d.]+\)", "", str(s or "")))
    ).strip()
    assert clean_legacy("F1 (ตย.3.1)") == "F1"
    assert clean_legacy("ตย.5.1 C1") == "C1"
    assert clean_legacy("(F2)") == "F2"
    print("[PASS] Check 7: Clean labels & cleanLegacyName() localStorage migration OK")


def check_strict_ui(assets: dict[str, Any], strict: bool) -> None:
    if not strict:
        print("[SKIP] Check 8: Strict UI emoji check (enable with --strict-ui in Phase 1.4+)")
        return
    combined = assets["html"] + "\n" + assets["combined_css"] + "\n" + assets["combined_js"]
    found = [em for em in UI_EMOJIS if em in combined]
    assert not found, f"Strict UI check failed: prohibited UI emojis found: {found}"
    print("[PASS] Check 8: Strict UI check passed (zero prohibited UI emojis)")


def check_platform_integration(root: pathlib.Path, assets: dict[str, Any]) -> None:
    js_map = dict(assets["js_sources"])
    css_map = dict(assets["css_sources"])

    # 9a. Icon integrity: every icon referenced via CEP.icons.svg(...) or config/dashboard exists in PATHS
    icons_js = js_map.get("js/core/icons.js") or js_map.get("./js/core/icons.js")
    assert icons_js, "Missing js/core/icons.js in loaded scripts"
    paths_m = re.search(r"const\s+PATHS\s*=\s*\{([\s\S]*?)\n\s*\};", icons_js)
    assert paths_m, "Cannot locate PATHS map in js/core/icons.js"
    defined_icons = set(
        re.findall(r"^\s*(?:'([a-zA-Z0-9_-]+)'|([a-zA-Z0-9_-]+))\s*:\s*['\"<]", paths_m.group(1), re.M)
    )
    icon_keys = {a or b for a, b in defined_icons if (a or b)}
    assert len(icon_keys) >= 40, f"Unexpectedly few icons in PATHS: {len(icon_keys)}"

    missing_icons: list[tuple[str, str]] = []
    for src_name, code in assets["js_sources"]:
        for m in re.finditer(r"CEP\.icons\.svg\(\s*['\"]([a-zA-Z0-9_-]+)['\"]", code):
            ic = m.group(1)
            if ic not in icon_keys:
                missing_icons.append((src_name, ic))
        if "navigation.config.js" in src_name or "dashboard.js" in src_name:
            for m in re.finditer(r"\bicon\s*:\s*['\"]([a-zA-Z0-9_-]+)['\"]", code):
                ic = m.group(1)
                if ic not in icon_keys:
                    missing_icons.append((src_name, ic))
    assert not missing_icons, f"Missing SVG icon definitions in js/core/icons.js PATHS: {missing_icons}"

    # 9b. DOM $("id") resolution across index.html + loaded JS templates
    declared_ids: set[str] = set(re.findall(r"""\bid\s*=\s*['"]([A-Za-z][A-Za-z0-9_-]*)['"]""", assets["html"]))
    for src_name, code in assets["js_sources"]:
        declared_ids.update(re.findall(r"""\bid\s*=\s*['"]([A-Za-z][A-Za-z0-9_-]*)['"]""", code))
        declared_ids.update(re.findall(r"""\.id\s*=\s*['"]([A-Za-z][A-Za-z0-9_-]*)['"]""", code))
        if "beam.module.js" in src_name and "const id = `b_${key}`" in code:
            bf_m = re.search(r"const\s+BF\s*=\s*(\[[\s\S]*?\]);", code)
            if bf_m:
                for k in re.findall(r"""\[\s*['"]([A-Za-z0-9_]+)['"]\s*,""", bf_m.group(1)):
                    if k != "g":
                        declared_ids.add(f"b_{k}")

    unresolved_ids: list[tuple[str, str]] = []
    for src_name, code in assets["js_sources"]:
        stripped = re.sub(r"//[^\n]*", "", code)
        for m in re.finditer(r"""(?<![.\w$])\$\(\s*['"]([A-Za-z][A-Za-z0-9_-]*)['"]\s*\)""", stripped):
            dom_id = m.group(1)
            if dom_id not in declared_ids:
                unresolved_ids.append((src_name, dom_id))
    assert not unresolved_ids, f"Unresolved $('id') DOM references: {unresolved_ids}"

    # 9c. Script load-order dependency audit for top-level CEP.<ns> destructuring
    exported_ns: set[str] = set()
    load_order_errors: list[str] = []
    for src_name, code in assets["js_sources"]:
        for m in re.finditer(r"^\s{1,4}const\s+\{[^}]+\}\s*=\s*CEP\.([A-Za-z0-9_]+)\s*;", code, re.M):
            ns = m.group(1)
            if ns not in exported_ns and not re.search(rf"CEP\.{re.escape(ns)}\s*=", code):
                load_order_errors.append(f"{src_name} destructures CEP.{ns} before it is exported")
        for m in re.finditer(r"CEP\.([A-Za-z0-9_]+)\s*=", code):
            exported_ns.add(m.group(1))
    assert not load_order_errors, f"Script load-order violation(s): {load_order_errors}"

    # 9d. Navigation tree (13 top-level menus) & Ready/WIP status matrix
    nav_js = next((code for name, code in assets["js_sources"] if "navigation.config.js" in name), None)
    assert nav_js, "Missing config/navigation.config.js in loaded scripts"
    top_ids = re.findall(r"^    \{\n      id:\s*'([^']+)'", nav_js, re.M)
    expected_top_ids = [
        "dashboard", "projects", "boq", "planning", "analysis", "calculators",
        "plugins", "videos", "library", "downloads", "favorites", "settings", "dev-mode",
    ]
    assert top_ids == expected_top_ids, f"Top-level nav IDs mismatch: got {top_ids}, expected {expected_top_ids}"

    nav_by_id: dict[str, tuple[str, str]] = {}
    for m in re.finditer(
        r"id:\s*'([^']+)'[\s\S]{0,160}?status:\s*'(ready|wip)'[\s\S]{0,120}?route:\s*'([^']+)'",
        nav_js,
    ):
        nav_by_id[m.group(1)] = (m.group(2), m.group(3))

    nav_by_route = {route: status for _, (status, route) in nav_by_id.items()}
    ready_routes = [
        "dashboard", "boq", "boq/soil", "boq/footing", "boq/column", "boq/beam",
        "boq/project", "boq/table", "boq/summary", "favorites", "settings", "dev-mode",
    ]
    for route in ready_routes:
        assert nav_by_route.get(route) == "ready", f"Expected route '{route}' to have status 'ready', got {nav_by_route.get(route)!r}"

    wip_ids = [
        "projects", "boq-slab", "boq-stair", "boq-rebar", "boq-roof", "boq-arch",
        "boq-mep", "planning", "analysis", "calculators", "plugins", "videos",
        "library", "downloads",
    ]
    for item_id in wip_ids:
        st = nav_by_id.get(item_id, (None,))[0]
        assert st == "wip", f"Expected nav item '{item_id}' to have status 'wip', got {st!r}"

    # 9e. Blueprint SVG, zero flashy CSS gradients & Dark-Mode-safe Print PDF rules
    bp_path = root / "assets" / "blueprint-bg.svg"
    assert bp_path.is_file(), f"Missing Blueprint background SVG: {bp_path}"
    bp_svg = bp_path.read_text(encoding="utf-8")
    svg_open = len(re.findall(r"<svg\b", bp_svg))
    svg_close = len(re.findall(r"</svg>", bp_svg))
    g_open = len(re.findall(r"<g\b", bp_svg))
    g_close = len(re.findall(r"</g>", bp_svg))
    assert svg_open == 1 and svg_close == 1 and g_open == g_close, (
        f"Blueprint SVG tag imbalance: <svg>={svg_open}/{svg_close}, <g>={g_open}/{g_close}"
    )

    gradient_hits: list[str] = []
    for css_name, css_code in assets["css_sources"]:
        no_comments = re.sub(r"/\*[\s\S]*?\*/", "", css_code)
        if re.search(r"\b(?:linear|radial)-gradient\s*\(", no_comments, re.I):
            gradient_hits.append(css_name)
    assert not gradient_hits, f"Flashy CSS gradient found in: {gradient_hits}"

    print_css = next((code for name, code in css_map.items() if "print.css" in name), None)
    assert print_css, "Missing css/print.css in loaded stylesheets"
    for req in (".topbar", ".sidebar", ".blueprint-bg", "#ffffff", "#0f172a", "@media print"):
        assert req in print_css, f"css/print.css missing required Dark-Mode-safe rule/token: {req}"

    print(
        f"[PASS] Check 9: Platform integration verified "
        f"({len(icon_keys)} SVG icons, {len(declared_ids)} DOM IDs, 13 nav groups, 0 gradients, Dark-safe print)"
    )


def check_phase19_ux(assets: dict[str, Any]) -> None:
    js_map = {name.lstrip("./"): code for name, code in assets["js_sources"]}
    css_map = {name.lstrip("./"): code for name, code in assets["css_sources"]}

    # 10a. Sidebar: zero "รอการอัปเดต" text badge inside sidebar, full Thai wrapping, locked tooltip
    sb_js = js_map.get("js/layout/sidebar.js", "")
    assert sb_js, "Missing js/layout/sidebar.js"
    assert "sb-wip-tag" not in sb_js, "Sidebar must not render 'sb-wip-tag' WIP badges"
    assert "อยู่ระหว่างการพัฒนา" in sb_js, "Sidebar tooltip must use 'อยู่ระหว่างการพัฒนา'"
    assert "data-locked" in sb_js, "Sidebar must use accessible data-locked for hover/keyboard/touch tooltips"

    layout_css = css_map.get("css/layout.css", "")
    assert "white-space: normal" in layout_css, "Expanded sidebar labels must wrap without truncation"

    # 10b. Hash-based routing
    router_js = js_map.get("js/core/router.js", "")
    assert "hashchange" in router_js and "parseHashRoute" in router_js, "Router must support hash-based routing"

    # 10c. Level 2 BOQ Dashboard, compact tabs, resizable split panel & preview reset
    boq_core_js = js_map.get("js/modules/boq/boq.core.js", "")
    for sym in ("renderBoqDashboard", "boq-compact-nav", "boqMoreMenu", "initWorkspaceSplitter", "workspaceSplit", "resetPreviewViewport"):
        assert sym in boq_core_js, f"Missing Phase 1.9 feature '{sym}' in boq.core.js"
    assert "S.workspaceSplit" not in assets["combined_js"], "workspaceSplit must stay in ce-platform-v1, not boq-estimator-v1"
    for html_id in ("boqDashboard", "boqSplitter", "boqResetSplitBtn"):
        assert f'id="{html_id}"' in assets["html"], f"Missing Phase 1.9 HTML element #{html_id}"

    # 10d. User-friendly Thai labels (no visible LocalStorage jargon or old phrasing)
    dash_js = js_map.get("js/modules/dashboard/dashboard.js", "")
    for forbidden_phrase in (
        "ข้อมูลจริงจาก LocalStorage",
        "LocalStorage",
        "ตั้งค่าระบบแพลตฟอร์ม",
        "ตาราง BOQ และส่งออก",
    ):
        assert forbidden_phrase not in dash_js, f"Forbidden technical/old UI copy in dashboard.js: {forbidden_phrase}"
    assert "ข้อมูลโครงการปัจจุบัน" in dash_js, "Dashboard must show 'ข้อมูลโครงการปัจจุบัน'"
    assert "บันทึกไว้ในอุปกรณ์นี้" in dash_js, "Dashboard must show 'บันทึกไว้ในอุปกรณ์นี้'"
    assert "โมดูลหลักของแพลตฟอร์ม" in dash_js, "Dashboard collectWipModules must not duplicate 'กำลังพัฒนา'"
    assert "platform?.version" in dash_js and "cfg.version" in router_js, "Dashboard and Settings must render central platform version"

    # 10e. Production path hygiene & central SemVer validation
    plat_cfg = js_map.get("config/platform.config.js", "")
    ver_m = re.search(r"version:\s*'(\d+\.\d+\.\d+)'", plat_cfg)
    assert ver_m, f"Missing SemVer version in config/platform.config.js: {plat_cfg}"
    prod_files = [(name, code) for name, code in assets["css_sources"] + assets["js_sources"]] + [("index.html", assets["html"])]
    local_leak_hits: list[str] = []
    for pname, pcode in prod_files:
        if re.search(r"D:\\|C:\\|file:///|127\.0\.0\.1|localhost", pcode):
            local_leak_hits.append(pname)
    assert not local_leak_hits, f"Production asset references local path/host: {local_leak_hits}"

    print("[PASS] Check 10: Phase 1.9/1.10 UX/UI, Hash Routing, Split Panel, Version & GitHub Pages Hygiene verified")


# ---------------------------------------------------------------------------
# CLI Entrypoint
# ---------------------------------------------------------------------------

def get_git_head(root: pathlib.Path) -> str:
    try:
        res = subprocess.run(
            ["git", "-C", str(root), "rev-parse", "--short", "HEAD"],
            capture_output=True, text=True, check=True,
        )
        return res.stdout.strip()
    except Exception:
        return "unknown"


def generate_baseline() -> int:
    assets = load_project_assets(ROOT)
    check_files_and_paths(ROOT, assets)
    check_syntax_balance(assets)
    consts = extract_constants(assets["combined_js"])
    assert isinstance(consts.get("DEV_HASH"), str) and re.fullmatch(r"[0-9a-f]{8}", consts["DEV_HASH"]), "DEV_HASH format check failed"
    assert dev_hash("cep-fnv1a-check") == "d8151ae7", "FNV-1a dev_hash self-test failed"
    formula_hashes = compute_formula_hashes(assets["combined_js"])
    gm = compute_all_golden_master(consts)
    self_audit_reference_values(gm)
    check_geometry_invariants()
    check_dom_and_svg(assets)
    check_clean_labels(assets)

    snapshot = {
        "metadata": {
            "project": "ช่างหัวใจฟู — Construction Engineering Platform",
            "generated_at": datetime.datetime.now().isoformat(timespec="seconds"),
            "git_commit": get_git_head(ROOT),
            "index_html_lines": assets["html_lines"],
            "index_html_bytes": assets["html_bytes"],
            "cases_count": sum(len(gm[s]) for s in ("earthwork", "footing", "column", "beam")),
        },
        "constants": consts,
        "formula_hashes": formula_hashes,
        "golden_master": gm,
    }
    BASELINE_PATH.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"GENERATED_BASELINE: {BASELINE_PATH} ({snapshot['metadata']['cases_count']} cases, commit {snapshot['metadata']['git_commit']})")
    return 0


def verify_all(strict_ui: bool) -> int:
    if not BASELINE_PATH.is_file():
        raise AssertionError(f"Baseline file missing: {BASELINE_PATH}. Run with --generate-baseline first.")
    baseline = json.loads(BASELINE_PATH.read_text(encoding="utf-8"))
    assets = load_project_assets(ROOT)

    check_files_and_paths(ROOT, assets)
    check_syntax_balance(assets)
    consts = extract_constants(assets["combined_js"])
    check_constants(consts, baseline)
    check_formula_signatures(assets["combined_js"], baseline)
    check_dom_and_svg(assets)
    check_golden_master(consts, baseline)
    check_clean_labels(assets)
    check_strict_ui(assets, strict_ui)
    check_platform_integration(ROOT, assets)
    check_phase19_ux(assets)
    print("ALL_PLATFORM_CHECKS_PASSED")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify CEP platform invariants and Golden Master baseline.")
    parser.add_argument("--generate-baseline", action="store_true", help="Extract & save baseline_snapshot.json from current code.")
    parser.add_argument("--strict-ui", action="store_true", help="Fail if prohibited UI emojis remain in UI code (Phase 1.4+).")
    args = parser.parse_args()

    try:
        if args.generate_baseline:
            return generate_baseline()
        return verify_all(args.strict_ui)
    except AssertionError as exc:
        print(f"VERIFICATION_FAILED: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
