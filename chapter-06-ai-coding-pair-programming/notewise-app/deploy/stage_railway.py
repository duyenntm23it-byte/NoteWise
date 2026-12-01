"""Copy the deployable working-tree sources into two temporary directories."""

import shutil
import subprocess
from pathlib import Path
from tempfile import mkdtemp

APP_ROOT = Path(__file__).resolve().parents[1]
REQUIRED_FILES = (
    "backend/.dockerignore",
    "backend/Dockerfile",
    "backend/alembic.ini",
    "backend/alembic/versions/0007_quiz_exams.py",
    "backend/alembic/versions/0008_quiz_citations.py",
    "backend/alembic/versions/0009_quiz_courses.py",
    "backend/app/services/quiz_import.py",
    "backend/requirements.txt",
    "frontend/.dockerignore",
    "frontend/Dockerfile",
    "frontend/next-env.d.ts",
    "frontend/next.config.ts",
    "frontend/package-lock.json",
    "frontend/package.json",
    "frontend/postcss.config.js",
    "frontend/public/demo/phuong-phap-on-tap.pdf",
    "frontend/src/components/today-workspace.tsx",
    "frontend/tailwind.config.js",
    "frontend/tsconfig.json",
)
SOURCE_EXTENSIONS = {
    ("backend", "app"): {".py"},
    ("backend", "alembic"): {".mako", ".py"},
    ("frontend", "src"): {".css", ".svg", ".ts", ".tsx"},
}


def main() -> None:
    listing = subprocess.check_output(
        [
            "git", "ls-files", "-z", "--cached", "--others", "--exclude-standard",
            "--", "backend/app", "backend/alembic", "frontend/src",
        ],
        cwd=APP_ROOT,
    )
    files = {Path(name) for name in REQUIRED_FILES}
    for name in listing.decode("utf-8").split("\0"):
        relative = Path(name)
        if any(part.startswith(".") or part == "__pycache__" for part in relative.parts):
            continue
        extensions = SOURCE_EXTENSIONS.get(relative.parts[:2], ())
        if relative.suffix in extensions and (APP_ROOT / relative).exists():
            files.add(relative)

    # Reject links and missing inputs before copying any files.
    for relative in sorted(files):
        source = APP_ROOT / relative
        if source.resolve() != source or not source.is_file():
            raise SystemExit(f"Expected a regular source file: {relative}")

    destination = Path(mkdtemp(prefix="notewise-railway-"))
    for relative in sorted(files):
        target = destination / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(APP_ROOT / relative, target)
    print(destination)


if __name__ == "__main__":
    main()
