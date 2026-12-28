"""Local, non-network history and static bundle check. Never print matching content."""

from pathlib import Path
import subprocess, re, sys


def git(*args):
    return subprocess.check_output(["git", *args])


pattern = rb"(?i)(?:AIza[\w-]{35}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[\w]{35,}|sk-[A-Za-z0-9_-]{24,}|sb_secret_[\w-]{18,}|postgres(?:ql)?://[^:/\s]+:[^@\s]+@|-----BEGIN [A-Z ]*PRIVATE KEY-----|eyJ[\w-]{20,}\.[\w-]{15,}\.[\w-]{20,})"
seen = set()
for rev in git("rev-list", "--all").decode().splitlines():
    for line in git("ls-tree", "-r", rev).decode().splitlines():
        info, path = line.split("\t")
        sha = info.split()[-1]
        if sha in seen:
            continue
        seen.add(sha)
        if (Path(path).name.startswith(".env") and path != ".env.example") or re.search(
            pattern, git("cat-file", "blob", sha)
        ):
            sys.exit("Inspect " + path)
count = 0
for p in Path("apps/web/.next/static").rglob("*.js"):
    count += 1
    if re.search(
        pattern + rb"|GEMINI_API_KEY|TAVILY_API_KEY|DATABASE_URL", p.read_bytes()
    ):
        sys.exit("Inspect " + str(p))
print(len(seen), "unique tracked blobs;", count, "JS bundles checked")
