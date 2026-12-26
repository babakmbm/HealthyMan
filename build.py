#!/usr/bin/env python3
"""Build dist/index.html from src/.

The page ships as one self-contained document: the Claude artifact runtime
serves a single file, and keeping the whole app in one file means whoever
edits it next reads all of it. This script wraps the source fragment in the
document skeleton the runtime expects and injects the config.
"""
import pathlib
import sys

ROOT = pathlib.Path(__file__).parent
SRC = ROOT / "src"
DIST = ROOT / "dist"

SKELETON_HEAD = (
    '<!doctype html><html><head><meta charset=utf8>'
    '<meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover">'
    '<style>:root{color-scheme:light;box-sizing:border-box;'
    'padding-top:env(safe-area-inset-top,0px);'
    'padding-bottom:env(safe-area-inset-bottom,0px)}'
    'html{scroll-padding-top:env(safe-area-inset-top,0px)}'
    'body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;'
    'background:#fff;color:#000}'
    'img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}'
    '</style></head><body>\n'
)


def config_source(force_example: bool = False) -> str:
    """Prefer the developer's own config; fall back to the committed example.

    --example forces the committed defaults, which is what the screenshots are
    built with so that no personal setting ends up in the README.
    """
    own = SRC / "config.js"
    example = SRC / "config.example.js"
    chosen = example if force_example or not own.exists() else own
    print(f"  config: {chosen.relative_to(ROOT)}")
    return chosen.read_text(encoding="utf-8")


def build(force_example: bool = False) -> pathlib.Path:
    app = (SRC / "app.html").read_text(encoding="utf-8")
    DIST.mkdir(exist_ok=True)
    out = DIST / "index.html"
    out.write_text(
        SKELETON_HEAD
        + "<script>\n" + config_source(force_example) + "\n</script>\n"
        + app
        + "\n</body></html>",
        encoding="utf-8",
    )
    kb = out.stat().st_size / 1024
    print(f"  wrote {out.relative_to(ROOT)} ({kb:.0f} KB)")
    return out


if __name__ == "__main__":
    example = "--example" in sys.argv
    print("building healthyman" + (" (example config)" if example else ""))
    build(example)
    sys.exit(0)
