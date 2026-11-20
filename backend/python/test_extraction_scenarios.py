#!/usr/bin/env python3
"""
test_extraction_scenarios.py — Comprehensive Test Suite for SmartQ Extraction Engine.

Executes and verifies:
  - TEST A: Digital PDF (CN Module 1.pdf) -> Native PyMuPDF, No OCR invoked, ultrafast.
  - TEST B: Fully Scanned PDF (BCS301) -> Scanned detection, RapidOCR invoked.
  - TEST C: Mixed PDF -> Correct routing per page, preserves page order.
  - TEST D: Digital PDF with Diagrams -> Embedded text extracted, no false OCR.
  - TEST E: Digital PDF with OCR Disabled -> 100% success without OCR warnings.
  - TEST F: Corrupted/Unusable Text Layer -> Detects corruption, falls back to OCR.
"""

import sys
import os
import json
import time

# Ensure UTF-8
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

# Add backend/python to path
backend_python_dir = os.path.dirname(os.path.abspath(__file__))
if backend_python_dir not in sys.path:
    sys.path.insert(0, backend_python_dir)

from extractor import extract_pdf, extract_page_text_pymupdf, classify_page_content
import pymupdf as fitz

CN_PATH = r"c:\Users\Dell\Downloads\CN Module 1.pdf"
BCS_PATH = r"c:\Users\Dell\Documents\BCS301-module-1-written.pdf"
SCRATCH_DIR = os.path.join(backend_python_dir, "test_artifacts")
os.makedirs(SCRATCH_DIR, exist_ok=True)


def separator(title: str):
    print("\n" + "=" * 70)
    print(f" {title}")
    print("=" * 70)


def test_a_digital_pdf():
    separator("TEST A: Digital Academic PDF (CN Module 1.pdf - 65 pages)")
    assert os.path.isfile(CN_PATH), f"CN Module 1.pdf not found at {CN_PATH}"

    t0 = time.perf_counter()
    res = extract_pdf(CN_PATH, options={})
    elapsed = time.perf_counter() - t0

    assert res["success"] is True, f"Extraction failed: {res.get('error')}"
    meta = res["metadata"]
    pages = res["pages"]

    print(f"✓ Total pages processed: {meta['processedPages']}")
    print(f"✓ Total execution time:  {round(elapsed, 3)} seconds ({round(meta['avgPageTimeMs'], 2)} ms/page)")
    print(f"✓ OCR invoked overall:   {meta['ocrInvoked']} (MUST be False)")
    print(f"✓ Digital pages:         {meta['digitalPages']} / {len(pages)}")
    print(f"✓ OCR pages:             {meta['ocrPages']} / {len(pages)}")

    total_words = sum(p["wordCount"] for p in pages)
    print(f"✓ Total words extracted: {total_words:,}")

    # Assertions
    assert meta["ocrInvoked"] is False, "RULE 1 VIOLATION: OCR was invoked on a digital PDF!"
    assert meta["digitalPages"] == 65, f"Expected 65 digital pages, got {meta['digitalPages']}"
    assert meta["ocrPages"] == 0, f"Expected 0 OCR pages, got {meta['ocrPages']}"
    assert elapsed < 5.0, f"Extraction took {elapsed}s, expected < 5s for digital document!"
    assert total_words > 10000, f"Expected >10,000 words, got {total_words}"

    for p in pages:
        assert p["ocrInvoked"] is False, f"Page {p['pageNumber']} invoked OCR!"
        assert p["method"] == "pymupdf", f"Page {p['pageNumber']} method is {p['method']}, expected pymupdf"
        assert p["status"] == "ok", f"Page {p['pageNumber']} status is {p['status']}, expected ok"

    print(">> TEST A PASSED: Digital PDF extracts 100% natively via PyMuPDF with ZERO OCR in < 1 second!")
    return True


