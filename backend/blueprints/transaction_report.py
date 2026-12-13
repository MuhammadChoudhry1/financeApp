"""Render the account's income and expenses as a downloadable PDF report."""

from collections import Counter
from datetime import date
from decimal import Decimal
from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import LongTable, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


FOREST = colors.HexColor("#18372A")
INK = colors.HexColor("#1B2921")
MUTED = colors.HexColor("#566359")
LINE = colors.HexColor("#E1E6DB")
SOFT = colors.HexColor("#EFF4EB")


def dollars(value):
    value = Decimal(value)
    return ("-" if value < 0 else "") + f"${abs(value):,.2f}"


def transaction_report(rows):
    stream = BytesIO()
    report = SimpleDocTemplate(stream, pagesize=LETTER, leftMargin=37, rightMargin=37,
                               topMargin=37, bottomMargin=42, title="FinanceApp transaction report")
    title = ParagraphStyle("title", fontName="Helvetica-Bold", fontSize=24, leading=29, textColor=FOREST)
    body = ParagraphStyle("body", fontSize=9, leading=13, textColor=MUTED)
    cell = ParagraphStyle("cell", fontSize=9, leading=12, textColor=INK)
    header = ParagraphStyle("header", parent=cell, fontName="Helvetica-Bold", textColor=colors.white)
    right_header = ParagraphStyle("right_header", parent=header, alignment=TA_RIGHT)
    right = ParagraphStyle("right", parent=cell, alignment=TA_RIGHT)
    totals = Counter()
    for row in rows:
        totals[row["type"]] += Decimal(row["amount"])

    def paragraph(text, style=cell):
        return Paragraph(escape(text), style)

    def footer(canvas, document):
        canvas.setStrokeColor(LINE)
        canvas.line(37, 32, LETTER[0] - 37, 32)
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(MUTED)
        canvas.drawString(37, 20, "FinanceApp  |  Transaction report")
        canvas.drawRightString(LETTER[0] - 37, 20, f"Page {document.page}")

    date_range = f'{rows[0]["date"]} to {rows[-1]["date"]}' if rows else "No transactions recorded"
    story = [
        paragraph("FinanceApp transaction report", title),
        paragraph(f"{date_range}  |  {len(rows)} transactions  |  Amounts in USD", body),
        Spacer(1, 14),
    ]
    summary = Table([[
        paragraph("Income  " + dollars(totals["income"])),
        paragraph("Expenses  " + dollars(totals["expense"])),
        paragraph("Net cash flow  " + dollars(totals["income"] - totals["expense"])),
    ]], colWidths=[report.width / 3] * 3)
    summary.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), SOFT), ("TOPPADDING", (0, 0), (-1, -1), 9),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 9), ("LEFTPADDING", (0, 0), (-1, -1), 9),
    ]))
    story.extend([summary, Spacer(1, 16)])
    if rows:
        headings = ["Date", "Description", "Category", "Money out", "Money in"]
        table_rows = [[paragraph(name, right_header if index >= 3 else header) for index, name in enumerate(headings)]]
        for row in rows:
            text = dollars(row["amount"])
            table_rows.append([
                paragraph(row["date"]), paragraph(row["description"]), paragraph(row["category"]),
                paragraph(text if row["type"] == "expense" else "", right),
                paragraph(text if row["type"] == "income" else "", right),
            ])
        table = LongTable(table_rows, colWidths=[74, report.width - 326, 92, 80, 80], repeatRows=1, hAlign="LEFT")
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), FOREST),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), (colors.white, SOFT)),
            ("VALIGN", (0, 0), (-1, -1), "TOP"), ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ("LINEBELOW", (0, -1), (-1, -1), 0.5, LINE),
        ]))
        story.append(table)
    story.extend([Spacer(1, 12), paragraph(f"Exported {date.today().isoformat()}", body)])
    report.build(story, onFirstPage=footer, onLaterPages=footer)
    return stream.getvalue()
