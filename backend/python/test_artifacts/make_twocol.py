import fitz
import sys

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

# Create a 2-column synthetic PDF
doc = fitz.open()
page = doc.new_page(width=600, height=800)

# Full width title
page.insert_text((50, 60), "MULTI-COLUMN RESEARCH PAPER TITLE", fontsize=16)

# Column 1
col1_text = (
    "1. Introduction\n"
    "This is the first paragraph of the left column. "
    "It describes the background of the study and explains the motivation. "
    "The research aims to evaluate distributed computing architectures.\n\n"
    "2. Related Work\n"
    "Previous approaches relied on centralized controllers. "
    "However, modern systems require decentralized protocols."
)
page.insert_textbox(fitz.Rect(50, 90, 280, 700), col1_text, fontsize=10)

# Column 2
col2_text = (
    "3. Methodology\n"
    "Our proposed algorithm uses peer-to-peer gossip protocols. "
    "Nodes exchange state vectors periodically to achieve consensus.\n\n"
    "4. Experimental Evaluation\n"
    "We simulated 1,000 nodes across heterogeneous network links. "
    "The latency remained under 50ms in 99% of trials."
)
page.insert_textbox(fitz.Rect(320, 90, 550, 700), col2_text, fontsize=10)

test_pdf = r"c:\Users\Dell\Documents\SmartQ-Mini-Project\backend\python\test_artifacts\twocol_test.pdf"
doc.save(test_pdf)
doc.close()
print("Two-column test PDF created at:", test_pdf)
