import re

_CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_MULTI_SPACE_RE = re.compile(r"[ \t\f\v]+")
_MULTI_NEWLINE_RE = re.compile(r"\n{3,}")


def clean_text(raw: str | None) -> str:
    """Clean extracted webpage text while preserving headings, code, and paragraphs."""
    if not raw or not isinstance(raw, str):
        return ""

    text = raw.replace("\r\n", "\n").replace("\r", "\n")
    text = _CONTROL_CHARS_RE.sub("", text)
    text = text.replace("\u00a0", " ").replace("\u200b", "")

    lines: list[str] = []
    in_code_block = False
    for line in text.split("\n"):
        stripped_line = line.strip()
        if stripped_line.startswith("```"):
            in_code_block = not in_code_block
            lines.append(stripped_line)
            continue

        if in_code_block:
            lines.append(line.rstrip())
        else:
            normalized = _MULTI_SPACE_RE.sub(" ", line).strip()
            lines.append(normalized)

    cleaned = "\n".join(lines)
    cleaned = _MULTI_NEWLINE_RE.sub("\n\n", cleaned).strip()
    return cleaned
