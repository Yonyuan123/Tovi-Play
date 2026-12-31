"""Smart Code & Text Auto-Beautifier and Repair Engine for Tovi Play Ephemeral Uploads.

Automatically un-minifies, re-indents, repairs encoding/line-endings, and fixes minor
JSON syntax issues on uploaded code/config/text files so users always download clean,
readable, properly line-broken files from the web portal (while preserving raw bytes
in data_raw.bin for optional ?raw=1 download).
"""

from __future__ import annotations

import json
import os
import re

MAX_BEAUTIFY_BYTES = 2 * 1024 * 1024  # 2 MB safety ceiling

BINARY_EXTS = {
    ".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".ico", ".heic",
    ".zip", ".rpk", ".apk", ".jar", ".gz", ".tar", ".tgz", ".bz2", ".xz", ".7z", ".rar",
    ".mp3", ".mp4", ".m4a", ".wav", ".ogg", ".amr", ".aac", ".flac", ".avi", ".mov", ".mkv", ".webm",
    ".ttf", ".otf", ".woff", ".woff2", ".eot",
    ".db", ".sqlite", ".sqlite3", ".so", ".dll", ".exe", ".bin", ".dat", ".elf", ".dex", ".class",
    ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".psd",
}

JS_EXTS = {".js", ".mjs", ".cjs", ".ts", ".jsx", ".tsx"}
JSON_EXTS = {".json", ".jsonc", ".geojson"}
CSS_EXTS = {".css", ".scss", ".less"}
MARKUP_EXTS = {".html", ".htm", ".xml", ".ux", ".svg", ".xhtml", ".plist", ".manifest"}
PLAIN_TEXT_EXTS = {
    ".txt", ".log", ".md", ".markdown", ".ini", ".cfg", ".conf", ".properties", ".env",
    ".py", ".sh", ".bash", ".bat", ".cmd", ".ps1", ".sql", ".yaml", ".yml", ".toml",
    ".c", ".h", ".cpp", ".hpp", ".java", ".kt", ".go", ".rs", ".lua", ".php", ".rb",
    ".csv", ".tsv", ".bak", ".pem", ".crt", ".key",
}

VOID_HTML_TAGS = {
    "area", "base", "br", "col", "embed", "hr", "img", "input",
    "link", "meta", "param", "source", "track", "wbr",
}

REGEX_PREV_KEYWORDS = {
    "return", "case", "throw", "in", "of", "typeof", "void",
    "delete", "new", "else", "do", "yield", "await",
}
REGEX_PREV_CHARS = set("=([{,;:!?&|^~+-*%<>")


def _decode_text_safe(raw: bytes) -> tuple[str | None, bool]:
    """Decode bytes to clean UTF-8 str; returns (text_or_None, repaired_encoding)."""
    if not raw or b"\x00" in raw:
        return None, False
    repaired = False
    data = raw
    if data.startswith(b"\xef\xbb\xbf"):
        data = data[3:]
        repaired = True
    try:
        txt = data.decode("utf-8")
        return txt, repaired
    except UnicodeDecodeError:
        pass
    try:
        txt = data.decode("gb18030")
        return txt, True
    except UnicodeDecodeError:
        return None, False


def _normalize_line_endings(text: str) -> str:
    return text.replace("\r\n", "\n").replace("\r", "\n")


