import fitz
import time
import os
import json
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from extractor import extract_pdf

pdf_path = 'c:/Users/Dell/Documents/BCS301-module-1-written.pdf'

def run_benchmarks():
    print("=== SmartQ Document Performance Benchmark ===")
    
    # 1. Digital pass on all 95 pages
    t0 = time.perf_counter()
    res_digital = extract_pdf(pdf_path, {'skip_ocr': True})
    t_digital = time.perf_counter() - t0
    print(f"Test 1 - Digital pass on all 95 pages: {t_digital:.2f}s ({t_digital/95*1000:.1f} ms/page) | Success: {res_digital['success']}")

    # 2. First 10 scanned pages with optimized RapidOCR
    t0 = time.perf_counter()
    res_ocr = extract_pdf(pdf_path, {'max_pages': 10, 'skip_ocr': False})
    t_ocr = time.perf_counter() - t0
    ocr_pages = [p for p in res_ocr['pages'] if p['method'] == 'rapidocr']
    total_words = sum(p['wordCount'] for p in res_ocr['pages'])
    avg_ocr_time = t_ocr / 10
    print(f"Test 2 - 10 Pages with RapidOCR: {t_ocr:.2f}s (Average {avg_ocr_time:.2f}s/page) | OCR Pages: {len(ocr_pages)} | Total Words: {total_words}")
    
    # Sample extracted text preview from page 1
    p1 = res_ocr['pages'][0]
    print(f"\nPage 1 Sample Output [Status: {p1['status']}, Method: {p1['method']}, Words: {p1['wordCount']}]:")
    print("-" * 50)
    print(p1['text'][:300] + ("..." if len(p1['text']) > 300 else ""))
    print("-" * 50)

if __name__ == '__main__':
    run_benchmarks()
