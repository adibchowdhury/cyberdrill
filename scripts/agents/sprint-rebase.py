#!/usr/bin/env python3
"""Replay a sprint pull request's changes on top of main, for the merge bot.

Usage: sprint-rebase.py <base> <pr> <main>   (three commits; prints nothing, writes files)

Every project pull request adds its project to the end of the same shared lists
(the path's scenario lab file, test lists), so once one merges, the others
conflict. For each file the pull request changed, this writes main's version
with the pull request's change applied:

1. git's own three-way merge, when it is clean; otherwise
2. when the pull request only inserted lines into that file, each inserted block
   is put back before the same three following lines in main's version, which
   must occur exactly once there.

Anything else exits with status 1 and leaves the pull request to its author.
CI must pass on the result before anything merges.
"""
import difflib
import os
import subprocess
import sys
import tempfile


def show(commit, path):
    r = subprocess.run(["git", "show", f"{commit}:{path}"], capture_output=True)
    return r.stdout if r.returncode == 0 else None


def insert_only(base, pr, main):
    b, p, m = base.splitlines(True), pr.splitlines(True), main.splitlines(True)
    inserts = []
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, b, p, autojunk=False).get_opcodes():
        if tag == "equal":
            continue
        if tag != "insert":
            return None
        inserts.append((i1, p[j1:j2]))
    for k, block in reversed(inserts):
        anchor = b[k:k + 3]
        if not anchor:
            m = m + block
            continue
        hits = [i for i in range(len(m) - len(anchor) + 1) if m[i:i + len(anchor)] == anchor]
        if len(hits) != 1:
            return None
        m = m[:hits[0]] + block + m[hits[0]:]
    return b"".join(m)


def main():
    base, pr, mainc = sys.argv[1:4]
    files = subprocess.run(["git", "diff", "--name-only", base, pr], capture_output=True, text=True, check=True).stdout.split()
    for f in files:
        b, p, m = show(base, f), show(pr, f), show(mainc, f)
        if p is None:
            print(f"{f}: deleted by the pull request", file=sys.stderr)
            return 1
        if m == b or m == p:
            out = p
        elif b is None:
            print(f"{f}: added on both sides", file=sys.stderr)
            return 1
        else:
            with tempfile.TemporaryDirectory() as tmp:
                paths = []
                for name, text in (("main", m), ("base", b), ("pr", p)):
                    path = os.path.join(tmp, name)
                    with open(path, "wb") as fh:
                        fh.write(text)
                    paths.append(path)
                r = subprocess.run(["git", "merge-file", "-p", *paths], capture_output=True)
            if r.returncode == 0:
                out = r.stdout
            else:
                out = insert_only(b, p, m)
                if out is None:
                    print(f"{f}: conflicts that are not just added lines", file=sys.stderr)
                    return 1
        if os.path.dirname(f):
            os.makedirs(os.path.dirname(f), exist_ok=True)
        with open(f, "wb") as fh:
            fh.write(out)
        print(f"{f}: replayed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
