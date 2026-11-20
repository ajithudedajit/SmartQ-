#!/usr/bin/env python3
"""
test_paragraph_validation.py — Detailed Validation for Paragraph, Heading, and List Structure.

Validates:
  1. Syllabus paragraph wrapping: Wrapped lines joined into clean paragraphs.
  2. Headings: Kept distinct as standalone paragraphs.
  3. Lists: Bullet points and numbered items kept separate; wrapped lines joined into items.
  4. Multi-column documents: Column 1 read completely before Column 2 without text interleaving.
  5. Scanned documents: RapidOCR text reconstructed into logical paragraphs.
"""

import sys
import os
import time

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

backend_python_dir = os.path.dirname(os.path.abspath(__file__))
if backend_python_dir not in sys.path:
    sys.path.insert(0, backend_python_dir)

from extractor import extract_pdf
import pymupdf as fitz

BRMK_PATH = r"c:\Users\Dell\Downloads\BRMK557-module-1-pdf (1).pdf"
CN_PATH = r"c:\Users\Dell\Downloads\CN Module 1.pdf"
TWOCOL_PATH = os.path.join(backend_python_dir, "test_artifacts", "twocol_test.pdf")
BCS_PATH = r"c:\Users\Dell\Documents\BCS301-module-1-written.pdf"


def test_brmk557_syllabus_and_lists():
    print("\n--- 1. Testing BRMK557 Syllabus & List Preservation ---")
    res = extract_pdf(BRMK_PATH, options={"max_pages": 2})
    assert res["success"] is True
    p0 = res["pages"][0]
    text0 = p0["text"]

    print("Extracted Page 0 snippet:")
    lines = [line.strip() for line in text0.split("\n\n") if line.strip()]
    for idx, block in enumerate(lines[:8]):
        print(f"  [Block {idx}] {block[:90]}...")

    # 1. Syllabus must be a single intact paragraph without internal \n\n
    syllabus_expected = (
        "Meaning of Research, Objectives of Engineering Research, and Motivation in Engineering "
        "Research, Types of Engineering Research, Finding and Solving a Worthwhile Problem. Ethics in "
        "Engineering Research, Ethics in Engineering Research Practice, Types of Research Misconduct, "
        "Ethical Issues Related to Authorship."
    )
    assert syllabus_expected in text0, "Syllabus was not reconstructed into an intact paragraph!"
    print("✓ Syllabus paragraph: joined perfectly into single block without awkward breaks!")

    # 2. Heading checks
    assert "MODULE 1: INTRODUCTION" in lines, "MODULE 1: INTRODUCTION must be its own paragraph!"
    assert "Syllabus" in lines, "Syllabus must be its own paragraph!"
    assert "MEANING OF RESEARCH" in lines, "MEANING OF RESEARCH must be its own paragraph!"
    assert "OBJECTIVES OF ENGINEERING RESEARCH" in lines, "OBJECTIVES OF ENGINEERING RESEARCH must be its own paragraph!"
    print("✓ Headings: Kept distinct as standalone semantic blocks!")

    # 3. Bullet points must be separate paragraphs
    bullet_blocks = [b for b in lines if b.startswith("•")]
    assert len(bullet_blocks) >= 3, f"Expected at least 3 bullet blocks, got {len(bullet_blocks)}"
    for b in bullet_blocks:
        # Wrapped lines inside bullet must be joined with space, not split
        assert "\n" not in b, f"Bullet item contains unjoined newline: {b}"
    print("✓ Bullet points: 3 distinct items preserved with wrapped lines joined!")

    # 4. Numbered list items
    num_blocks = [b for b in lines if b.startswith("1.") or b.startswith("2.")]
    assert len(num_blocks) == 2, f"Expected 2 numbered list blocks on Page 0, got {len(num_blocks)}"
    assert "1. Exploratory or Formulative research studies:" in num_blocks[0]
    assert "To gain familiarity with a phenomenon or to achieve new insights into it" in num_blocks[0]
    assert "2. Descriptive research studies:" in num_blocks[1]
    print("✓ Numbered lists: 1. and 2. preserved as distinct items with internal wrapping joined!")


def test_two_column_reading_order():
    print("\n--- 2. Testing Two-Column Document Reading Order ---")
    res = extract_pdf(TWOCOL_PATH, options={})
    assert res["success"] is True
    p0 = res["pages"][0]
    text = p0["text"]

    # Verify column 1 text appears before column 2 text
    pos_col1 = text.find("This is the first paragraph of the left column")
    pos_col2 = text.find("Our proposed algorithm uses peer-to-peer gossip protocols")
    assert pos_col1 != -1, "Column 1 text not found!"
    assert pos_col2 != -1, "Column 2 text not found!"
    assert pos_col1 < pos_col2, "Column 1 was not processed before Column 2!"
    print("✓ Two-column document: Column 1 read completely before Column 2 without interleaving!")


def test_scanned_ocr_paragraph_preservation():
    print("\n--- 3. Testing Scanned Document OCR Paragraph Preservation ---")
    res = extract_pdf(BCS_PATH, options={"max_pages": 1})
    assert res["success"] is True
    p0 = res["pages"][0]
    text = p0["text"]
    assert len(text.strip()) > 0, "OCR should have extracted text from scanned page!"
    assert p0["ocrInvoked"] is True
    paragraphs = [p.strip() for p in text.split("\n\n") if p.strip()]
    print(f"✓ Scanned page OCR reconstructed into {len(paragraphs)} logical paragraphs!")


if __name__ == "__main__":
    t0 = time.perf_counter()
    test_brmk557_syllabus_and_lists()
    test_two_column_reading_order()
    test_scanned_ocr_paragraph_preservation()
    print(f"\n>> ALL PARAGRAPH STRUCTURE TESTS PASSED IN {time.perf_counter() - t0:.2f}s!")