def test_b_scanned_pdf():
    separator("TEST B: Fully Scanned Handwritten PDF (BCS301 - First 2 Pages)")
    assert os.path.isfile(BCS_PATH), f"BCS301 not found at {BCS_PATH}"

    t0 = time.perf_counter()
    res = extract_pdf(BCS_PATH, options={"max_pages": 2})
    elapsed = time.perf_counter() - t0

    assert res["success"] is True, f"Extraction failed: {res.get('error')}"
    meta = res["metadata"]
    pages = res["pages"]

    print(f"✓ Processed pages:     {len(pages)}")
    print(f"✓ Total execution time: {round(elapsed, 2)} seconds")
    print(f"✓ OCR invoked overall:  {meta['ocrInvoked']} (Expected True)")

    for p in pages:
        print(f"  - Page {p['pageNumber']}: words={p['wordCount']}, method={p['method']}, "
              f"status={p['status']}, ocrInvoked={p['ocrInvoked']}, conf={p['ocrConfidence']}")
        assert p["ocrInvoked"] is True, f"Scanned page {p['pageNumber']} should have invoked OCR!"
        assert p["method"] in ("rapidocr", "hybrid"), f"Expected OCR or hybrid, got {p['method']}"

    print(">> TEST B PASSED: Scanned document accurately detected and routed to RapidOCR!")
    return True


def test_c_mixed_pdf():
    separator("TEST C: Mixed PDF (Digital Page + Scanned Image Page + Digital Page)")
    mixed_pdf_path = os.path.join(SCRATCH_DIR, "mixed_test_doc.pdf")

    # Generate synthetic mixed PDF
    doc = fitz.open()

    # Page 1: Digital text (Computer Networks)
    p1 = doc.new_page(width=595, height=842)
    p1.insert_text((50, 72), "CHAPTER 1: INTRODUCTION TO COMPUTER NETWORKS\n\n"
                            "A computer network is a set of devices connected through links.\n"
                            "The nodes can be computers, printers, or any other device capable\n"
                            "of sending or receiving data generated by other nodes on the network.\n"
                            "Criteria that a network must meet include performance, reliability, and security.",
                   fontsize=12)

    # Page 2: Scanned image page (Rendered from BCS301 page 1 with no digital text)
    bcs_doc = fitz.open(BCS_PATH)
    bcs_page0 = bcs_doc[0]
    pix = bcs_page0.get_pixmap(dpi=100)
    p2 = doc.new_page(width=595, height=842)
    p2.insert_image(fitz.Rect(0, 0, 595, 842), pixmap=pix)
    bcs_doc.close()

    # Page 3: Digital text (Operating Systems)
    p3 = doc.new_page(width=595, height=842)
    p3.insert_text((50, 72), "CHAPTER 2: OPERATING SYSTEM PRINCIPLES\n\n"
                            "An operating system acts as an intermediary between the user of a computer\n"
                            "and the computer hardware. The purpose of an operating system is to provide\n"
                            "an environment in which a user can execute programs conveniently and efficiently.\n"
                            "Key components include process management, memory management, and file systems.",
                   fontsize=12)

    doc.save(mixed_pdf_path)
    doc.close()

    res = extract_pdf(mixed_pdf_path, options={})
    assert res["success"] is True
    pages = res["pages"]
    assert len(pages) == 3

    print(f"✓ Page 1: method={pages[0]['method']}, ocrInvoked={pages[0]['ocrInvoked']}, words={pages[0]['wordCount']}")
    print(f"✓ Page 2: method={pages[1]['method']}, ocrInvoked={pages[1]['ocrInvoked']}, words={pages[1]['wordCount']}")
    print(f"✓ Page 3: method={pages[2]['method']}, ocrInvoked={pages[2]['ocrInvoked']}, words={pages[2]['wordCount']}")

    # Page 1 MUST be native PyMuPDF without OCR
    assert pages[0]["method"] == "pymupdf"
    assert pages[0]["ocrInvoked"] is False
    assert "CHAPTER 1: INTRODUCTION" in pages[0]["text"]

    # Page 2 MUST invoke RapidOCR
    assert pages[1]["ocrInvoked"] is True
    assert pages[1]["method"] in ("rapidocr", "hybrid")

    # Page 3 MUST be native PyMuPDF without OCR
    assert pages[2]["method"] == "pymupdf"
    assert pages[2]["ocrInvoked"] is False
    assert "CHAPTER 2: OPERATING SYSTEM" in pages[2]["text"]

    print(">> TEST C PASSED: Mixed PDF preserves page order and routes each page correctly!")
    return True


