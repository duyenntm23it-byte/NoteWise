import os
import shutil
import subprocess
from io import BytesIO
from pathlib import Path
from threading import Lock
from time import monotonic

import pypdfium2 as pdfium

# PDFium calls must never run concurrently in the same process.
_pdfium_lock = Lock()


def read_scanned_pages(content: bytes, page_indexes: list[int]) -> dict[int, str]:
    executable = os.environ.get("NOTEWISE_TESSERACT") or shutil.which("tesseract")
    if executable is None and os.name == "nt":
        program_files = Path(os.environ.get("ProgramFiles", r"C:\Program Files"))
        installed = program_files / "Tesseract-OCR" / "tesseract.exe"
        if installed.is_file():
            executable = str(installed)
    if not executable:
        raise RuntimeError("OCR requires Tesseract with Vietnamese and English language data.")
    if len(page_indexes) > 60:
        raise RuntimeError("Split the PDF into files with at most 60 scanned pages each.")

    user_data = Path(os.environ.get("LOCALAPPDATA", "")) / "NoteWiseLocal" / "tessdata"
    tessdata = os.environ.get("TESSDATA_PREFIX")
    if tessdata is None and os.name == "nt" and user_data.is_dir():
        tessdata = str(user_data)
    data_args = ["--tessdata-dir", tessdata] if tessdata else []

    deadline = monotonic() + 120
    result = {}
    with _pdfium_lock:
        document = pdfium.PdfDocument(content)
    try:
        for index in page_indexes:
            timeout = min(15, deadline - monotonic())
            if timeout <= 0:
                raise RuntimeError("OCR took too long. Split the PDF into smaller files.")
            with _pdfium_lock:
                page = document[index]
                try:
                    width, height = page.get_size()
                    bitmap = page.render(scale=min(3, 2400 / max(width, height)))
                    try:
                        with BytesIO() as output:
                            bitmap.to_pil().save(output, format="PNG")
                            image = output.getvalue()
                    finally:
                        bitmap.close()
                finally:
                    page.close()
            try:
                recognition = subprocess.run(
                    [executable, "stdin", "stdout", "-l", "vie+eng", *data_args],
                    input=image, capture_output=True, timeout=timeout, check=True,
                    env={**os.environ, "OMP_THREAD_LIMIT": "2"},
                    creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
                )
            except subprocess.TimeoutExpired as exc:
                raise RuntimeError("OCR took too long. Split the PDF into smaller files.") from exc
            except (OSError, subprocess.CalledProcessError) as exc:
                raise RuntimeError(
                    "OCR requires Tesseract with Vietnamese and English language data."
                ) from exc
            result[index] = recognition.stdout.decode("utf-8").strip()
    finally:
        with _pdfium_lock:
            document.close()
    return result
