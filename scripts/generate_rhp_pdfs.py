"""Pure-Python PDF 1.4 generator creating authentic-style multi-page
Illustrative Sample Red Herring Prospectus (RHP) PDFs for ArthaLens.
Zero external dependencies required.
"""
import os


def pdf_escape(text: str) -> str:
    return (
        text.replace("\\", "\\\\")
        .replace("(", "\\(")
        .replace(")", "\\)")
        .encode("latin-1", "replace")
        .decode("latin-1")
    )


class SimplePDF:
    def __init__(self, width=595, height=842):
        self.w = width
        self.h = height
        self.pages = []  # list of list of PDF commands

    def new_page(self):
        cmds = []
        self.pages.append(cmds)
        return cmds

    def rect(self, cmds, x, y, w, h, fill=None, stroke=None, lw=0.6):
        cmds.append(f"{lw:.2f} w")
        if fill:
            r, g, b = fill
            cmds.append(f"{r:.3f} {g:.3f} {b:.3f} rg")
        if stroke:
            r, g, b = stroke
            cmds.append(f"{r:.3f} {g:.3f} {b:.3f} RG")
        op = "B" if (fill and stroke) else ("f" if fill else "S")
        cmds.append(f"{x:.1f} {y:.1f} {w:.1f} {h:.1f} re {op}")

    def line(self, cmds, x1, y1, x2, y2, color=(0.8, 0.84, 0.9), lw=0.6):
        r, g, b = color
        cmds.append(f"{lw:.2f} w {r:.3f} {g:.3f} {b:.3f} RG")
        cmds.append(f"{x1:.1f} {y1:.1f} m {x2:.1f} {y2:.1f} l S")

    def text(self, cmds, x, y, s, size=10, font="F1", color=(0.08, 0.11, 0.18)):
        r, g, b = color
        cmds.append(f"BT /{font} {size} Tf {r:.3f} {g:.3f} {b:.3f} rg 1 0 0 1 {x:.1f} {y:.1f} Tm ({pdf_escape(s)}) Tj ET")

    def wrapped_text(self, cmds, x, y, s, max_chars=84, size=9.5, leading=13.5, font="F1", color=(0.18, 0.22, 0.30)):
        words = s.split()
        lines = []
        cur = ""
        for w in words:
            if len(cur) + len(w) + (1 if cur else 0) <= max_chars:
                cur = (cur + " " + w).strip()
            else:
                if cur:
                    lines.append(cur)
                cur = w
        if cur:
            lines.append(cur)
        cy = y
        for ln in lines:
            self.text(cmds, x, cy, ln, size=size, font=font, color=color)
            cy -= leading
        return cy

    def draw_header_footer(self, cmds, company, page_num, total_pages, section_name):
        # Top header bar
        self.rect(cmds, 0, self.h - 46, self.w, 46, fill=(0.05, 0.08, 0.16))
        self.rect(cmds, 0, self.h - 49, self.w, 3, fill=(0.39, 0.40, 0.95))
        self.text(cmds, 40, self.h - 29, f"{company.upper()}  |  RED HERRING PROSPECTUS (SAMPLE)", size=8.5, font="F2", color=(0.94, 0.96, 1.0))
        self.text(cmds, 445, self.h - 29, section_name, size=8, font="F1", color=(0.72, 0.78, 0.95))
        # Watermark notice strip
        self.rect(cmds, 40, self.h - 70, self.w - 80, 15, fill=(0.98, 0.94, 0.85), stroke=(0.92, 0.78, 0.45), lw=0.5)
        self.text(cmds, 48, self.h - 65.5, "ILLUSTRATIVE SAMPLE FILING FOR ARTHALENS SPATIAL UI DEMO  -  NOT AN OFFICIAL SEBI OFFER DOCUMENT  -  NO INVESTMENT ADVICE", size=6.3, font="F2", color=(0.55, 0.34, 0.04))
        # Footer
        self.line(cmds, 40, 42, self.w - 40, 42, color=(0.82, 0.85, 0.92), lw=0.6)
        self.text(cmds, 40, 27, "ArthaLens Demo Library  |  Factual RHP Summary Showcase (Zero GMP / Zero Price Targets)", size=7.2, font="F1", color=(0.42, 0.47, 0.56))
        self.text(cmds, self.w - 92, 27, f"Page {page_num} of {total_pages}", size=7.5, font="F2", color=(0.24, 0.28, 0.38))

    def save(self, out_path: str):
        os.makedirs(os.path.dirname(out_path), exist_ok=True)
        objs = []

        def add_obj(body: bytes) -> int:
            objs.append(body)
            return len(objs)

        f1_id = add_obj(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>")
        f2_id = add_obj(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>")
        f3_id = add_obj(b"<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>")

        page_ids = []
        pages_id = add_obj(b"")  # placeholder

        for cmds in self.pages:
            stream = ("\n".join(cmds)).encode("latin-1", "replace")
            content_id = add_obj(f"<< /Length {len(stream)} >>\nstream\n".encode("ascii") + stream + b"\nendstream")
            p_obj = (
                f"<< /Type /Page /Parent {pages_id} 0 R "
                f"/MediaBox [0 0 {self.w} {self.h}] "
                f"/Resources << /Font << /F1 {f1_id} 0 R /F2 {f2_id} 0 R /F3 {f3_id} 0 R >> >> "
                f"/Contents {content_id} 0 R >>"
            ).encode("ascii")
            page_ids.append(add_obj(p_obj))

        kids_str = " ".join(f"{pid} 0 R" for pid in page_ids)
        objs[pages_id - 1] = f"<< /Type /Pages /Kids [ {kids_str} ] /Count {len(page_ids)} >>".encode("ascii")
        catalog_id = add_obj(f"<< /Type /Catalog /Pages {pages_id} 0 R >>".encode("ascii"))

        out = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
        offsets = [0]
        for i, body in enumerate(objs, start=1):
            offsets.append(len(out))
            out.extend(f"{i} 0 obj\n".encode("ascii"))
            out.extend(body)
            out.extend(b"\nendobj\n")
        xref_pos = len(out)
        out.extend(f"xref\n0 {len(objs) + 1}\n".encode("ascii"))
        out.extend(b"0000000000 65535 f \n")
        for off in offsets[1:]:
            out.extend(f"{off:010d} 00000 n \n".encode("ascii"))
        out.extend(
            f"trailer\n<< /Size {len(objs) + 1} /Root {catalog_id} 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii")
        )
        with open(out_path, "wb") as f:
            f.write(out)


def draw_table(pdf, cmds, x, y, col_widths, headers, rows, row_h=20, font_size=8.2):
    total_w = sum(col_widths)
    # Header row
    pdf.rect(cmds, x, y - row_h, total_w, row_h, fill=(0.12, 0.16, 0.28))
    cx = x
    for w, h_txt in zip(col_widths, headers):
        pdf.text(cmds, cx + 6, y - row_h + 6.5, h_txt, size=font_size, font="F2", color=(0.95, 0.97, 1.0))
        cx += w
    cy = y - row_h
    for idx, row in enumerate(rows):
        bg = (0.96, 0.97, 0.995) if idx % 2 == 0 else (1.0, 1.0, 1.0)
        pdf.rect(cmds, x, cy - row_h, total_w, row_h, fill=bg, stroke=(0.86, 0.89, 0.94), lw=0.4)
        cx = x
        for c_idx, (w, val) in enumerate(zip(col_widths, row)):
            fnt = "F2" if c_idx == 0 else "F1"
            pdf.text(cmds, cx + 6, cy - row_h + 6.5, str(val), size=font_size, font=fnt, color=(0.14, 0.18, 0.27))
            cx += w
        cy -= row_h
    return cy


def build_rhp_pdf(data: dict, out_path: str):
    pdf = SimplePDF()
    total = 6
    name = data["name"]

    # PAGE 1: COVER PAGE
    p = pdf.new_page()
    pdf.rect(p, 0, 0, pdf.w, pdf.h, fill=(0.04, 0.06, 0.13))
    pdf.rect(p, 0, pdf.h - 14, pdf.w, 14, fill=(0.39, 0.40, 0.95))
    pdf.rect(p, 40, pdf.h - 110, 210, 24, fill=(0.11, 0.16, 0.32), stroke=(0.39, 0.40, 0.95), lw=0.8)
    pdf.text(p, 52, pdf.h - 102, "RED HERRING PROSPECTUS  |  SAMPLE", size=8, font="F2", color=(0.76, 0.80, 1.0))

    pdf.text(p, 40, pdf.h - 170, name.upper(), size=23, font="F2", color=(0.98, 0.99, 1.0))
    pdf.text(p, 40, pdf.h - 196, f"{data['category']} Public Issue  |  {data['sector']}", size=11.5, font="F1", color=(0.66, 0.74, 0.92))
    pdf.text(p, 40, pdf.h - 216, f"CIN: {data['cin']}  |  Incorporated: {data['incorporated']}", size=9, font="F3", color=(0.55, 0.63, 0.80))

    pdf.line(p, 40, pdf.h - 242, pdf.w - 40, pdf.h - 242, color=(0.24, 0.29, 0.46), lw=1.0)

    # Snapshot card on cover
    pdf.rect(p, 40, pdf.h - 425, pdf.w - 80, 155, fill=(0.09, 0.13, 0.24), stroke=(0.25, 0.31, 0.52), lw=0.8)
    pdf.text(p, 58, pdf.h - 294, "OFFER SNAPSHOT (AS DISCLOSED IN SAMPLE FILING)", size=9, font="F2", color=(0.52, 0.83, 0.78))
    cover_items = [
        ("Issue Size", data["issue_size"]),
        ("Fresh Issue", data["fresh_issue"]),
        ("Offer for Sale (OFS)", data["ofs"]),
        ("Price Band", data["price_band"]),
        ("Lot Size", data["lot_size"]),
        ("Listing Exchanges", data["exchanges"]),
        ("Registrar", data["registrar"]),
        ("Lead Manager(s)", data["lead_manager"]),
    ]
    left_y = pdf.h - 322
    right_y = pdf.h - 322
    for idx, (k, v) in enumerate(cover_items):
        if idx < 4:
            pdf.text(p, 58, left_y, f"{k}:", size=8.5, font="F2", color=(0.65, 0.72, 0.88))
            pdf.text(p, 165, left_y, v, size=8.8, font="F1", color=(0.95, 0.97, 1.0))
            left_y -= 22
        else:
            pdf.text(p, 305, right_y, f"{k}:", size=8.5, font="F2", color=(0.65, 0.72, 0.88))
            pdf.text(p, 408, right_y, v, size=8.8, font="F1", color=(0.95, 0.97, 1.0))
            right_y -= 22

    # Amber disclaimer box on cover
    pdf.rect(p, 40, 118, pdf.w - 80, 108, fill=(0.17, 0.12, 0.05), stroke=(0.88, 0.62, 0.20), lw=0.8)
    pdf.text(p, 56, 206, "IMPORTANT DEMONSTRATION & REGULATORY NOTICE", size=8.8, font="F2", color=(0.99, 0.80, 0.42))
    pdf.wrapped_text(
        p, 56, 186,
        "This PDF is a synthetic, illustrative Red Herring Prospectus generated solely to demonstrate how ArthaLens extracts structured facts, tables, and page-cited summaries from public filings. It is NOT an official offer document filed with SEBI, NSE, or BSE, contains NO Grey Market Premium (GMP), NO expected listing gains, and NO Apply/Avoid recommendation.",
        max_chars=82, size=8.4, leading=13, color=(0.96, 0.89, 0.74)
    )

    pdf.text(p, 40, 72, "Bidding Window: " + data["dates"], size=9.5, font="F2", color=(0.82, 0.86, 0.96))
    pdf.text(p, 40, 52, "Face Value: Rs. " + str(data["face_value"]) + " per Equity Share  |  ArthaLens Spatial IPO Research Demo", size=8.2, font="F1", color=(0.56, 0.63, 0.78))
    pdf.text(p, pdf.w - 92, 52, f"Page 1 of {total}", size=8, font="F2", color=(0.75, 0.80, 0.95))

    # PAGE 2: TABLE OF CONTENTS & ISSUE STRUCTURE
    p = pdf.new_page()
    pdf.draw_header_footer(p, name, 2, total, "Section I: Summary & Issue")
    y = pdf.h - 102
    pdf.text(p, 40, y, "TABLE OF CONTENTS", size=12, font="F2", color=(0.08, 0.12, 0.24))
    y -= 10
    toc_rows = [
        ("Cover Page & Offer Snapshot", "1"),
        ("Section I: Table of Contents & Issue Allocation", "2"),
        ("Section II: Disclosed Risk Factors", "3"),
        ("Section III: Objects of the Issue & Our Business", "4"),
        ("Section IV: Restated Financial Information (3 Years)", "5"),
        ("Section V: Strengths, Peers & Key Disclaimers", "6"),
    ]
    y = draw_table(pdf, p, 40, y - 4, [430, 85], ["Prospectus Section", "Page"], toc_rows, row_h=22, font_size=8.6)

    y -= 28
    pdf.text(p, 40, y, "1.1 ISSUE STRUCTURE & CATEGORY RESERVATION", size=11, font="F2", color=(0.08, 0.12, 0.24))
    y = draw_table(pdf, p, 40, y - 10, [195, 110, 210], ["Investor Category", "Max / Min Quota", "Allotment / Eligibility Rule"], data["reservation_rows"], row_h=22, font_size=8.2)

    y -= 28
    pdf.text(p, 40, y, "1.2 TENTATIVE OFFER TIMELINE", size=11, font="F2", color=(0.08, 0.12, 0.24))
    y = draw_table(pdf, p, 40, y - 10, [265, 250], ["Milestone", "Indicative Date"], data["timeline_rows"], row_h=22, font_size=8.4)

    y -= 24
    pdf.rect(p, 40, y - 62, pdf.w - 80, 58, fill=(0.93, 0.96, 1.0), stroke=(0.39, 0.40, 0.95), lw=0.6)
    pdf.text(p, 54, y - 22, "PROMOTER HOLDING & CAPITAL STRUCTURE NOTE", size=8.6, font="F2", color=(0.24, 0.26, 0.72))
    pdf.wrapped_text(p, 54, y - 38, data["promoter_note"], max_chars=88, size=8.4, leading=12.5, color=(0.18, 0.22, 0.34))

    # PAGE 3: RISK FACTORS
    p = pdf.new_page()
    pdf.draw_header_footer(p, name, 3, total, "Section II: Risk Factors")
    y = pdf.h - 102
    pdf.text(p, 40, y, "SECTION II: DISCLOSED RISK FACTORS", size=12, font="F2", color=(0.68, 0.12, 0.24))
    pdf.text(p, 40, y - 16, "Material risks disclosed for investor awareness prior to participating in the issue.", size=8.8, font="F1", color=(0.36, 0.40, 0.50))
    y -= 36
    for idx, rf in enumerate(data["risks"], start=1):
        pdf.rect(p, 40, y - 74, pdf.w - 80, 68, fill=(1.0, 0.96, 0.97), stroke=(0.95, 0.68, 0.74), lw=0.6)
        pdf.text(p, 54, y - 22, f"Risk {idx}: {rf['title']}", size=9.2, font="F2", color=(0.62, 0.10, 0.22))
        pdf.wrapped_text(p, 54, y - 39, rf["detail"], max_chars=88, size=8.4, leading=12.2, color=(0.24, 0.18, 0.22))
        y -= 86

    pdf.text(p, 40, y - 10, "CONTINGENT LIABILITIES & PENDING LITIGATION SUMMARY", size=10.2, font="F2", color=(0.08, 0.12, 0.24))
    draw_table(pdf, p, 40, y - 20, [265, 110, 140], ["Proceedings Category", "Cases", "Disclosed Exposure"], data["litigation_rows"], row_h=21, font_size=8.2)

    # PAGE 4: OBJECTS OF ISSUE & BUSINESS / CLIENTS
    p = pdf.new_page()
    pdf.draw_header_footer(p, name, 4, total, "Section III: Business & Objects")
    y = pdf.h - 102
    pdf.text(p, 40, y, "SECTION III: OBJECTS OF THE ISSUE", size=12, font="F2", color=(0.08, 0.12, 0.24))
    y = draw_table(pdf, p, 40, y - 12, [275, 120, 120], ["Proposed Deployment of Fresh Proceeds", "Amount (Rs. Cr)", "% of Fresh Issue"], data["objects_rows"], row_h=22, font_size=8.4)

    y -= 28
    pdf.text(p, 40, y, "3.2 OUR BUSINESS OVERVIEW", size=11, font="F2", color=(0.08, 0.12, 0.24))
    y = pdf.wrapped_text(p, 40, y - 18, data["business_desc"], max_chars=94, size=8.9, leading=13.5, color=(0.18, 0.22, 0.30))

    y -= 18
    pdf.text(p, 40, y, "3.3 KEY CLIENTS & CUSTOMER CONCENTRATION", size=11, font="F2", color=(0.08, 0.12, 0.24))
    y = draw_table(pdf, p, 40, y - 10, [245, 130, 140], ["Metric / Concentration Tier", "FY26 Share (%)", "Filing Reference"], data["client_rows"], row_h=22, font_size=8.3)

    y -= 20
    pdf.text(p, 40, y, "Named Enterprise / Institutional Customers (Illustrative):", size=9, font="F2", color=(0.18, 0.22, 0.32))
    pdf.wrapped_text(p, 40, y - 16, ", ".join(data["clients"]), max_chars=92, size=8.7, leading=13, color=(0.24, 0.30, 0.42))

    y -= 48
    pdf.text(p, 40, y, "3.4 REVENUE MIX BY SEGMENT", size=11, font="F2", color=(0.08, 0.12, 0.24))
    draw_table(pdf, p, 40, y - 10, [295, 110, 110], ["Operating Segment", "FY26 Revenue Share", "FY25 Revenue Share"], data["segment_rows"], row_h=21, font_size=8.3)

    # PAGE 5: FINANCIALS
    p = pdf.new_page()
    pdf.draw_header_footer(p, name, 5, total, "Section IV: Financials")
    y = pdf.h - 102
    pdf.text(p, 40, y, "SECTION IV: RESTATED FINANCIAL INFORMATION", size=12, font="F2", color=(0.08, 0.12, 0.24))
    pdf.text(p, 40, y - 15, "All monetary amounts in Rs. Crores unless explicitly noted otherwise.", size=8.6, font="F1", color=(0.40, 0.44, 0.54))
    y = draw_table(pdf, p, 40, y - 28, [235, 93, 93, 94], ["Financial Metric (Rs. Cr)", "FY24", "FY25", "FY26"], data["financial_rows"], row_h=23, font_size=8.5)

    y -= 30
    pdf.text(p, 40, y, "4.2 KEY PERFORMANCE INDICATORS (KPIs)", size=11, font="F2", color=(0.08, 0.12, 0.24))
    y = draw_table(pdf, p, 40, y - 10, [235, 93, 93, 94], ["Key Ratio / KPI", "FY24", "FY25", "FY26"], data["kpi_rows"], row_h=22, font_size=8.4)

    y -= 30
    pdf.rect(p, 40, y - 62, pdf.w - 80, 56, fill=(0.94, 0.99, 0.97), stroke=(0.06, 0.72, 0.51), lw=0.6)
    pdf.text(p, 54, y - 22, "UNIT VERIFICATION NOTE (ARTHALENS DATA QUALITY CHECK)", size=8.4, font="F2", color=(0.04, 0.45, 0.32))
    pdf.wrapped_text(p, 54, y - 38, "Automated parsers frequently confuse Rs. Lakhs, Rs. Millions, and Rs. Crores in Indian filings. In this sample prospectus, restated tables are uniformly standardized to Rs. Crores (1 Crore = 100 Lakhs = 10 Millions).", max_chars=88, size=8.2, leading=12.2, color=(0.12, 0.28, 0.22))

    # PAGE 6: STRENGTHS, PEERS & DISCLAIMERS
    p = pdf.new_page()
    pdf.draw_header_footer(p, name, 6, total, "Section V: Strengths & Peers")
    y = pdf.h - 102
    pdf.text(p, 40, y, "5.1 DISCLOSED COMPETITIVE STRENGTHS", size=11.5, font="F2", color=(0.04, 0.45, 0.32))
    y -= 18
    for idx, st in enumerate(data["strengths"], start=1):
        pdf.text(p, 46, y, f"{idx}. {st['title']}", size=8.9, font="F2", color=(0.08, 0.14, 0.24))
        y = pdf.wrapped_text(p, 58, y - 13, st["detail"], max_chars=88, size=8.3, leading=12, color=(0.24, 0.28, 0.36))
        y -= 10

    y -= 12
    pdf.text(p, 40, y, "5.2 LISTED PEER COMPARISON (FACTUAL FILING RATIOS)", size=11, font="F2", color=(0.08, 0.12, 0.24))
    y = draw_table(pdf, p, 40, y - 10, [195, 76, 76, 84, 84], ["Company Name", "P/E (x)", "P/B (x)", "RoNW (%)", "FY26 Rev (Cr)"], data["peer_rows"], row_h=22, font_size=8.1)

    y -= 30
    pdf.rect(p, 40, y - 92, pdf.w - 80, 88, fill=(0.95, 0.96, 0.99), stroke=(0.68, 0.72, 0.85), lw=0.7)
    pdf.text(p, 54, y - 20, "5.3 STATUTORY-STYLE EDUCATIONAL DISCLAIMER", size=8.8, font="F2", color=(0.14, 0.18, 0.30))
    pdf.wrapped_text(
        p, 54, y - 37,
        "Investments in securities market are subject to market risks. Read all the related documents carefully before investing. This document is strictly an illustrative, fictional sample created for the ArthaLens Spatial UI demo. Neither this sample PDF nor ArthaLens provides SEBI-registered investment advice, Research Analyst recommendations, Grey Market Premium (GMP) quotes, or predicted listing prices.",
        max_chars=88, size=8.1, leading=12.4, color=(0.28, 0.32, 0.42)
    )

    pdf.save(out_path)


SAMPLES = [
    {
        "filename": "nova-agridata-rhp.pdf",
        "name": "Nova AgriData Systems Limited",
        "category": "Mainboard",
        "sector": "Agri-Tech & Precision Supply Chain",
        "cin": "U72900KA2017PLC104821",
        "incorporated": "2017 (9 Years)",
        "issue_size": "Rs. 640.00 Cr",
        "fresh_issue": "Rs. 480.00 Cr (75%)",
        "ofs": "Rs. 160.00 Cr (25%)",
        "price_band": "Rs. 312 - Rs. 328 / share",
        "lot_size": "45 Equity Shares",
        "exchanges": "NSE & BSE",
        "registrar": "MUFG Intime (Sample)",
        "lead_manager": "Axis Capital / ICICI Sec (Demo)",
        "dates": "29 Dec 2026 - 31 Dec 2026",
        "face_value": 10,
        "reservation_rows": [
            ["QIB (Institutional)", "Not more than 50%", "Proportionate basis; Anchor up to 60% of QIB"],
            ["NII (Non-Institutional)", "Not less than 15%", "1/3rd Rs.2-10L; 2/3rd above Rs.10L"],
            ["Retail Individual (RII)", "Not less than 35%", "Max bid Rs. 2,00,000; Lottery if oversubscribed"],
            ["Employee Reservation", "Up to Rs. 8 Cr", "Eligible permanent employees"],
        ],
        "timeline_rows": [
            ["Offer Opens", "December 29, 2026"],
            ["Offer Closes", "December 31, 2026"],
            ["Basis of Allotment", "January 1, 2027"],
            ["Initiation of Refunds / Demat Credit", "January 4, 2027"],
            ["Tentative Listing Date", "January 5, 2027"],
        ],
        "promoter_note": "Pre-issue promoter shareholding stands at 68.4% and moves to approximately 51.2% post-issue (assuming full subscription at upper price band). Fresh equity proceeds are allocated toward IoT sensor expansion, working capital, and debt reduction.",
        "risks": [
            {"title": "Customer Concentration in Top 10 Accounts", "detail": "Our top 10 enterprise agri-processing clients contributed 54.6% of total operating revenue in FY26. Loss or downsizing of any single contract could materially impact cash flows."},
            {"title": "Monsoon & Agricultural Seasonality", "detail": "Revenue visibility depends partly on kharif and rabi crop cycles across Maharashtra, Karnataka, and Madhya Pradesh. Delayed monsoons may defer SaaS renewals and hardware rollouts."},
            {"title": "Working Capital Intensity & Trade Receivables", "detail": "Receivable days stood at 86 days in FY26 (compared to 74 days in FY25), largely linked to institutional FPOs and state-backed warehouse networks."},
            {"title": "Technology & Data Privacy Compliance", "detail": "Platform operations depend on uninterrupted satellite imagery feeds and cloud uptime. Any regulatory shift in geospatial or farm-data handling could raise operating costs."},
        ],
        "litigation_rows": [
            ["Tax Proceedings (Indirect / Direct)", "3", "Rs. 4.82 Cr"],
            ["Civil / Commercial Notices", "2", "Rs. 1.65 Cr"],
            ["Criminal Proceedings (Company)", "0", "Rs. 0.00 Cr"],
        ],
        "objects_rows": [
            ["Expansion of IoT Soil & Weather Nodes", "195.00", "40.6%"],
            ["Cold-Chain Analytics Data Centers", "110.00", "22.9%"],
            ["Repayment / Prepayment of Borrowings", "75.00", "15.6%"],
            ["Working Capital & General Corporate", "100.00", "20.9%"],
        ],
        "business_desc": "Incorporated in 2017, Nova AgriData Systems builds satellite-guided crop intelligence software, IoT soil telemetry kits, and procurement ERP platforms for food processors, cold-chain operators, and institutional agri-buyers across 14 Indian states. As of September 2026, the company managed 4.2 million mapped farm acres and employed 684 full-time staff including 192 engineers and agronomists.",
        "client_rows": [
            ["Top 1 Customer Share", "11.2%", "Section III, p. 4"],
            ["Top 5 Customers Share", "37.8%", "Section III, p. 4"],
            ["Top 10 Customers Share", "54.6%", "Section III, p. 4"],
            ["Annual Net Revenue Retention", "116.0%", "Section III, p. 4"],
        ],
        "clients": ["Sahyadri Fresh Logistics", "Deccan Grain Mills", "Kaveri Dairy Co-op", "Vindhya Cold Storage", "Narmada Foods Pvt Ltd", "Western Agro Exports"],
        "segment_rows": [
            ["SaaS & Satellite Telemetry Subscriptions", "48.4%", "44.1%"],
            ["IoT Field Sensor Hardware & Maintenance", "31.2%", "34.8%"],
            ["Procurement ERP & Traceability Projects", "20.4%", "21.1%"],
        ],
        "financial_rows": [
            ["Revenue from Operations", "248.4", "342.8", "461.2"],
            ["EBITDA", "49.6", "74.9", "109.8"],
            ["Profit After Tax (PAT)", "27.8", "46.2", "71.4"],
            ["Total Borrowings", "98.2", "84.5", "69.0"],
            ["Net Worth", "142.0", "191.5", "274.8"],
        ],
        "kpi_rows": [
            ["EBITDA Margin (%)", "20.0%", "21.9%", "23.8%"],
            ["PAT Margin (%)", "11.2%", "13.5%", "15.5%"],
            ["Return on Equity (ROE)", "19.6%", "24.1%", "26.0%"],
            ["Debt / Equity (x)", "0.69x", "0.44x", "0.25x"],
        ],
        "strengths": [
            {"title": "Sticky Multi-Year Enterprise Contracts", "detail": "Over 64% of FY26 SaaS revenue came from recurring 3-year contracts with institutional food processors."},
            {"title": "Proprietary Regional Agronomic Dataset", "detail": "Seven seasons of localized soil, pest, and yield imagery across 4.2M acres improves predictive accuracy for enterprise buyers."},
            {"title": "Strong Fresh Issue Mix (75% Primary)", "detail": "Rs. 480 Cr of the Rs. 640 Cr issue enters the company balance sheet for expansion and debt reduction rather than shareholder exit."},
        ],
        "peer_rows": [
            ["Nova AgriData (Upper Band)*", "32.4x", "4.8x", "26.0%", "461.2"],
            ["Kaveri AgTech Ltd (Peer)*", "36.1x", "5.2x", "21.4%", "618.0"],
            ["Indus Precision Foods (Peer)*", "28.9x", "3.9x", "18.8%", "389.5"],
        ],
    },
    {
        "filename": "aeropulse-mobility-rhp.pdf",
        "name": "AeroPulse EV Components Limited",
        "category": "Mainboard",
        "sector": "EV Powertrain & Thermal Systems",
        "cin": "U34300MH2014PLC259104",
        "incorporated": "2014 (12 Years)",
        "issue_size": "Rs. 1,120.00 Cr",
        "fresh_issue": "Rs. 620.00 Cr (55%)",
        "ofs": "Rs. 500.00 Cr (45%)",
        "price_band": "Rs. 460 - Rs. 485 / share",
        "lot_size": "30 Equity Shares",
        "exchanges": "NSE & BSE",
        "registrar": "KFin Technologies (Sample)",
        "lead_manager": "Kotak / JM Financial (Demo)",
        "dates": "28 Dec 2026 - 30 Dec 2026",
        "face_value": 2,
        "reservation_rows": [
            ["QIB (Institutional)", "Not more than 50%", "Proportionate basis; Anchor up to 60%"],
            ["NII (Non-Institutional)", "Not less than 15%", "1/3rd Rs.2-10L; 2/3rd above Rs.10L"],
            ["Retail Individual (RII)", "Not less than 35%", "Max bid Rs. 2,00,000"],
            ["Shareholder Quota", "None", "Not applicable"],
        ],
        "timeline_rows": [
            ["Offer Opens", "December 28, 2026"],
            ["Offer Closes", "December 30, 2026"],
            ["Basis of Allotment", "December 31, 2026"],
            ["Initiation of Refunds / Demat Credit", "January 1, 2027"],
            ["Tentative Listing Date", "January 4, 2027"],
        ],
        "promoter_note": "Promoters hold 74.1% pre-issue and dilute to approximately 56.8% post-issue. The OFS component includes partial exits by early private equity investors.",
        "risks": [
            {"title": "High Dependency on Top 5 OEMs", "detail": "Top 5 two-wheeler and commercial EV OEMs represent 67.2% of FY26 sales. Model delays or supplier dual-sourcing by an OEM can sharply impact utilization."},
            {"title": "Imported Rare-Earth & Semiconductor Inputs", "detail": "Roughly 41% of bill-of-materials cost is imported, exposing margins to USD/INR currency swings and export-policy disruptions."},
            {"title": "Elevated Capex & Negative Free Cash Flow in FY25", "detail": "Ongoing plant expansion in Chakan and Hosur kept free cash flow negative in FY25 before moderating in FY26."},
            {"title": "Policy Sensitivity (EV Subsidies)", "detail": "Domestic EV adoption rates are partially influenced by central and state subsidy frameworks."},
        ],
        "litigation_rows": [
            ["Tax / Customs Disputes", "4", "Rs. 14.30 Cr"],
            ["Vendor / Warranty Claims", "2", "Rs. 3.15 Cr"],
            ["Environmental Notices", "1", "Rs. 0.45 Cr"],
        ],
        "objects_rows": [
            ["Hosur Phase-II Thermal Pack Line", "310.00", "50.0%"],
            ["R&D Lab & Testing Dyno Facility", "125.00", "20.2%"],
            ["Debt Repayment", "115.00", "18.5%"],
            ["General Corporate Purposes", "70.00", "11.3%"],
        ],
        "business_desc": "AeroPulse EV Components manufactures thermal cooling plates, DC-DC converters, and traction motor controllers for electric 2-wheelers, 3-wheelers, and light commercial vehicles across 3 ISO-certified manufacturing plants in Pune and Hosur.",
        "client_rows": [
            ["Top 1 OEM Share", "22.4%", "Section III, p. 4"],
            ["Top 5 OEMs Share", "67.2%", "Section III, p. 4"],
            ["Top 10 OEMs Share", "82.1%", "Section III, p. 4"],
            ["Export Revenue Share", "16.5%", "Section III, p. 4"],
        ],
        "clients": ["VoltRide Motors", "Bharat E-Trucks", "Zenith Mobility", "Apex Two-Wheelers", "Surya Commercial EV"],
        "segment_rows": [
            ["Battery Thermal Cooling Systems", "44.0%", "39.6%"],
            ["Motor Controllers & Power Electronics", "38.2%", "41.2%"],
            ["DC-DC Converters & Spare Kits", "17.8%", "19.2%"],
        ],
        "financial_rows": [
            ["Revenue from Operations", "610.5", "824.0", "1,085.6"],
            ["EBITDA", "88.5", "127.7", "179.1"],
            ["Profit After Tax (PAT)", "41.2", "63.8", "96.4"],
            ["Total Borrowings", "212.0", "245.5", "198.2"],
            ["Net Worth", "298.4", "365.1", "468.9"],
        ],
        "kpi_rows": [
            ["EBITDA Margin (%)", "14.5%", "15.5%", "16.5%"],
            ["PAT Margin (%)", "6.7%", "7.7%", "8.9%"],
            ["Return on Equity (ROE)", "13.8%", "17.5%", "20.6%"],
            ["Debt / Equity (x)", "0.71x", "0.67x", "0.42x"],
        ],
        "strengths": [
            {"title": "12-Year Automotive Quality Pedigree", "detail": "Long-standing Tier-1 validation cycles create high switching costs once embedded in an OEM vehicle platform."},
            {"title": "Expanding EBITDA Margin Profile", "detail": "Localization of aluminum brazing plates helped lift EBITDA margin by 200 bps from FY24 to FY26."},
            {"title": "3 Strategically Located Plants", "detail": "Facilities near Pune and Hosur EV clusters reduce freight turnaround times."},
        ],
        "peer_rows": [
            ["AeroPulse EV (Upper Band)*", "38.2x", "6.1x", "20.6%", "1,085.6"],
            ["Shakti Auto Elec (Peer)*", "42.5x", "6.8x", "19.2%", "1,640.0"],
            ["Deccan DriveTech (Peer)*", "34.0x", "5.1x", "17.9%", "920.3"],
        ],
    },
    {
        "filename": "meridian-cloud-rhp.pdf",
        "name": "Meridian CloudWorks Limited",
        "category": "SME",
        "sector": "Cloud Infrastructure & Cybersecurity",
        "cin": "U72200TN2020PLC139412",
        "incorporated": "2020 (6 Years)",
        "issue_size": "Rs. 92.40 Cr",
        "fresh_issue": "Rs. 92.40 Cr (100%)",
        "ofs": "Rs. 0.00 Cr (0%)",
        "price_band": "Rs. 122 - Rs. 128 / share",
        "lot_size": "1,000 Equity Shares",
        "exchanges": "NSE Emerge",
        "registrar": "Bigshare Services (Sample)",
        "lead_manager": "Hem Securities (Demo)",
        "dates": "30 Dec 2026 - 02 Jan 2027",
        "face_value": 10,
        "reservation_rows": [
            ["Market Maker Portion", "5.0%", "Designated market maker obligation"],
            ["QIB (Institutional)", "Not more than 45%", "Net issue institutional quota"],
            ["NII (Non-Institutional)", "Not less than 15%", "Minimum 2 lots application"],
            ["Retail Individual (RII)", "Not less than 35%", "Standard SME lot (1,000 shares)"],
        ],
        "timeline_rows": [
            ["Offer Opens", "December 30, 2026"],
            ["Offer Closes", "January 2, 2027"],
            ["Basis of Allotment", "January 5, 2027"],
            ["Refunds / Demat Credit", "January 6, 2027"],
            ["Tentative Listing Date", "January 7, 2027"],
        ],
        "promoter_note": "100% Fresh Issue with zero promoter selling. Founder & promoter group will hold approximately 72.6% post-issue, subject to SME lock-in norms.",
        "risks": [
            {"title": "SME Liquidity & Higher Minimum Ticket Size", "detail": "Minimum lot is 1,000 shares (Rs. 1,28,000 at upper band). SME-listed shares often experience lower secondary market liquidity and sharper bid-ask spreads."},
            {"title": "Short Operating Track Record (6 Years)", "detail": "Incorporated in 2020; rapid revenue scaling over the last 3 years may moderate as the base grows."},
            {"title": "Talent Retention in Cybersecurity", "detail": "Employee attrition among certified SOC analysts stood at 19.4% in FY26, driving rising wage costs."},
            {"title": "Top 5 Client Share of 48%", "detail": "Loss of any major banking or NBFC managed-SOC contract could reduce quarterly recurring billings."},
        ],
        "litigation_rows": [
            ["Direct Tax Appeals", "1", "Rs. 0.62 Cr"],
            ["Commercial Claims", "0", "Rs. 0.00 Cr"],
            ["Criminal Proceedings", "0", "Rs. 0.00 Cr"],
        ],
        "objects_rows": [
            ["24x7 Managed SOC Center (Chennai & Noida)", "38.40", "41.6%"],
            ["Cloud Security Automation Product R&D", "24.00", "26.0%"],
            ["Working Capital Augmentation", "18.00", "19.5%"],
            ["General Corporate Purposes", "12.00", "13.0%"],
        ],
        "business_desc": "Meridian CloudWorks delivers managed cloud migration, zero-trust identity audits, and 24x7 Security Operations Center (SOC) monitoring for mid-market BFSI firms, hospitals, and logistics companies across India.",
        "client_rows": [
            ["Top 1 Customer Share", "14.5%", "Section III, p. 4"],
            ["Top 5 Customers Share", "48.0%", "Section III, p. 4"],
            ["Top 10 Customers Share", "66.5%", "Section III, p. 4"],
            ["Annual Recurring Revenue Mix", "71.2%", "Section III, p. 4"],
        ],
        "clients": ["Coromandel FinServe", "Aster Care Diagnostics", "BlueWave Freight", "Metro Urban Co-op Bank", "Pristine Health Labs"],
        "segment_rows": [
            ["Managed SOC & Compliance Retainers", "54.2%", "48.5%"],
            ["Cloud Migration & DevSecOps Projects", "30.8%", "35.9%"],
            ["Vulnerability Testing & Audits", "15.0%", "15.6%"],
        ],
        "financial_rows": [
            ["Revenue from Operations", "28.4", "49.2", "78.6"],
            ["EBITDA", "6.2", "12.3", "21.8"],
            ["Profit After Tax (PAT)", "3.9", "8.4", "15.2"],
            ["Total Borrowings", "6.4", "5.1", "4.2"],
            ["Net Worth", "14.8", "24.2", "41.0"],
        ],
        "kpi_rows": [
            ["EBITDA Margin (%)", "21.8%", "25.0%", "27.7%"],
            ["PAT Margin (%)", "13.7%", "17.1%", "19.3%"],
            ["Return on Equity (ROE)", "26.4%", "34.7%", "37.1%"],
            ["Debt / Equity (x)", "0.43x", "0.21x", "0.10x"],
        ],
        "strengths": [
            {"title": "100% Fresh Issue Balance Sheet", "detail": "All Rs. 92.40 Cr gross proceeds fund infrastructure expansion, R&D, and working capital—no promoter exit."},
            {"title": "High Recurring Retainer Visibility", "detail": "Over 71% of FY26 revenue comes from recurring annual security monitoring contracts."},
            {"title": "Debt-Light, Margin-Rich Profile", "detail": "Low debt/equity of 0.10x and expanding PAT margin from 13.7% (FY24) to 19.3% (FY26)."},
        ],
        "peer_rows": [
            ["Meridian CloudWorks (Upper)*", "21.4x", "4.2x", "37.1%", "78.6"],
            ["ShieldOps IT Ltd (Peer)*", "25.8x", "4.9x", "28.3%", "112.4"],
            ["Vayu CyberSec (Peer)*", "23.1x", "3.8x", "22.6%", "94.1"],
        ],
    },
]

if __name__ == "__main__":
    base = r"c:\Users\AKHIL\Desktop\automation\ipo-spatial-app\rhp"
    os.makedirs(base, exist_ok=True)
    for item in SAMPLES:
        path = os.path.join(base, item["filename"])
        build_rhp_pdf(item, path)
        print(f"Generated: {path} ({os.path.getsize(path)} bytes)")
