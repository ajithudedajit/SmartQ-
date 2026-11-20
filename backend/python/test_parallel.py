import time
import numpy as np
import pymupdf as fitz
from concurrent.futures import ProcessPoolExecutor
from rapidocr_onnxruntime import RapidOCR

_worker_engine = None

def init_worker():
    global _worker_engine
    _worker_engine = RapidOCR(use_angle_cls=False)

def ocr_worker(pix_bytes, w, h):
    img = np.frombuffer(pix_bytes, dtype=np.uint8).reshape(h, w, 3)
    res, el = _worker_engine(img)
    words = sum(len(x[1].split()) for x in res) if res else 0
    return len(res) if res else 0, words

def benchmark():
    doc = fitz.open('c:/Users/Dell/Documents/BCS301-module-1-written.pdf')
    pages_data = []
    # Test on 8 scanned pages
    for i in range(8):
        pix = doc[i].get_pixmap(dpi=110, colorspace='RGB')
        pages_data.append((bytes(pix.samples), pix.width, pix.height))

    for workers in [1, 2, 4]:
        t0 = time.perf_counter()
        with ProcessPoolExecutor(max_workers=workers, initializer=init_worker) as ex:
            futs = [ex.submit(ocr_worker, b, w, h) for b, w, h in pages_data]
            results = [f.result() for f in futs]
        total = time.perf_counter() - t0
        avg_per_page = total / len(pages_data)
        print(f"Workers={workers}: 8 pages processed in {total:.2f}s ({avg_per_page:.2f}s per page) | Results: {results}")

if __name__ == '__main__':
    benchmark()