def _strip_json_comments_and_trailing_commas(text: str) -> str:
    """Safely strip // comments, /* */ comments, and trailing commas outside JSON strings."""
    out: list[str] = []
    i = 0
    n = len(text)
    in_str = False
    esc = False
    while i < n:
        ch = text[i]
        if in_str:
            out.append(ch)
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == '"':
                in_str = False
            i += 1
            continue
        if ch == '"':
            in_str = True
            out.append(ch)
            i += 1
            continue
        if ch == "/" and i + 1 < n and text[i + 1] == "/":
            i += 2
            while i < n and text[i] != "\n":
                i += 1
            continue
        if ch == "/" and i + 1 < n and text[i + 1] == "*":
            i += 2
            while i + 1 < n and not (text[i] == "*" and text[i + 1] == "/"):
                i += 1
            i += 2
            continue
        out.append(ch)
        i += 1
    cleaned = "".join(out)
    # Remove trailing commas before } or ] (safe outside strings by running token pass)
    res: list[str] = []
    i = 0
    n = len(cleaned)
    in_str = False
    esc = False
    while i < n:
        ch = cleaned[i]
        if in_str:
            res.append(ch)
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == '"':
                in_str = False
            i += 1
            continue
        if ch == '"':
            in_str = True
            res.append(ch)
            i += 1
            continue
        if ch == ",":
            j = i + 1
            while j < n and cleaned[j] in " \t\n\r":
                j += 1
            if j < n and cleaned[j] in "}]":
                i += 1
                continue
        res.append(ch)
        i += 1
    return "".join(res)


def beautify_json(text: str) -> tuple[str, bool]:
    norm = _normalize_line_endings(text).strip()
    if not norm:
        return "", False
    try:
        obj = json.loads(norm)
        formatted = json.dumps(obj, ensure_ascii=False, indent=2) + "\n"
        return formatted, (formatted != text)
    except Exception:
        pass
    repaired = _strip_json_comments_and_trailing_commas(norm)
    try:
        obj = json.loads(repaired)
        formatted = json.dumps(obj, ensure_ascii=False, indent=2) + "\n"
        return formatted, True
    except Exception:
        # Fallback: structural JS/brace formatter so broken/partial JSON still gets readable lines
        formatted = beautify_js(norm)
        return formatted, (formatted != text)


def _is_ident_char(ch: str) -> bool:
    return ch.isalnum() or ch in ("_", "$")


