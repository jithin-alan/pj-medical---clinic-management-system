#!/usr/bin/env python3
"""Generate pediatric dosing reference PDF."""
from pathlib import Path
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, PageBreak
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

# ── data (imported from the two .py files) ──────────────────────────────
from pediatric_dosing_data import DOSING_DATA as mgkg_data
from pediatric_dosing_banded import BANDED_DATA as banded_data

# ── paths ───────────────────────────────────────────────────────────────
DESKTOP = Path.home() / "Desktop"
OUT_PDF = DESKTOP / "Pediatric_Dosing_Reference.pdf"

# ── styles ──────────────────────────────────────────────────────────────
styles = getSampleStyleSheet()
title_style = ParagraphStyle(
    "CustomTitle", parent=styles["Title"], fontSize=16, spaceAfter=6, alignment=1
)
section_style = ParagraphStyle(
    "SectionTitle", parent=styles["Heading2"], fontSize=12, spaceBefore=12, spaceAfter=4
)
note_style = ParagraphStyle(
    "Note", parent=styles["Normal"], fontSize=8, textColor=colors.grey, spaceBefore=4
)

# ── helpers ─────────────────────────────────────────────────────────────
def make_table(rows, col_widths):
    tbl = Table(rows, colWidths=col_widths, repeatRows=1)
    tbl.setStyle(TableStyle([
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 7),
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#2c3e50")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("ALIGN", (0, 0), (-1, 0), "CENTER"),
        ("GRID", (0, 0), (-1, -1), 0.25, colors.grey),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8f9fa")]),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 2),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
    ]))
    return tbl


def build_elements():
    elems = []
    elems.append(Paragraph("Pediatric Dosing Reference (Under 15 years)", title_style))
    elems.append(Paragraph(
        "Source: WHO EMLc / BNFC / IAP standard ranges. For clinical reminder use only — verify before prescribing.",
        note_style,
    ))
    elems.append(Spacer(1, 6))

    # ── Section 1: Weight-based (mg/kg) ───────────────────────────────
    elems.append(Paragraph("A. Weight-Based Drugs (mg/kg)", section_style))
    header = ["Drug", "Dose (mg/kg)", "Frequency", "Max/Day", "Notes"]
    rows = [header] + mgkg_data
    col_w = [60*mm, 35*mm, 25*mm, 30*mm, 40*mm]
    elems.append(make_table(rows, col_w))

    elems.append(PageBreak())

    # ── Section 2: Age/Weight-banded ──────────────────────────────────
    elems.append(Paragraph("B. Age / Weight-Banded & Special Dosing", section_style))
    header2 = ["Drug", "Dosing Bands", "Type / Notes"]
    rows2 = [header2] + banded_data
    col_w2 = [60*mm, 70*mm, 60*mm]
    elems.append(make_table(rows2, col_w2))

    elems.append(Spacer(1, 12))
    elems.append(Paragraph(
        "Legend: qXh = every X hours; PRN = as needed; AOM = acute otitis media; "
        "IV = intravenous; neb = nebulized; PR = per rectum.",
        note_style,
    ))
    return elems


def main():
    doc = SimpleDocTemplate(
        str(OUT_PDF),
        pagesize=A4,
        leftMargin=12*mm, rightMargin=12*mm,
        topMargin=12*mm, bottomMargin=12*mm,
    )
    doc.build(build_elements())
    print(f"PDF written to {OUT_PDF}")


if __name__ == "__main__":
    main()