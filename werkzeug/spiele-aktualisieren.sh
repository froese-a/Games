#!/bin/sh
# Holt die neueste Fassung von Farm Tycoon und Ridge Rascals aus ihren Repositories nach spiele/.
# Fast and Life läuft auf seiner eigenen Adresse und ist dadurch immer aktuell.
# Aufruf: sh werkzeug/spiele-aktualisieren.sh
set -e
ziel="$(cd "$(dirname "$0")/.." && pwd)/spiele"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

hole() { # Ordner in spiele/, Repository, Dateien und Ordner des Spiels
  ordner="$1"; repo="$2"; shift 2
  git clone -q --depth 1 "https://github.com/froese-a/$repo" "$tmp/$ordner"
  mkdir "$tmp/$ordner-neu"
  for teil in "$@"; do cp -r "$tmp/$ordner/$teil" "$tmp/$ordner-neu/"; done
  rm -rf "${ziel:?}/$ordner"
  mkdir -p "$ziel"
  mv "$tmp/$ordner-neu" "$ziel/$ordner"
  echo "$ordner: $(git -C "$tmp/$ordner" log -1 --format='%h %s')"
}

hole farm-tycoon farm-tycoon index.html css fonts js vendor
hole ridge-rascals hillclimb-racing index.html stil.css js
