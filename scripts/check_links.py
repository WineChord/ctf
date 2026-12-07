"""Check generated local navigation, resource links, and fragment targets."""

from __future__ import annotations

import argparse
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit


class PageLinks(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.ids: set[str] = set()
        self.links: list[tuple[str, int]] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = dict(attrs)
        element_id = values.get("id")
        if element_id:
            self.ids.add(element_id)
        if tag == "a" and values.get("href"):
            self.links.append((values["href"] or "", self.getpos()[0]))
        if tag in {"img", "script", "link"}:
            target = values.get("src" if tag != "link" else "href")
            if target:
                self.links.append((target, self.getpos()[0]))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--site-dir", type=Path, default=Path("site"))
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    site = args.site_dir.resolve()
    if not site.is_dir():
        parser.error("Build the site before checking links.")
    config = (root / "mkdocs.yml").read_text(encoding="utf-8")
    match = re.search(r"(?m)^site_url:\s*(\S+)", config)
    if match is None:
        parser.error("mkdocs.yml must declare site_url.")
    site_url = urlsplit(match.group(1))
    base = site_url.path.rstrip("/") + "/"
    pages: dict[Path, PageLinks] = {}
    for path in sorted(site.rglob("*.html")):
        page = PageLinks()
        page.feed(path.read_text(encoding="utf-8"))
        pages[path.resolve()] = page
    errors: list[str] = []
    checked = 0
    for source, page in pages.items():
        for raw, line in page.links:
            parts = urlsplit(raw)
            if parts.scheme and parts.scheme not in {"http", "https"}:
                continue
            if parts.netloc and parts.netloc != site_url.netloc:
                continue
            path = unquote(parts.path)
            if parts.netloc or path.startswith("/"):
                if path == base.rstrip("/"):
                    path = base
                # Other repositories on the same domain are outside this build.
                if not path.startswith(base):
                    continue
                target = site / path[len(base) :]
            else:
                target = source.parent / path if path else source
            target = target.resolve()
            if site != target and site not in target.parents:
                errors.append(
                    f"{source.relative_to(site)}:{line}: link leaves build: {raw}"
                )
                continue
            if target.is_dir():
                target = target / "index.html"
            checked += 1
            if not target.is_file():
                errors.append(
                    f"{source.relative_to(site)}:{line}: missing target: {raw}"
                )
                continue
            fragment = unquote(parts.fragment)
            if fragment and target in pages and fragment not in pages[target].ids:
                errors.append(
                    f"{source.relative_to(site)}:{line}: missing fragment: {raw}"
                )
    if errors:
        print("\n".join(errors))
        return 1
    print(f"Local links passed: {checked} targets across {len(pages)} HTML pages.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
