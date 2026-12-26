#!/usr/bin/env bash
# Is <head> a clean rebase of the reviewed commit <reviewed>?
#
# Used by the manager (see "Merging" in docs/agents/conventions.md). A review of <reviewed> still
# counts for <head> when the pull request changes exactly the same files in exactly the same way,
# except the shared list files below, where <head> may only add lines (and tick backlog items).
#
# Usage: scripts/agents/clean-rebase.sh <reviewed-sha> <head-sha> [main-ref]
# Prints why and exits 0 for a clean rebase, 1 otherwise.
set -euo pipefail

reviewed=$1
head=$2
main=${3:-origin/main}

# Files every pull request of a kind appends to, so they conflict whenever two are merged.
LIST_FILES="components/visuals/registry.ts docs/agents/backlog.md docs/media-sources.md lib/sim/projects/index.ts lib/sims/registry.ts"
is_list() { case " $LIST_FILES " in *" $1 "*) return 0 ;; *) return 1 ;; esac; }

reviewed_base=$(git merge-base "$main" "$reviewed")
head_base=$(git merge-base "$main" "$head")

changed() { git diff --name-only "$1" "$2" | sort; }
other() { grep -vxF -f <(tr ' ' '\n' <<<"$LIST_FILES") || true; }

reviewed_files=$(changed "$reviewed_base" "$reviewed" | other)
head_files=$(changed "$head_base" "$head" | other)
if [ "$reviewed_files" != "$head_files" ]; then
  echo "not clean: the pull request now changes a different set of files"
  diff <(echo "$reviewed_files") <(echo "$head_files") || true
  exit 1
fi

patch() { git diff "$1" "$2" -- "$3" | git patch-id --stable | cut -d' ' -f1; }
while IFS= read -r file; do
  [ -z "$file" ] && continue
  if [ "$(patch "$reviewed_base" "$reviewed" "$file")" != "$(patch "$head_base" "$head" "$file")" ]; then
    echo "not clean: $file changed after review"
    exit 1
  fi
done <<<"$head_files"

for file in $LIST_FILES; do
  diff_text=$(git diff "$head_base" "$head" -- "$file")
  [ -z "$diff_text" ] && continue
  removed=$(grep -E '^-' <<<"$diff_text" | grep -vE '^---' || true)
  added=$(grep -E '^\+' <<<"$diff_text" | grep -vE '^\+\+\+' || true)
  while IFS= read -r line; do
    [ -z "$line" ] && continue
    # The only removal allowed is ticking a backlog item: "- [ ] x" becomes "- [x] x".
    if [ "$file" = "docs/agents/backlog.md" ] && [[ "$line" == "-- [ ] "* ]]; then
      item=${line#"-- [ ] "}
      if grep -qF -- "+- [x] $item" <<<"$added"; then continue; fi
    fi
    echo "not clean: $file removes or rewrites a line: ${line:1}"
    exit 1
  done <<<"$removed"
done

echo "clean: same changes as $reviewed, rebased onto $main (list files only add lines)"