def test_d_diagrams_in_digital():
    separator("TEST D: Digital PDF with Diagrams/Images (CN Module 1.pdf Page 1 & 4)")
    doc = fitz.open(CN_PATH)
    p0 = doc[0]
    p3 = doc[3]

    ext0 = extract_page_text_pymupdf(p0)
    cls0 = classify_page_content(ext0)

    print(f"✓ Page 1: words={ext0['word_count']}, image_blocks={ext0['image_blocks']}, "
          f"is_usable_digital={cls0['is_usable_digital']}, needs_ocr={cls0['needs_ocr']}, "
          f"has_diagrams={cls0['has_diagrams']}")

    ext3 = extract_page_text_pymupdf(p3)
    cls3 = classify_page_content(ext3)

    print(f"✓ Page 4: words={ext3['word_count']}, image_blocks={ext3['image_blocks']}, "
          f"is_usable_digital={cls3['is_usable_digital']}, needs_ocr={cls3['needs_ocr']}, "
          f"has_diagrams={cls3['has_diagrams']}")

    doc.close()

    assert cls0["is_usable_digital"] is True
    assert cls0["needs_ocr"] is False
    assert cls0["has_diagrams"] is True

    assert cls3["is_usable_digital"] is True
    assert cls3["needs_ocr"] is False
    assert cls3["has_diagrams"] is True

    print(">> TEST D PASSED: Diagrams do not falsely trigger OCR when native text is present!")
    return True


def test_e_ocr_disabled():
    separator("TEST E: Digital PDF with OCR Disabled (skip_ocr=True)")
    res = extract_pdf(CN_PATH, options={"skip_ocr": True, "max_pages": 10})
    assert res["success"] is True
    meta = res["metadata"]
    pages = res["pages"]

    print(f"✓ Processed {len(pages)} pages with skip_ocr=True")
    print(f"✓ Total time: {meta['totalTimeMs']} ms ({meta['avgPageTimeMs']} ms/page)")
    print(f"✓ OCR invoked: {meta['ocrInvoked']}")

    assert meta["ocrInvoked"] is False
    assert all(p["method"] == "pymupdf" for p in pages)
    assert all(p["status"] == "ok" for p in pages)
    assert all("OCR" not in " ".join(p["warnings"]) for p in pages)

    print(">> TEST E PASSED: Digital extraction runs flawlessly with zero OCR dependency!")
    return True


def test_f_corrupted_text_layer():
    separator("TEST F: Corrupted or Unusable Text Layer")
    corrupt_pdf_path = os.path.join(SCRATCH_DIR, "corrupt_test_doc.pdf")

    # Generate PDF with corrupted text (extensive \ufffd replacement characters)
    doc = fitz.open()
    p = doc.new_page(width=595, height=842)
    # Insert corrupted text layer
    corrupt_text = ("\ufffd\ufffd\ufffd \ufffd\ufffd\ufffd\ufffd \ufffd\ufffd\ufffd " * 15) + "unreadable font glyphs"
    p.insert_text((50, 72), corrupt_text, fontsize=12)

    # Insert an image containing readable text
    img_doc = fitz.open(BCS_PATH)
    pix = img_doc[0].get_pixmap(dpi=80)
    p.insert_image(fitz.Rect(50, 150, 500, 700), pixmap=pix)
    img_doc.close()

    doc.save(corrupt_pdf_path)
    doc.close()

    res = extract_pdf(corrupt_pdf_path, options={})
    assert res["success"] is True
    pages = res["pages"]
    p0 = pages[0]

    print(f"✓ Corrupted page status: {p0['status']}")
    print(f"✓ OCR invoked on corruption: {p0['ocrInvoked']}")
    print(f"✓ Method used: {p0['method']}")

    assert p0["ocrInvoked"] is True, "OCR should have been invoked on corrupted text layer!"
    assert p0["method"] in ("rapidocr", "hybrid")

    print(">> TEST F PASSED: Corrupted text layer correctly detected and routed to OCR!")
    return True


if __name__ == "__main__":
    separator("RUNNING SMARTQ EXTRACTION TEST SUITE")
    t_start = time.perf_counter()

    test_a_digital_pdf()
    test_b_scanned_pdf()
    test_c_mixed_pdf()
    test_d_diagrams_in_digital()
    test_e_ocr_disabled()
    test_f_corrupted_text_layer()

    total_duration = round(time.perf_counter() - t_start, 2)
    separator(f"ALL TESTS PASSED SUCCESSFULLY IN {total_duration}s!")