def beautify_js(text: str) -> str:
    """Tokenizer-aware JS/TS beautifier that preserves strings, template literals, comments & regexes."""
    src = _normalize_line_endings(text)
    n = len(src)
    out: list[str] = []
    indent = 0
    i = 0

    prev_sig_char = ""
    prev_word = ""
    expect_for_paren = False
    for_paren_depth = 0

    def emit_newline():
        while out and out[-1] in (" ", "\t"):
            out.pop()
        if not out or out[-1] != "\n":
            out.append("\n")

    def emit_indent():
        if not out or out[-1] == "\n":
            if indent > 0:
                out.append("  " * indent)

    def peek_next_non_ws(pos: int) -> str:
        k = pos
        while k < n and src[k] in " \t\n":
            k += 1
        return src[k] if k < n else ""

    def peek_next_word(pos: int) -> str:
        k = pos
        while k < n and src[k] in " \t\n":
            k += 1
        start = k
        while k < n and _is_ident_char(src[k]):
            k += 1
        return src[start:k]

    while i < n:
        ch = src[i]

        # 1. Single-line comment // ...
        if ch == "/" and i + 1 < n and src[i + 1] == "/":
            emit_indent()
            start = i
            i += 2
            while i < n and src[i] != "\n":
                i += 1
            out.append(src[start:i].rstrip())
            emit_newline()
            continue

        # 2. Block comment /* ... */
        if ch == "/" and i + 1 < n and src[i + 1] == "*":
            emit_indent()
            start = i
            i += 2
            while i + 1 < n and not (src[i] == "*" and src[i + 1] == "/"):
                i += 1
            i = min(n, i + 2)
            block = src[start:i]
            out.append(block)
            if "\n" in block:
                emit_newline()
            else:
                out.append(" ")
            continue

        # 3. String literal '...' or "..." or template literal `...`
        if ch in ("'", '"', "`"):
            emit_indent()
            quote = ch
            start = i
            i += 1
            esc = False
            while i < n:
                c = src[i]
                i += 1
                if esc:
                    esc = False
                    continue
                if c == "\\":
                    esc = True
                    continue
                if c == quote:
                    break
            out.append(src[start:i])
            prev_sig_char = quote
            prev_word = ""
            continue

        # 4. Regex literal /.../flags (vs division operator /)
        if ch == "/":
            is_regex = (
                prev_sig_char == ""
                or prev_sig_char in REGEX_PREV_CHARS
                or prev_word in REGEX_PREV_KEYWORDS
            )
            if is_regex:
                emit_indent()
                start = i
                i += 1
                esc = False
                in_cls = False
                closed = False
                while i < n:
                    c = src[i]
                    if c == "\n":
                        break
                    i += 1
                    if esc:
                        esc = False
                        continue
                    if c == "\\":
                        esc = True
                        continue
                    if c == "[":
                        in_cls = True
                        continue
                    if c == "]":
                        in_cls = False
                        continue
                    if c == "/" and not in_cls:
                        closed = True
                        while i < n and src[i].isalpha():
                            i += 1
                        break
                if closed:
                    out.append(src[start:i])
                    prev_sig_char = "/"
                    prev_word = ""
                    continue
                # Fallback if not actually a closed regex: rewind and emit '/'
                i = start

        # 5. Whitespace
        if ch in (" ", "\t", "\n"):
            if ch == "\n":
                # Keep at most one newline when already broken
                if out and out[-1] != "\n":
                    emit_newline()
            else:
                if out and out[-1] not in (" ", "\t", "\n", "(", "[", "!"):
                    out.append(" ")
            i += 1
            continue

        # 6. Identifier / Keyword
        if _is_ident_char(ch):
            emit_indent()
            start = i
            while i < n and _is_ident_char(src[i]):
                i += 1
            word = src[start:i]
            out.append(word)
            prev_word = word
            prev_sig_char = word[-1]
            if word == "for":
                expect_for_paren = True
            continue

        # 7. Structural punctuation
        if ch == "(":
            emit_indent()
            out.append("(")
            if expect_for_paren:
                expect_for_paren = False
                for_paren_depth = 1
            elif for_paren_depth > 0:
                for_paren_depth += 1
            prev_sig_char = "("
            prev_word = ""
            i += 1
            continue

        if ch == ")":
            if out and out[-1] == " ":
                out.pop()
            out.append(")")
            if for_paren_depth > 0:
                for_paren_depth -= 1
            prev_sig_char = ")"
            prev_word = ""
            i += 1
            continue

        if ch == "{":
            expect_for_paren = False
            if out and out[-1] not in (" ", "\n", "(", "["):
                out.append(" ")
            emit_indent()
            out.append("{")
            nxt = peek_next_non_ws(i + 1)
            if nxt == "}":
                # Keep empty {} compact
                i += 1
                while i < n and src[i] in " \t\n":
                    i += 1
                out.append("}")
                i += 1
                prev_sig_char = "}"
                prev_word = ""
                continue
            indent += 1
            emit_newline()
            prev_sig_char = "{"
            prev_word = ""
            i += 1
            continue

        if ch == "}":
            indent = max(0, indent - 1)
            emit_newline()
            emit_indent()
            out.append("}")
            nxt = peek_next_non_ws(i + 1)
            nxt_w = peek_next_word(i + 1)
            if nxt in (";", ",", ")", "]"):
                pass
            elif nxt_w in ("else", "catch", "finally", "while"):
                out.append(" ")
            else:
                emit_newline()
            prev_sig_char = "}"
            prev_word = ""
            i += 1
            continue

        if ch == ";":
            if out and out[-1] == " ":
                out.pop()
            out.append(";")
            if for_paren_depth > 0:
                out.append(" ")
            else:
                emit_newline()
            prev_sig_char = ";"
            prev_word = ""
            i += 1
            continue

        # Default punctuation/operator
        emit_indent()
        out.append(ch)
        prev_sig_char = ch
        prev_word = ""
        i += 1

    res = "".join(out)
    # Collapse 3+ consecutive newlines to 2 and strip trailing spaces per line
    lines = [ln.rstrip() for ln in res.split("\n")]
    compact: list[str] = []
    blank_run = 0
    for ln in lines:
        if ln == "":
            blank_run += 1
            if blank_run <= 1 and compact:
                compact.append("")
        else:
            blank_run = 0
            compact.append(ln)
    while compact and compact[-1] == "":
        compact.pop()
    return ("\n".join(compact) + "\n") if compact else ""


