"""Mantiene la entrada de GitHub Pages al día con el HTML de la demo."""

from pathlib import Path
import re


def sincronizar(raiz):
    html = (raiz / "dist" / "index.html").read_text(encoding="utf-8")
    # Las referencias a recursos deben apuntar a dist desde la entrada pública.
    html = re.sub(r'(<(?:script|link)\b[^>]*?\b(?:src|href)=")(?![a-z]+:|/|#)',
                  r'\g<1>dist/', html)
    (raiz / "index.html").write_text(html, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    sincronizar(Path(__file__).resolve().parent)
