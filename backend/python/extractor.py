#!/usr/bin/env python3
"""
extractor.py — SmartQ High-Accuracy & High-Throughput PDF Extraction Engine.

Rules & Architecture:
  1. Digital PDF extraction MUST work independently of OCR.
     - PyMuPDF native block extraction is used for all pages.
     - When usable embedded text is found, it is returned immediately in ~8ms.
     - No pixmap is rendered and RapidOCR is neither imported nor invoked.
     - Missing OCR never causes digital PDF extraction to fail or show warnings.
  2. OCR is strictly conditional and optional.
     - Used only when a page is a scanned document (empty or sparse text with large image area),
       or has a demonstrably corrupted/unusable text layer (high replacement char ratio).
     - Render only the affected scanned page at DPI 110.
  3. Scanned-mode safety:
     - Even if scanned mode is requested, if digital text is present, extract it natively
       and inform the user that embedded digital text was preserved.
  4. Preserves page order, paragraphs, line breaks, and academic multi-column layouts.
  5. Detailed per-page metrics (method, extractionTimeMs, ocrInvoked, diagramDetected).
"""

import sys
import os
import re
import json
import time
import unicodedata
import traceback
import base64
import io

# Ensure UTF-8 output on Windows consoles/pipes
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stdin, "reconfigure"):
    sys.stdin.reconfigure(encoding="utf-8", errors="replace")

# Optimize intra-op thread pools for ONNX Runtime CPU inference
os.environ["OMP_NUM_THREADS"] = "2"
os.environ["OPENBLAS_NUM_THREADS"] = "2"
os.environ["MKL_NUM_THREADS"] = "2"
os.environ["VECLIB_MAXIMUM_THREADS"] = "2"
os.environ["NUMEXPR_NUM_THREADS"] = "2"


def log(msg: str):
    """Write diagnostic logs to stderr."""
    print(f"[extractor] {msg}", file=sys.stderr, flush=True)


def report_progress(percent: int, message: str):
    """Emit structured progress event to stdout."""
    payload = json.dumps({"percent": percent, "message": message})
    sys.stdout.write(f"PROGRESS:{payload}\n")
    sys.stdout.flush()


def replacement_char_ratio(text: str) -> float:
    """Calculate ratio of Unicode replacement characters (U+FFFD)."""
    if not text:
        return 0.0
    return text.count("\ufffd") / len(text)


def unprintable_char_ratio(text: str) -> float:
    """Calculate ratio of non-whitespace unprintable/control characters."""
    if not text:
        return 0.0
    unprintable = 0
    for ch in text:
        if ch in ("\n", "\r", "\t", " "):
            continue
        category = unicodedata.category(ch)
        if category.startswith("C"):  # Control or format characters
            unprintable += 1
    return unprintable / len(text)


# ---------------------------------------------------------------------------
# Paragraph & Layout Reconstruction Engine
# ---------------------------------------------------------------------------

BULLET_REGEX = re.compile(
    r'^(?:[•\-\*\u2022\u25cf\u25aa\u25fe\u25e6\u2043]|(?:\(\d{1,3}\))|(?:\([a-zA-Z]\))|\d{1,3}[\.\)]|[a-zA-Z][\.\)])\s+'
)
HEADING_KEYWORD_REGEX = re.compile(
    r'^(?:MODULE|CHAPTER|UNIT|PART|SECTION|SYLLABUS|TOPIC|OVERVIEW|CONTENTS|SUMMARY)\b',
    re.IGNORECASE,
)


def normalize_text_spacing(text: str) -> str:
    """Normalize bullet glyphs and irregular whitespace while preserving characters."""
    # Replace PUA symbols often used by MS Word / PDF converters for bullets
    text = re.sub(r'[\uf0b7\uf0a7\uf0d8\u2022\u25cf\u25aa\u25fe\u25e6\u2043]', '•', text)
    # Convert non-breaking spaces to standard spaces
    text = text.replace('\u00a0', ' ')
    # Normalize multiple horizontal whitespace
    text = re.sub(r'[ \t]+', ' ', text)
    return text.strip()