def beautify_css(text: str) -> str:
    """String- and comment-preserving CSS/SCSS/LESS beautifier."""
    src = _normalize_line_endings(text)
    n = len(src)
    out: list[str] = []
    indent = 0
    i = 0

    def emit_nl():
        while out and out[-1] in (" ", "\t"):
            out.pop()
        if not out or out[-1] != "\n":
            out.append("\n")

    def emit_ind():
        if not out or out[-1] == "\n":
            if indent > 0:
                out.append("  " * indent)

    while i < n:
        ch = src[i]
        if ch == "/" and i + 1 < n and src[i + 1] == "*":
            emit_ind()
            start = i
            i += 2
            while i + 1 < n and not (src[i] == "*" and src[i + 1] == "/"):
                i += 1
            i = min(n, i + 2)
            out.append(src[start:i])
            emit_nl()
            continue
        if ch in ("'", '"'):
            emit_ind()
            q = ch
            start = i
            i += 1
            esc = False
            while i < n:
                c = src[i]
                i += 1
                if esc:
                    esc = False
                elif c == "\\":
                    esc = True
                elif c == q:
                    break
            out.append(src[start:i])
            continue
        if ch in (" ", "\t", "\n"):
            if out and out[-1] not in (" ", "\t", "\n"):
                out.append(" ")
            i += 1
            continue
        if ch == "{":
            if out and out[-1] not in (" ", "\n"):
                out.append(" ")
            emit_ind()
            out.append("{")
            indent += 1
            emit_nl()
            i += 1
            continue
        if ch == "}":
            indent = max(0, indent - 1)
            emit_nl()
            emit_ind()
            out.append("}")
            emit_nl()
            i += 1
            continue
        if ch == ";":
            if out and out[-1] == " ":
                out.pop()
            out.append(";")
            emit_nl()
            i += 1
            continue
        emit_ind()
        out.append(ch)
        i += 1

    lines = [ln.rstrip() for ln in "".join(out).split("\n")]
    lines = [ln for ln in lines if ln != ""]
    return ("\n".join(lines) + "\n") if lines else ""


_TAG_SPLIT_RE = re.compile(
    r"(<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<script\b[^>]*>[\s\S]*?</script>|<style\b[^>]*>[\s\S]*?</style>|<[^>]+>)",
    re.IGNORECASE,
)


def beautify_markup(text: str) -> str:
    """Smart HTML / XML / UX / SVG formatter with embedded <script>/<style> beautification."""
    src = _normalize_line_endings(text).strip()
    if not src:
        return ""
    tokens = _TAG_SPLIT_RE.split(src)
    lines: list[str] = []
    indent = 0
    for tok in tokens:
        if not tok:
            continue
        s = tok.strip()
        if not s:
            continue
        low = s.lower()
        if low.startswith("<script") and low.endswith("</script>"):
            m = re.match(r"^(<script\b[^>]*>)([\s\S]*)(</script>)$", s, re.IGNORECASE)
            if m:
                lines.append("  " * indent + m.group(1))
                inner = m.group(2).strip()
                if inner:
                    for jln in beautify_js(inner).rstrip("\n").split("\n"):
                        lines.append("  " * (indent + 1) + jln if jln else "")
                lines.append("  " * indent + m.group(3))
                continue
        if low.startswith("<style") and low.endswith("</style>"):
            m = re.match(r"^(<style\b[^>]*>)([\s\S]*)(</style>)$", s, re.IGNORECASE)
            if m:
                lines.append("  " * indent + m.group(1))
                inner = m.group(2).strip()
                if inner:
                    for cln in beautify_css(inner).rstrip("\n").split("\n"):
                        lines.append("  " * (indent + 1) + cln if cln else "")
                lines.append("  " * indent + m.group(3))
                continue
        if s.startswith("<!--") or s.startswith("<!") or s.startswith("<?"):
            lines.append("  " * indent + s)
            continue
        if s.startswith("</"):
            indent = max(0, indent - 1)
            lines.append("  " * indent + s)
            continue
        if s.startswith("<") and s.endswith(">"):
            tm = re.match(r"^<\s*([A-Za-z0-9:_-]+)", s)
            tag_name = tm.group(1).lower() if tm else ""
            is_self = s.endswith("/>") or tag_name in VOID_HTML_TAGS
            lines.append("  " * indent + s)
            if not is_self:
                indent += 1
            continue
        # Plain text node
        for pln in s.split("\n"):
            pt = pln.strip()
            if pt:
                lines.append("  " * indent + pt)
    return ("\n".join(lines) + "\n") if lines else ""


