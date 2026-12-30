#!/bin/sh
set -eu
case ${0##*/} in
  dirname)
    case "$SETUP_FAULT" in
      dirname) exit 73 ;;
      cd) printf '%s\n' ./keep ;;
      *) exec /usr/bin/dirname "$@" ;;
    esac ;;
  mktemp)
    if [ "$SETUP_FAULT" = axioms ]; then
      mkdir "$TMPDIR/allocated"
      printf '%s\n' "$TMPDIR/allocated"
    else
      template=${2:-}
      printf 'setup probe: mktemp failed for %s\n' "${template##*/}" >&2
      exit 73
    fi ;;
  lake)
    printf '%s\n' 'setup probe: unexpected build after setup failed' >&2
    exit 74 ;;
  rm)
    for path do
      case "$path" in
        -*) ;;
        /*) printf '%s\n' "$path" ;;
        *) printf '%s/%s\n' "$(pwd -P)" "$path" ;;
      esac
    done >>"$SETUP_REMOVALS"
    [ "$SETUP_FAULT" = axioms ] || exit 73 ;;
esac