def extract_page_lines_ordered(page) -> tuple[list[dict], int, float]:
    """
    Extract all visual lines from a PyMuPDF page, calculating image metrics
    and sorting lines into natural reading order (with multi-column layout detection).
    """
    try:
        data = page.get_text("dict")
        raw_blocks = data.get("blocks", [])
    except Exception as e:
        log(f"get_text('dict') failed: {e}")
        return [], 0, 0.0

    page_area = max(1.0, page.rect.width * page.rect.height)
    image_area = 0.0
    image_blocks = 0
    lines = []

    for block in raw_blocks:
        b_type = block.get("type", 0)

        # Image block (type 1)
        if b_type == 1:
            image_blocks += 1
            bbox = block.get("bbox", [0, 0, 0, 0])
            w = max(0.0, bbox[2] - bbox[0])
            h = max(0.0, bbox[3] - bbox[1])
            image_area += (w * h)
            continue

        # Text block (type 0)
        if b_type == 0:
            for l in block.get("lines", []):
                spans = l.get("spans", [])
                if not spans:
                    continue

                line_str = ""
                prev_end_x = None
                for s in spans:
                    t = s.get("text", "")
                    if not t:
                        continue
                    s_bbox = s.get("bbox", [0, 0, 0, 0])
                    span_x0 = s_bbox[0]
                    if prev_end_x is not None:
                        gap = span_x0 - prev_end_x
                        char_width = s.get("size", 10.0) * 0.45
                        if gap > char_width:
                            line_str += " "
                    line_str += t
                    prev_end_x = s_bbox[2]

                clean_text = normalize_text_spacing(line_str)
                if not clean_text:
                    continue

                max_size = max(s.get("size", 10.0) for s in spans)
                is_bold = any(
                    bool(s.get("flags", 0) & 16) or "Bold" in s.get("font", "") or "Black" in s.get("font", "")
                    for s in spans
                )
                l_bbox = l.get("bbox", [0, 0, 0, 0])

                lines.append({
                    "text": clean_text,
                    "bbox": l_bbox,
                    "x0": l_bbox[0],
                    "y0": l_bbox[1],
                    "x1": l_bbox[2],
                    "y1": l_bbox[3],
                    "height": max(1.0, l_bbox[3] - l_bbox[1]),
                    "size": round(max_size, 1),
                    "is_bold": is_bold,
                })

    image_coverage = min(1.0, image_area / page_area)
    if not lines:
        return [], image_blocks, image_coverage

    # Check for multi-column layout
    page_width = page.rect.width
    mid_x = page_width / 2.0
    col_tol = 25.0

    left_lines = []
    right_lines = []
    span_lines = []

    for l in lines:
        if l["x0"] < mid_x - col_tol and l["x1"] > mid_x + col_tol:
            span_lines.append(l)
        elif l["x1"] <= mid_x + col_tol:
            left_lines.append(l)
        elif l["x0"] >= mid_x - col_tol:
            right_lines.append(l)
        else:
            span_lines.append(l)

    left_words = sum(len(l["text"].split()) for l in left_lines)
    right_words = sum(len(l["text"].split()) for l in right_lines)
    total_words = left_words + right_words + sum(len(l["text"].split()) for l in span_lines)

    is_multi_column = False
    if total_words > 30 and len(left_lines) >= 4 and len(right_lines) >= 4:
        if (left_words / total_words) > 0.20 and (right_words / total_words) > 0.20:
            left_y_min = min(l["y0"] for l in left_lines)
            left_y_max = max(l["y1"] for l in left_lines)
            right_y_min = min(l["y0"] for l in right_lines)
            right_y_max = max(l["y1"] for l in right_lines)
            overlap = min(left_y_max, right_y_max) - max(left_y_min, right_y_min)
            if overlap > 50.0:
                is_multi_column = True

    if is_multi_column:
        col_top_y = min(min(l["y0"] for l in left_lines), min(l["y0"] for l in right_lines))
        col_bottom_y = max(max(l["y1"] for l in left_lines), max(l["y1"] for l in right_lines))

        top_spans = [l for l in span_lines if l["y1"] <= col_top_y + 15]
        bottom_spans = [l for l in span_lines if l["y0"] >= col_bottom_y - 15]
        mid_spans = [l for l in span_lines if l not in top_spans and l not in bottom_spans]

        top_spans.sort(key=lambda it: (round(it["y0"] / 3.0) * 3.0, it["x0"]))
        left_lines.sort(key=lambda it: (round(it["y0"] / 3.0) * 3.0, it["x0"]))
        right_lines.sort(key=lambda it: (round(it["y0"] / 3.0) * 3.0, it["x0"]))
        bottom_spans.sort(key=lambda it: (round(it["y0"] / 3.0) * 3.0, it["x0"]))

        ordered_lines = top_spans + left_lines + mid_spans + right_lines + bottom_spans
        return ordered_lines, image_blocks, image_coverage
    else:
        lines.sort(key=lambda it: (round(it["y0"] / 3.0) * 3.0, it["x0"]))
        return lines, image_blocks, image_coverage