def _needs_beautify(text: str, kind: str) -> bool:
    """Always format JSON/JS/CSS/markup if minified or poorly formatted; always repair line endings."""
    if not text:
        return False
    if "\r" in text:
        return True
    lines = text.split("\n")
    max_len = max((len(l) for l in lines), default=0)
    if kind in ("json", "js", "css", "markup"):
        if len(lines) <= 3 and len(text) > 20:
            return True
        if max_len > 120:
            return True
        if kind == "json":
            return True
    return False


def smart_beautify_bytes(raw_bytes: bytes, filename: str) -> tuple[bytes, bool, str]:
    """Return (processed_bytes, was_modified, format_kind).

    Never alters binary files or files > 2MB. Safely repairs encoding/EOL and smart-formats
    minified JS/TS/JSON/CSS/HTML/XML/UX/SVG/text files.
    """
    if not raw_bytes or len(raw_bytes) > MAX_BEAUTIFY_BYTES:
        return raw_bytes, False, ""

    ext = os.path.splitext(str(filename or "").lower())[1]
    if ext in BINARY_EXTS:
        return raw_bytes, False, ""

    text, enc_repaired = _decode_text_safe(raw_bytes)
    if text is None:
        return raw_bytes, False, ""

    # Determine format kind
    kind = ""
    if ext in JSON_EXTS:
        kind = "json"
    elif ext in JS_EXTS:
        kind = "js"
    elif ext in CSS_EXTS:
        kind = "css"
    elif ext in MARKUP_EXTS:
        kind = "markup"
    elif ext in PLAIN_TEXT_EXTS:
        kind = "text"
    else:
        # Unknown/no extension: sniff valid JSON or XML/HTML on watch config files
        stripped = text.lstrip()
        if stripped.startswith(("{", "[")) and stripped.rstrip().endswith(("}", "]")):
            kind = "json"
        elif stripped.startswith("<") and stripped.rstrip().endswith(">"):
            kind = "markup"
        elif len(raw_bytes) <= 512 * 1024:
            kind = "text"
        else:
            return raw_bytes, False, ""

    out_text = text
    modified = enc_repaired

    try:
        if kind == "json":
            out_text, chg = beautify_json(text)
            modified = modified or chg
        elif kind == "js" and _needs_beautify(text, "js"):
            out_text = beautify_js(text)
            modified = modified or (out_text != text)
        elif kind == "css" and _needs_beautify(text, "css"):
            out_text = beautify_css(text)
            modified = modified or (out_text != text)
        elif kind == "markup" and _needs_beautify(text, "markup"):
            out_text = beautify_markup(text)
            modified = modified or (out_text != text)
        else:
            norm = _normalize_line_endings(text)
            if norm and not norm.endswith("\n"):
                norm += "\n"
            out_text = norm
            modified = modified or (out_text != text)
    except Exception:
        return raw_bytes, False, ""

    if not modified:
        return raw_bytes, False, ""
    out_bytes = out_text.encode("utf-8")
    return out_bytes, True, kind
