#!/usr/bin/env python3
"""
test_extractor.py — SmartQ extraction test suite.

Run from the backend directory with the venv activated:
  python python/test_extractor.py

Tests:
  1. Normal text PDF (generated on-the-fly with reportlab if available, otherwise skipped)
  2. Encrypted PDF detection
  3. Corrupted file detection
  4. Extractor JSON interface (stdin/stdout round-trip)
  5. PyMuPDF availability
  6. PaddleOCR availability (non-fatal)

Results are printed to stdout as a simple pass/fail report.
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
skipped = 0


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


def skip(label, reason):
    global skipped
    print(f"  SKIP  {label}: {reason}")
    skipped += 1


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
    from PIL import Image, ImageDraw, ImageFont

    # Create a simple 400x100 white image with black "Hello OCR" text
    img = Image.new("RGB", (400, 100), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype("arial.ttf", 32)
    except Exception:
        font = ImageFont.load_default()
    draw.text((20, 30), "Hello OCR", fill=(0, 0, 0), font=font)

    img_array = np.array(img)
    engine = RapidOCR()
    result, _ = engine(img_array)
    assert result is not None, "RapidOCR returned None result"
    texts = [item[1] for item in result if len(item) > 1] if result else []
    # We just verify something was returned (font rendering varies by system)
    print(f"     OCR result texts: {texts}")

run("RapidOCR end-to-end on synthetic image", test_rapidocr_e2e)


# 3. Normal text PDF with reportlab
def test_text_pdf():
    try:
        from reportlab.lib.pagesizes import letter
        from reportlab.pdfgen import canvas as rl_canvas
    except ImportError:
        skip("Normal text PDF extraction", "reportlab not installed (pip install reportlab to enable)")
        return

    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as f:
        tmp = f.name

    try:
        c = rl_canvas.Canvas(tmp, pagesize=letter)
        c.drawString(72, 720, "This is a test PDF for SmartQ extraction.")
        c.drawString(72, 700, "Second line of text on page one.")
        c.showPage()
        c.drawString(72, 720, "Page two content: mathematics alpha beta gamma delta.")
        c.save()

        result = call_extractor(tmp)
        assert result.get("success"), f"Extraction failed: {result.get('error')}"
        assert len(result["pages"]) == 2, f"Expected 2 pages, got {len(result['pages'])}"
        p1 = result["pages"][0]["text"]
        assert "test PDF" in p1 or "SmartQ" in p1, f"Expected text not found in page 1: {repr(p1[:200])}"
        wc = result["pages"][0]["wordCount"]
        assert wc >= 5, f"Word count too low: {wc}"
    finally:
        os.unlink(tmp)

run("Normal text PDF extraction", test_text_pdf)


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
print(f"\n=== Results: {passed} passed, {failed} failed, {skipped} skipped ===\n")
if failed > 0:
    sys.exit(1)