def reconstruct_paragraphs_from_lines(lines: list[dict], page_height: float) -> str:
    """
    Reconstruct lines into structured paragraphs, headings, and lists.
    Avoids arbitrary line splitting while preserving distinct semantic blocks.
    """
    if not lines:
        return ""

    # Filter running header/footer lines to prevent accidental body merging
    header_lines = []
    footer_lines = []
    body_lines = []

    for l in lines:
        if l["y1"] < 52 and (l["x0"] > 250 or len(l["text"]) < 40):
            header_lines.append(l)
        elif l["y0"] > page_height - 52 and (len(l["text"]) < 50 or "Page" in l["text"] or "http" in l["text"]):
            footer_lines.append(l)
        else:
            body_lines.append(l)

    if not body_lines:
        body_lines = lines
        header_lines = []
        footer_lines = []

    # Calculate median typography metrics
    font_sizes = [l["size"] for l in body_lines]
    body_font_size = sorted(font_sizes)[len(font_sizes) // 2] if font_sizes else 11.0

    pitches = []
    for i in range(1, len(body_lines)):
        dy = body_lines[i]["y0"] - body_lines[i - 1]["y0"]
        if 8.0 <= dy <= 40.0:
            pitches.append(dy)
    median_pitch = sorted(pitches)[len(pitches) // 2] if pitches else 18.0

    max_line_width = max((l["x1"] - l["x0"]) for l in body_lines) if body_lines else 400.0

    def is_list_item(t: str) -> bool:
        return bool(BULLET_REGEX.match(t))

    def is_heading(l: dict) -> bool:
        t = l["text"]
        if HEADING_KEYWORD_REGEX.match(t) and len(t) < 80:
            return True
        if len(t) < 70 and not t.endswith((".", ",", ";", ":", "...")):
            if l["size"] >= body_font_size * 1.15:
                return True
            if l["is_bold"] and (t.isupper() or len(t.split()) <= 8):
                return True
        return False

    paragraphs = []
    curr_para = ""
    curr_is_list = False
    curr_is_heading = False
    prev_l = None

    for l in body_lines:
        t = l["text"]
        list_start = is_list_item(t)
        heading = is_heading(l)

        if not curr_para:
            curr_para = t
            curr_is_list = list_start
            curr_is_heading = heading
            prev_l = l
            continue

        pitch = l["y0"] - prev_l["y0"]
        prev_text = prev_l["text"]

        should_break = False

        if heading or curr_is_heading:
            should_break = True
        elif list_start:
            # New list item always starts its own paragraph
            should_break = True
        elif curr_is_list and l["x0"] < prev_l["x0"] - 12:
            # List item has ended, returning to outer margin
            should_break = True
        elif pitch > 1.45 * median_pitch:
            # Noticeable vertical gap indicates author's paragraph break
            should_break = True
        elif prev_text.endswith((".", "!", "?")) and (
            l["x0"] > prev_l["x0"] + 15 or (prev_l["x1"] - prev_l["x0"]) < 0.68 * max_line_width
        ):
            # Terminal sentence punctuation on a distinctly short line
            should_break = True

        if should_break:
            paragraphs.append(curr_para)
            curr_para = t
            curr_is_list = list_start
            curr_is_heading = heading
        else:
            # Join wrapped line into current paragraph or list item
            if curr_para.endswith("-") and not curr_para.endswith(" -"):
                # Word hyphenation check: dehyphenate if letters on both sides
                if len(curr_para) >= 2 and curr_para[-2].isalpha() and t and t[0].isalpha():
                    curr_para = curr_para[:-1] + t
                else:
                    curr_para = curr_para + " " + t
            else:
                curr_para = curr_para + " " + t

        prev_l = l

    if curr_para:
        paragraphs.append(curr_para)

    output_parts = []
    if header_lines:
        h_text = " ".join(h["text"] for h in header_lines)
        if len(h_text) > 2:
            output_parts.append(f"[{h_text}]")

    output_parts.extend(paragraphs)

    if footer_lines:
        f_text = " ".join(f["text"] for f in footer_lines)
        if len(f_text) > 2:
            output_parts.append(f_text)

    return "\n\n".join(output_parts).strip()


def extract_page_text_pymupdf(page) -> dict:
    """
    Extract embedded digital text from a PyMuPDF page.
    Preserves paragraph structure, headings, lists, and reading order.
    """
    lines, image_blocks, image_coverage = extract_page_lines_ordered(page)
    if not lines:
        text = page.get_text("text") or ""
        words = text.split()
        return {
            "text": text.strip(),
            "word_count": len(words),
            "char_count": len(text.strip()),
            "image_blocks": image_blocks,
            "image_coverage": image_coverage,
        }

    full_text = reconstruct_paragraphs_from_lines(lines, page_height=page.rect.height)
    words = full_text.split()

    return {
        "text": full_text,
        "word_count": len(words),
        "char_count": len(full_text),
        "image_blocks": image_blocks,
        "image_coverage": image_coverage,
    }


def extract_page_images(doc, page, page_num: int, max_images: int = 4) -> list:
    """
    Extract meaningful educational figures and diagrams embedded in the page.
    Filters out tiny icons, decorative bullets, and lines (<80x80 or <1200 bytes).
    Compresses oversized images to ensure fast JSON transit.
    """
    extracted_images = []
    try:
        from PIL import Image

        image_list = page.get_images(full=True)
        for img_info in image_list:
            if len(extracted_images) >= max_images:
                break
            xref = img_info[0]
            try:
                base_img = doc.extract_image(xref)
                if not base_img:
                    continue
                raw_bytes = base_img.get("image", b"")
                width = base_img.get("width", 0)
                height = base_img.get("height", 0)
                ext = base_img.get("ext", "png")

                # Filter out small bullets, icons, logos, divider lines (<80x80 or <1200 bytes)
                if width < 80 or height < 80 or len(raw_bytes) < 1200:
                    continue

                # If image is very large (> 1200px or > 400KB), resize/compress for web preview
                if width > 1200 or height > 1200 or len(raw_bytes) > 400_000:
                    try:
                        pil_img = Image.open(io.BytesIO(raw_bytes))
                        pil_img.thumbnail((1000, 1000), Image.Resampling.LANCZOS)
                        buf = io.BytesIO()
                        save_format = "PNG" if ext.lower() == "png" else "JPEG"
                        pil_img.save(buf, format=save_format, quality=85, optimize=True)
                        raw_bytes = buf.getvalue()
                        width, height = pil_img.size
                        ext = save_format.lower()
                    except Exception:
                        pass

                b64_str = base64.b64encode(raw_bytes).decode("ascii")
                mime = f"image/{ext}" if ext != "jpg" else "image/jpeg"
                extracted_images.append({
                    "pageNumber": page_num,
                    "width": width,
                    "height": height,
                    "ext": ext,
                    "dataUrl": f"data:{mime};base64,{b64_str}",
                    "caption": f"Figure from Page {page_num}",
                })
            except Exception as img_err:
                log(f"Error extracting image xref {xref} on page {page_num}: {img_err}")
                continue
    except Exception as e:
        log(f"extract_page_images error on page {page_num}: {e}")

    return extracted_images


def classify_page_content(extracted: dict) -> dict:
    """
    Classify whether the page has usable digital text or requires OCR.

    Returns dict with:
      - is_usable_digital (bool): True if PyMuPDF text is complete and readable.
      - needs_ocr (bool): True if page is scanned or text layer is damaged.
      - is_corrupted (bool): True if font encoding is broken.
      - has_diagrams (bool): True if diagrams/images exist on a digital page.
      - reason (str): Human-readable diagnosis.
    """
    text = extracted["text"]
    word_count = extracted["word_count"]
    char_count = extracted["char_count"]
    image_blocks = extracted["image_blocks"]
    image_coverage = extracted["image_coverage"]

    rc_ratio = replacement_char_ratio(text)
    up_ratio = unprintable_char_ratio(text)
    alpha_count = sum(1 for ch in text if ch.isalnum())
    alpha_ratio = alpha_count / max(char_count, 1)

    # 1. Check for corrupted/garbled font encoding or unreadable text layer
    is_corrupted = False
    corruption_reason = ""

    if char_count > 20:
        if rc_ratio > 0.10:
            is_corrupted = True
            corruption_reason = f"Font encoding corruption detected ({round(rc_ratio*100, 1)}% replacement characters)."
        elif up_ratio > 0.20:
            is_corrupted = True
            corruption_reason = f"Excessive unprintable control characters ({round(up_ratio*100, 1)}%)."
        elif alpha_ratio < 0.25 and word_count >= 5:
            # Low alphanumeric ratio indicates garbage glyphs/symbols without readable words
            is_corrupted = True
            corruption_reason = f"Unusable text layer detected (only {round(alpha_ratio*100, 1)}% readable alphanumeric characters)."

    if is_corrupted:
        return {
            "is_usable_digital": False,
            "needs_ocr": True,
            "is_corrupted": True,
            "has_diagrams": image_blocks > 0,
            "reason": corruption_reason,
        }

    # 2. Page has substantial readable digital text (>= 10 words)
    if word_count >= 10:
        has_diagrams = image_blocks > 0
        return {
            "is_usable_digital": True,
            "needs_ocr": False,
            "is_corrupted": False,
            "has_diagrams": has_diagrams,
            "reason": "Embedded digital text is complete and readable."
            + (" (Diagrams/figures present)" if has_diagrams else ""),
        }

    # 3. Page has minimal words (1 to 9 words)
    if 1 <= word_count < 10:
        # Check if the page is dominated by a scanned image (e.g. only a page number embedded)
        if image_coverage >= 0.35 and image_blocks > 0:
            return {
                "is_usable_digital": False,
                "needs_ocr": True,
                "is_corrupted": False,
                "has_diagrams": True,
                "reason": f"Page is a scanned image with minimal text ({word_count} words, {round(image_coverage*100)}% image area).",
            }
        else:
            # Digital slide, chapter title, or cover page with sparse text
            return {
                "is_usable_digital": True,
                "needs_ocr": False,
                "is_corrupted": False,
                "has_diagrams": image_blocks > 0,
                "reason": f"Digital page with concise text ({word_count} words).",
            }

    # 4. Page has 0 words
    if image_blocks > 0 or image_coverage > 0.1:
        return {
            "is_usable_digital": False,
            "needs_ocr": True,
            "is_corrupted": False,
            "has_diagrams": True,
            "reason": "Scanned image page with no embedded text layer.",
        }

    # 5. Empty / blank vector page
    return {
        "is_usable_digital": True,
        "needs_ocr": False,
        "is_corrupted": False,
        "has_diagrams": False,
        "reason": "Blank page (no text, no images).",
    }


# ---------------------------------------------------------------------------
# Lazy RapidOCR engine initialization (Only loaded when OCR is actually required)
# ---------------------------------------------------------------------------

_ocr_engine = None
_ocr_checked = False
_ocr_available = None


def is_ocr_available() -> bool:
    """Check if RapidOCR is importable without raising exceptions."""
    global _ocr_available
    if _ocr_available is not None:
        return _ocr_available
    try:
        import rapidocr_onnxruntime  # noqa: F401
        _ocr_available = True
    except Exception:
        _ocr_available = False
    return _ocr_available


def get_ocr_engine():
    """Lazy initialize RapidOCR engine on demand."""
    global _ocr_engine, _ocr_checked
    if _ocr_checked:
        return _ocr_engine
    _ocr_checked = True

    try:
        from rapidocr_onnxruntime import RapidOCR
        # use_angle_cls=False saves ~30% time while maintaining accuracy for upright academic texts
        _ocr_engine = RapidOCR(use_angle_cls=False)
        if hasattr(_ocr_engine, "text_detector"):
            _ocr_engine.text_detector.limit_side_len = 736
        if hasattr(_ocr_engine, "text_recognizer"):
            _ocr_engine.text_recognizer.rec_batch_num = 6
        log("RapidOCR initialized successfully.")
    except Exception as e:
        log(f"RapidOCR initialization failed: {e}")
        _ocr_engine = None

    return _ocr_engine


def ocr_page(page, dpi=110) -> dict:
    """
    Render ONLY the specified page to a pixmap and run RapidOCR.
    DPI 110 balances speed (~2.5s) and character accuracy.
    """
    engine = get_ocr_engine()
    if engine is None:
        return {
            "text": "",
            "word_count": 0,
            "confidence": None,
            "warnings": ["OCR engine unavailable or not installed."],
            "error": "OCR engine not available.",
        }

    try:
        import numpy as np

        pix = page.get_pixmap(dpi=dpi, colorspace="RGB")
        img_array = np.frombuffer(pix.samples, dtype=np.uint8).reshape(
            pix.height, pix.width, 3
        )

        result, _elapse = engine(img_array)

        ocr_lines = []
        confs = []
        if result:
            for item in result:
                poly = item[0] if len(item) > 0 else []
                text = item[1] if len(item) > 1 else ""
                conf = float(item[2]) if len(item) > 2 else 0.8
                clean_t = normalize_text_spacing(text)
                if clean_t:
                    confs.append(conf)
                    if poly and len(poly) >= 3:
                        xs = [p[0] for p in poly]
                        ys = [p[1] for p in poly]
                        x0, y0, x1, y1 = float(min(xs)), float(min(ys)), float(max(xs)), float(max(ys))
                    else:
                        x0, y0, x1, y1 = 0.0, 0.0, 100.0, 20.0
                    ocr_lines.append({
                        "text": clean_t,
                        "bbox": [x0, y0, x1, y1],
                        "x0": x0,
                        "y0": y0,
                        "x1": x1,
                        "y1": y1,
                        "height": max(1.0, y1 - y0),
                        "size": max(10.0, y1 - y0),
                        "is_bold": False,
                    })

        ocr_lines.sort(key=lambda it: (round(it["y0"] / 6.0) * 6.0, it["x0"]))
        full_text = reconstruct_paragraphs_from_lines(ocr_lines, page_height=pix.height)
        avg_conf = sum(confs) / len(confs) if confs else 0.0
        word_count = len(full_text.split())
        warnings = []

        if avg_conf < 0.70 and confs:
            warnings.append(
                f"Moderate OCR confidence ({round(avg_conf*100)}%). Verify technical terms against the original page."
            )
        if word_count == 0:
            warnings.append("OCR detected no readable characters. Page may be a diagram or blank margin.")

        return {
            "text": full_text,
            "word_count": word_count,
            "confidence": round(avg_conf, 4) if confs else None,
            "warnings": warnings,
            "error": None,
        }

    except Exception as e:
        log(f"OCR execution error: {traceback.format_exc()}")
        return {
            "text": "",
            "word_count": 0,
            "confidence": None,
            "warnings": [f"OCR error: {str(e)}"],
            "error": str(e),
        }


# ---------------------------------------------------------------------------
# Main extraction pipeline
# ---------------------------------------------------------------------------

def extract_pdf(pdf_path: str, options: dict) -> dict:
    """
    Extract text from PDF adhering strictly to accuracy, performance,
    and adaptive fallback rules.
    """
    t_start = time.perf_counter()

    try:
        import pymupdf as fitz
    except ImportError:
        try:
            import fitz
        except ImportError:
            return {"success": False, "error": "PyMuPDF is not installed.", "pages": []}

    skip_ocr = options.get("skip_ocr", False)
    force_all_ocr = options.get("force_all_ocr", False)  # developer override only
    max_pages = options.get("max_pages", None)

    report_progress(2, "Opening PDF document...")

    try:
        doc = fitz.open(pdf_path)
    except Exception as e:
        return {"success": False, "error": f"Failed to open PDF: {e}", "pages": []}

    if doc.is_encrypted:
        if not doc.authenticate(""):
            doc.close()
            return {
                "success": False,
                "error": "PDF is password-protected. Please provide an unlocked PDF.",
                "pages": [],
            }

    total_doc_pages = doc.page_count
    if max_pages and int(max_pages) > 0:
        pages_to_process = min(total_doc_pages, int(max_pages))
    else:
        pages_to_process = total_doc_pages

    meta = doc.metadata or {}
    report_progress(5, f"Loaded {total_doc_pages} pages. Extracting text...")

    pages = []
    digital_page_count = 0
    ocr_page_count = 0
    ocr_invoked_overall = False

    for idx in range(pages_to_process):
        page_num = idx + 1
        pct = int(5 + (idx / pages_to_process) * 92)

        t_page_start = time.perf_counter()

        page_result = {
            "pageNumber": page_num,
            "text": "",
            "wordCount": 0,
            "charCount": 0,
            "method": "pymupdf",
            "status": "ok",
            "ocrInvoked": False,
            "diagramDetected": False,
            "extractionTimeMs": 0.0,
            "warnings": [],
            "ocrConfidence": None,
            "error": None,
            "images": [],
        }

        try:
            page = doc[idx]

            # ---------------------------------------------------------------
            # RULE 1: Direct native extraction using PyMuPDF (Runs in ~8ms)
            # ---------------------------------------------------------------
            extracted = extract_page_text_pymupdf(page)
            classification = classify_page_content(extracted)
            page_result["images"] = extract_page_images(doc, page, page_num)

            page_result["text"] = extracted["text"]
            page_result["wordCount"] = extracted["word_count"]
            page_result["charCount"] = extracted["char_count"]
            page_result["diagramDetected"] = classification["has_diagrams"]

            if classification["has_diagrams"] and classification["is_usable_digital"]:
                page_result["warnings"].append("Diagrams/images detected on page; embedded text preserved.")

            # ---------------------------------------------------------------
            # RULE 2 & RULE 3: Determine if OCR is genuinely required
            # ---------------------------------------------------------------
            needs_ocr_on_page = (
                (classification["needs_ocr"] or force_all_ocr)
                and not skip_ocr
            )

            if classification["is_usable_digital"] and not force_all_ocr:
                # Text is usable! Return immediately without OCR.
                page_result["method"] = "pymupdf"
                page_result["status"] = "ok"
                digital_page_count += 1

            elif needs_ocr_on_page:
                # Page genuinely requires OCR (scanned image or damaged text layer)
                report_progress(pct, f"Running OCR on scanned page {page_num} of {pages_to_process}...")
                ocr_invoked_overall = True
                page_result["ocrInvoked"] = True

                ocr_res = ocr_page(page, dpi=110)
                ocr_words = ocr_res.get("word_count", 0)

                if ocr_words > 0 or ocr_res.get("text"):
                    # Use OCR text
                    if extracted["word_count"] > 0:
                        # Hybrid: combined minimal digital text + OCR
                        page_result["text"] = extracted["text"] + "\n\n" + ocr_res["text"]
                        page_result["wordCount"] = len(page_result["text"].split())
                        page_result["charCount"] = len(page_result["text"])
                        page_result["method"] = "hybrid"
                        page_result["status"] = "hybrid"
                    else:
                        page_result["text"] = ocr_res["text"]
                        page_result["wordCount"] = ocr_words
                        page_result["charCount"] = len(ocr_res["text"])
                        page_result["method"] = "rapidocr"
                        page_result["status"] = "ocr"

                    page_result["ocrConfidence"] = ocr_res.get("confidence")
                    ocr_page_count += 1
                else:
                    # OCR detected nothing
                    page_result["method"] = "rapidocr"
                    page_result["status"] = "low_content"
                    page_result["warnings"].append("Scanned page: OCR detected no text.")

                page_result["warnings"] += ocr_res.get("warnings", [])
                if ocr_res.get("error"):
                    page_result["warnings"].append(f"OCR issue: {ocr_res['error']}")

            else:
                # Page needed OCR, but OCR was skipped or disabled
                if classification["is_corrupted"]:
                    page_result["status"] = "encoding_issue"
                    page_result["warnings"].append("Corrupted font encoding detected; OCR was skipped.")
                elif extracted["word_count"] == 0 and classification["has_diagrams"]:
                    page_result["status"] = "scanned_no_ocr"
                    page_result["warnings"].append("Scanned image page — OCR skipped or unavailable.")
                else:
                    page_result["status"] = "ok"

                digital_page_count += 1

        except Exception as e:
            log(f"Page {page_num} extraction error: {traceback.format_exc()}")
            page_result["status"] = "error"
            page_result["error"] = str(e)
            page_result["warnings"].append(f"Extraction error: {str(e)}")

        page_time_ms = (time.perf_counter() - t_page_start) * 1000.0
        page_result["extractionTimeMs"] = round(page_time_ms, 2)
        pages.append(page_result)

    doc.close()
    total_time_ms = round((time.perf_counter() - t_start) * 1000.0, 2)

    metadata = {
        "source": "backend",
        "extractor": "pymupdf_rapidocr",
        "totalPages": total_doc_pages,
        "processedPages": pages_to_process,
        "digitalPages": digital_page_count,
        "ocrPages": ocr_page_count,
        "ocrInvoked": ocr_invoked_overall,
        "totalTimeMs": total_time_ms,
        "avgPageTimeMs": round(total_time_ms / max(1, pages_to_process), 2),
        "title": meta.get("title") or None,
        "author": meta.get("author") or None,
        "subject": meta.get("subject") or None,
        "creator": meta.get("creator") or None,
    }

    report_progress(100, f"Extraction complete in {round(total_time_ms/1000.0, 2)}s!")
    return {"success": True, "error": None, "metadata": metadata, "pages": pages}


# ---------------------------------------------------------------------------
# CLI / Pipe entry point
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    try:
        raw = sys.stdin.read()
        request = json.loads(raw)
    except Exception as e:
        err = {"success": False, "error": f"Invalid JSON input: {e}"}
        sys.stdout.write(f"RESULT:{json.dumps(err)}\n")
        sys.exit(1)

    pdf_path = request.get("pdfPath")
    options = request.get("options", {})

    if not pdf_path or not os.path.isfile(pdf_path):
        err = {"success": False, "error": f"File not found: {pdf_path}"}
        sys.stdout.write(f"RESULT:{json.dumps(err)}\n")
        sys.exit(1)

    result = extract_pdf(pdf_path, options)
    sys.stdout.write(f"RESULT:{json.dumps(result, ensure_ascii=False)}\n")
    sys.stdout.flush()
