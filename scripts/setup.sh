#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=../gecko.env
source "$ROOT_DIR/gecko.env"

if ! command -v uv >/dev/null 2>&1; then
  echo "uv bulunamadı. Kurulum: curl -LsSf https://astral.sh/uv/install.sh | sh" >&2
  exit 1
fi

echo "[1/4] Python 3.12 (uv) hazırlanıyor..."
uv python install 3.12

if [[ ! -d "$ROOT_DIR/firefox/.git" ]]; then
  echo "[2/4] Gecko kaynak kodu indiriliyor (shallow clone)..."
  git clone --depth 1 "$GECKO_REPO" "$ROOT_DIR/firefox"
else
  echo "[2/4] firefox/ dizini zaten mevcut, klonlama atlandı."
fi

echo "[3/4] Loom overlay dosyaları ve mozconfig uygulanıyor..."
"$ROOT_DIR/scripts/apply.sh"

echo "[4/4] Hazır!"
echo "İlk tam derleme için:"
echo "  cd firefox && \$(uv python find 3.12) ./mach bootstrap --no-interactive --application-choice=browser"
echo "  cd firefox && \$(uv python find 3.12) ./mach build"
echo ""
echo "Sonraki arayüz/JS/CSS değişikliklerinde hızlı derleme:"
echo "  cd firefox && \$(uv python find 3.12) ./mach build faster"
echo "  cd firefox && \$(uv python find 3.12) ./mach run"
