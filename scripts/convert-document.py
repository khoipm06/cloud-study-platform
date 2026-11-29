import os
import resource
import subprocess
import sys
import tempfile
import zipfile
from io import BytesIO
from pathlib import Path

LIMIT = 2 * 1024 * 1024
OFFICE = {
    "docx": "word/document.xml",
    "xlsx": "xl/workbook.xml",
    "pptx": "ppt/presentation.xml",
}

def command(*args, data=None):
    return subprocess.run(
        args, input=data, capture_output=True, check=True, timeout=12,
    ).stdout

def ocr(data):
    return command("tesseract", "stdin", "stdout", "-l", "vie+eng", data=data).decode()

def extract(extension, data):
    if extension in OFFICE:
        with zipfile.ZipFile(BytesIO(data)) as archive:
            entries = archive.infolist()
            if len(entries) > 1024 or sum(entry.file_size for entry in entries) > 32 * 1024 * 1024:
                raise ValueError("Office package exceeds expansion limits")
            if OFFICE[extension] not in archive.namelist():
                raise ValueError("Office package does not match extension")
        from markitdown import MarkItDown, StreamInfo
        from requests import Session

        class OfflineSession(Session):
            def request(self, *args, **kwargs):
                raise ValueError("Remote content is unavailable during document conversion")

        return MarkItDown(enable_plugins=False, requests_session=OfflineSession()).convert_stream(
            BytesIO(data), stream_info=StreamInfo(extension="." + extension),
        ).text_content
    if extension == "pdf" and data.startswith(b"%PDF-"):
        text = command("pdftotext", "-f", "1", "-l", "25", "-layout", "-", "-", data=data).decode()
        if text.strip():
            return text
        with tempfile.TemporaryDirectory() as folder:
            pdf = Path(folder) / "document.pdf"
            pdf.write_bytes(data)
            command("pdftoppm", "-f", "1", "-l", "4", "-scale-to", "1800", "-png", str(pdf), str(Path(folder) / "page"))
            return "\n\n".join(ocr(page.read_bytes()) for page in sorted(Path(folder).glob("page-*.png")))
    signature = {
        "png": data.startswith(b"\x89PNG\r\n\x1a\n"),
        "jpg": data.startswith(b"\xff\xd8\xff"),
        "jpeg": data.startswith(b"\xff\xd8\xff"),
        "webp": data.startswith(b"RIFF") and data[8:12] == b"WEBP",
    }
    if signature.get(extension):
        return ocr(data)
    raise ValueError("Unsupported file format")

def main():
    resource.setrlimit(resource.RLIMIT_AS, (768 * 1024 * 1024,) * 2)
    resource.setrlimit(resource.RLIMIT_CPU, (12, 12))
    resource.setrlimit(resource.RLIMIT_FSIZE, (12 * 1024 * 1024,) * 2)
    os.environ["OMP_THREAD_LIMIT"] = "1"
    os.environ["OPENBLAS_NUM_THREADS"] = "1"
    data = sys.stdin.buffer.read(LIMIT + 1)
    if not data or len(data) > LIMIT:
        raise ValueError("Document exceeds input size limit")
    print(extract(sys.argv[1], data).replace("\x00", "").strip()[:60000])

if __name__ == "__main__":
    try:
        main()
    except Exception:
        sys.exit(1)
