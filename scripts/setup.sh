#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=../gecko.env
source "$ROOT_DIR/gecko.env"

IS_WINDOWS=false
case "$(uname -s 2>/dev/null || echo "")" in
  MINGW*|MSYS*|CYGWIN*) IS_WINDOWS=true ;;
esac

ARTIFACT_MODE=false
for arg in "$@"; do
  if [[ "$arg" == "--artifact" ]]; then
    ARTIFACT_MODE=true
  fi
done

if [[ "$IS_WINDOWS" == true ]]; then
  echo "[1/4] Windows (MozillaBuild) ortamı algılandı."
else
  if ! command -v uv >/dev/null 2>&1; then
    echo "uv bulunamadı. Kurulum: curl -LsSf https://astral.sh/uv/install.sh | sh" >&2
    exit 1
  fi
  echo "[1/4] Python 3.12 (uv) hazırlanıyor..."
  uv python install 3.12
fi

if [[ ! -d "$ROOT_DIR/firefox/.git" ]]; then
  echo "[2/4] Gecko kaynak kodu indiriliyor (commit: ${GECKO_COMMIT:-HEAD})..."
  if [[ -n "${GECKO_COMMIT:-}" ]]; then
    mkdir -p "$ROOT_DIR/firefox"
    git -C "$ROOT_DIR/firefox" init
    git -C "$ROOT_DIR/firefox" remote add origin "$GECKO_REPO"
    if git -C "$ROOT_DIR/firefox" fetch --depth 1 origin "$GECKO_COMMIT"; then
      git -C "$ROOT_DIR/firefox" checkout FETCH_HEAD
    else
      echo "Exact commit fetch başarısız oldu; varsayılan dal klonlanıyor..."
      rm -rf "$ROOT_DIR/firefox"
      git clone --depth 1 "$GECKO_REPO" "$ROOT_DIR/firefox"
    fi
  else
    git clone --depth 1 "$GECKO_REPO" "$ROOT_DIR/firefox"
  fi
else
  CURRENT_HEAD="$(git -C "$ROOT_DIR/firefox" rev-parse HEAD 2>/dev/null || true)"
  if [[ -n "${GECKO_COMMIT:-}" && "$CURRENT_HEAD" != "$GECKO_COMMIT" ]]; then
    echo "[2/4] firefox/ farklı commit'te (${CURRENT_HEAD:-unknown}); beklenen Gecko sürümü ($GECKO_COMMIT) çekiliyor..."
    git -C "$ROOT_DIR/firefox" reset --hard HEAD
    git -C "$ROOT_DIR/firefox" fetch --depth 1 origin "$GECKO_COMMIT"
    git -C "$ROOT_DIR/firefox" checkout --force FETCH_HEAD
  else
    echo "[2/4] firefox/ dizini zaten doğru Gecko sürümünde, klonlama atlandı."
  fi
fi

echo "[3/4] Loom overlay dosyaları, yama ve mozconfig uygulanıyor..."
if [[ "$ARTIFACT_MODE" == true ]]; then
  "$ROOT_DIR/scripts/apply.sh" --artifact
else
  "$ROOT_DIR/scripts/apply.sh"
fi

echo "[4/4] Hazır!"
echo ""
if [[ "$IS_WINDOWS" == true ]]; then
  if [[ "$ARTIFACT_MODE" == true ]]; then
    echo "Windows Hızlı Kurulum (Artifact Build - 3-5 dk):"
    echo "  cd firefox"
    echo "  ./mach --no-interactive bootstrap --application-choice=browser_artifact_mode"
    echo "  ./mach build"
    echo "  cd .. && ./scripts/install-locales.sh"
    echo "  cd firefox && ./mach run"
  else
    echo "Windows Derleme:"
    echo "  (Önerilen hızlı UI geliştirme için: ./scripts/setup.sh --artifact)"
    echo "  cd firefox"
    echo "  ./mach --no-interactive bootstrap --application-choice=browser"
    echo "  ./mach build"
    echo "  cd .. && ./scripts/install-locales.sh"
    echo "  cd firefox && ./mach run"
  fi
else
  echo "İlk tam derleme için:"
  echo "  cd firefox && \$(uv python find 3.12) ./mach --no-interactive bootstrap --application-choice=browser"
  echo "  cd firefox && \$(uv python find 3.12) ./mach build"
  echo "  ./scripts/install-locales.sh"
  echo ""
  echo "Sonraki arayüz/JS/CSS değişikliklerinde hızlı derleme:"
  echo "  cd firefox && \$(uv python find 3.12) ./mach build faster && ../scripts/install-locales.sh"
  echo "  cd firefox && \$(uv python find 3.12) ./mach run"
fi
