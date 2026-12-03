#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OBJ_DIR="${LOOM_OBJ_DIR:-$ROOT_DIR/obj-loom}"
L10N_DIR="$ROOT_DIR/.l10n-upstream"
OVERLAY_L10N_DIR="$ROOT_DIR/overlay-l10n"
L10N_REPO="https://github.com/mozilla-l10n/firefox-l10n.git"

# Extensible locale list: default is "tr". Future languages can be added like:
#   LOOM_LOCALES="tr,de,fr" ./scripts/install-locales.sh
LOCALES_CSV="${LOOM_LOCALES:-tr}"
IFS=',' read -r -a LOCALE_LIST <<< "$LOCALES_CSV"

if [[ ! -d "$OBJ_DIR/dist/bin" ]]; then
  echo "Hata: $OBJ_DIR/dist/bin bulunamadı. Önce tarayıcıyı derleyin (./mach build veya ./mach build faster)." >&2
  exit 1
fi

# Fetch/update requested locales from Mozilla's official firefox-l10n repo (sparse checkout)
NEED_FETCH=false
for loc in "${LOCALE_LIST[@]}"; do
  loc="${loc// /}"
  [[ -z "$loc" ]] && continue
  if [[ ! -d "$L10N_DIR/$loc" ]]; then
    NEED_FETCH=true
  fi
done

if [[ "$NEED_FETCH" == true ]]; then
  echo "[Loom i18n] Resmi Mozilla dil paketleri indiriliyor (${LOCALES_CSV})..."
  if [[ ! -d "$L10N_DIR/.git" ]]; then
    git clone --depth 1 --filter=blob:none --sparse "$L10N_REPO" "$L10N_DIR"
  fi
  git -C "$L10N_DIR" sparse-checkout add "${LOCALE_LIST[@]}"
fi

PYTHON_BIN=""
if command -v python3 >/dev/null 2>&1; then
  PYTHON_BIN="python3"
elif command -v python >/dev/null 2>&1; then
  PYTHON_BIN="python"
elif command -v uv >/dev/null 2>&1; then
  PYTHON_BIN="$(uv python find 3.12)"
else
  echo "Hata: Python 3 bulunamadı." >&2
  exit 1
fi

"$PYTHON_BIN" "$ROOT_DIR/scripts/stage_locales.py" \
  --repo-root "$ROOT_DIR" \
  --obj-dir "$OBJ_DIR" \
  --l10n-root "$L10N_DIR" \
  --overlay-root "$OVERLAY_L10N_DIR" \
  --locales "$LOCALES_CSV"

# Ensure Gecko invalidates startupCache/scriptCache.bin on the next real launch
if [[ -d "$OBJ_DIR/dist/bin/browser" ]]; then
  touch "$OBJ_DIR/dist/bin/browser/.purgecaches"
fi
