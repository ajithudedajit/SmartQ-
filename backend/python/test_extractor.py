#!/usr/bin/env python3
"""
test_extractor.py — SmartQ extraction test suite.

Run from the backend directory with the venv activated:
  python python/test_extractor.py

Exercises native text extraction, scan OCR, page limits, invalid files,
and the JSON subprocess interface using generated fixtures.
"""

import sys
import os
import json
import tempfile
import subprocess

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
EXTRACTOR = os.path.join(SCRIPT_DIR, "extractor.py")
PYTHON = sys.executable

passed = 0
failed = 0


def run(label, fn):
    global passed, failed
    try:
        fn()
        print(f"  PASS  {label}")
        passed += 1
    except AssertionError as e:
        print(f"  FAIL  {label}: {e}")
        failed += 1
    except Exception as e:
        print(f"  FAIL  {label} (unexpected): {e}")
        failed += 1


def call_extractor(pdf_path, options=None):
    """Call the extractor subprocess and return parsed JSON result."""
    payload = json.dumps({"pdfPath": pdf_path, "options": options or {}})
    proc = subprocess.run(
        [PYTHON, EXTRACTOR],
        input=payload.encode(),
        capture_output=True,
        timeout=60,
    )
    stdout_text = proc.stdout.decode()
    for line in stdout_text.splitlines():
        if line.startswith("RESULT:"):
            return json.loads(line[7:])
        elif line.startswith("{"):
            try:
                return json.loads(line)
            except Exception:
                pass
    raise ValueError(f"No valid RESULT: found in stdout: {stdout_text}")


# ---------------------------------------------------------------------------
print("\n=== SmartQ Extractor Tests ===\n")
# ---------------------------------------------------------------------------

# 1. PyMuPDF availability
def test_pymupdf():
    try:
        import pymupdf as fitz
    except ImportError:
        import fitz
    assert fitz.__version__, "fitz version missing"

run("PyMuPDF (fitz) import", test_pymupdf)


# 2. RapidOCR availability
def test_rapidocr():
    from rapidocr_onnxruntime import RapidOCR
    engine = RapidOCR()
    assert engine is not None, "RapidOCR engine failed to instantiate"
    print(f"     RapidOCR OK: {type(engine).__name__}")

run("RapidOCR import + init", test_rapidocr)


# 2b. RapidOCR end-to-end: OCR a synthetic white image with text
def test_rapidocr_e2e():
    import numpy as np
    from rapidocr_onnxruntime import RapidOCR
    import pymupdf as fitz

    with fitz.open() as sample:
        page = sample.new_page(width=400, height=100)
        page.insert_text((20, 58), "Hello OCR", fontsize=32)
        pixmap = page.get_pixmap()
        img_array = np.frombuffer(pixmap.samples, dtype=np.uint8).reshape(pixmap.height, pixmap.width, 3)

    engine = RapidOCR()
    result, _ = engine(img_array)
    assert result is not None, "RapidOCR returned None result"
    texts = [item[1] for item in result if len(item) > 1] if result else []
    assert any("OCR" in text.upper() for text in texts), texts
    print(f"     OCR result texts: {texts}")

run("RapidOCR end-to-end on synthetic image", test_rapidocr_e2e)


def test_text_pdf():
    import pymupdf as fitz

    with tempfile.TemporaryDirectory() as directory:
        filename = os.path.join(directory, "digital.pdf")
        with fitz.open() as doc:
            first = doc.new_page()
            first.insert_text((72, 100), "This test PDF covers modules and computer networks.")
            first.insert_text((72, 120), "Packets move between networks using routing tables.")
            second = doc.new_page()
            second.insert_text((72, 100), "Page two explains transport layer addressing.")
            doc.save(filename)

        result = call_extractor(filename)
        assert result["success"], result.get("error")
        assert len(result["pages"]) == 2
        assert "computer networks" in result["pages"][0]["text"]
        assert result["pages"][0]["method"] == "pymupdf"
        limited = call_extractor(filename, {"max_pages": 1})
        assert [page["pageNumber"] for page in limited["pages"]] == [1]


def test_scanned_pdf():
    import pymupdf as fitz

    with tempfile.TemporaryDirectory() as directory:
        filename = os.path.join(directory, "scanned.pdf")
        with fitz.open() as source, fitz.open() as scan:
            page = source.new_page(width=450, height=220)
            page.insert_text((24, 80), "SMARTQ ROUTING PROTOCOL", fontsize=25)
            page.insert_text((24, 120), "Packets follow routing tables", fontsize=20)
            image = page.get_pixmap(matrix=fitz.Matrix(2, 2))
            scan_page = scan.new_page(width=450, height=220)
            scan_page.insert_image(scan_page.rect, pixmap=image)
            scan.save(filename)

        result = call_extractor(filename)
        assert result["success"], result.get("error")
        assert result["pages"][0]["ocrInvoked"]
        assert "ROUTING" in result["pages"][0]["text"].upper()


run("Normal text PDF extraction and page limit", test_text_pdf)
run("OCR on a synthetic scanned PDF", test_scanned_pdf)


# 4. Corrupted PDF
def test_corrupted():
    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as f:
        f.write(b"%PDF-1.4\nthis is garbage not a real pdf\n")
        tmp = f.name
    try:
        result = call_extractor(tmp)
        assert not result.get("success") or result.get("error") or len(result.get("pages", [])) == 0, \
            "Corrupted PDF should fail gracefully"
    finally:
        os.unlink(tmp)

run("Corrupted PDF handling", test_corrupted)


# 5. Non-PDF file (disguised)
def test_non_pdf():
    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as f:
        f.write(b"PK\x03\x04this is a zip file not a pdf")
        tmp = f.name
    try:
        result = call_extractor(tmp)
        # Should either fail gracefully or return empty pages
        assert isinstance(result, dict), "Result must be a dict"
    finally:
        os.unlink(tmp)

run("Non-PDF (disguised) handling", test_non_pdf)


# 6. Empty/missing file path
def test_missing_path():
    result = call_extractor("/nonexistent/path/to/file.pdf")
    assert not result.get("success"), "Should fail for missing file"
    assert result.get("error"), "Should have an error message"

run("Missing file path error handling", test_missing_path)


# 7. Extractor JSON interface
def test_json_interface():
    result = call_extractor("/nonexistent.pdf")
    assert isinstance(result, dict), "Result must be a dict"
    assert "success" in result, "Result must have 'success' field"

run("Extractor JSON stdin/stdout interface", test_json_interface)


# ---------------------------------------------------------------------------
print(f"\n=== Results: {passed} passed, {failed} failed ===\n")
if failed > 0:
    sys.exit(1)
