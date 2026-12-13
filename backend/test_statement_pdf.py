from decimal import Decimal
from io import BytesIO
import unittest

from reportlab.pdfgen import canvas

from blueprints.statement_pdf import read_statement
from blueprints.transaction_report import transaction_report


def statement_fixture(*, signed=False, password=None):
    stream = BytesIO()
    document = canvas.Canvas(stream, encrypt=password)
    document.drawString(40, 810, "Sample Bank statement")
    document.drawString(40, 790, "Currency: GBP")
    for row in range(2):
        if row:
            document.showPage()
        document.drawString(40, 740, "Date")
        document.drawString(145, 740, "Description")
        if signed:
            document.drawRightString(490, 740, "Amount")
        else:
            document.drawRightString(400, 740, "Paid out")
            document.drawRightString(490, 740, "Paid in")
        document.drawRightString(565, 740, "Balance")
        document.drawString(40, 715, "01/12/2026" if row == 0 else "02 Dec 2026")
        document.drawString(145, 715, "Corner shop")
        document.drawRightString(490 if signed else 400, 715, "-£25.10" if signed else "£25.10")
        document.drawRightString(565, 715, "£975.90")
        document.drawString(145, 690, "Payroll")
        document.drawRightString(490, 690, "£1,450.00")
        document.drawRightString(565, 690, "£2,425.90")
        document.drawString(145, 665, "Closing balance")
        document.drawRightString(490, 665, "£2,425.90")
    document.save()
    return stream.getvalue()


class StatementPdfTests(unittest.TestCase):
    def test_split_columns_and_repeated_dates_on_multiple_pages(self):
        rows, notes, currency = read_statement(statement_fixture(), "dmy", None)
        self.assertEqual(currency, "GBP")
        self.assertEqual(notes, [])
        self.assertEqual([(row["date"], row["type"], row["amount"]) for row in rows], [
            ("2026-12-01", "expense", Decimal("25.10")),
            ("2026-12-01", "income", Decimal("1450.00")),
            ("2026-12-02", "expense", Decimal("25.10")),
            ("2026-12-02", "income", Decimal("1450.00")),
        ])

    def test_signed_amount_columns(self):
        rows, notes, _ = read_statement(statement_fixture(signed=True), "mdy", None)
        self.assertEqual(notes, [])
        self.assertEqual(rows[0]["date"], "2026-01-12")
        self.assertEqual([r["type"] for r in rows], ["expense", "income", "expense", "income"])

    def test_optional_type_column_and_description_above_amount(self):
        stream = BytesIO()
        document = canvas.Canvas(stream)
        document.drawString(40, 740, "Date")
        document.drawString(113, 740, "Type")
        document.drawString(168, 740, "Description")
        document.drawRightString(450, 740, "Money out")
        document.drawRightString(540, 740, "Money in")
        document.drawString(40, 715, "3 December")
        document.drawString(113, 715, "CARD")
        document.drawString(168, 715, "Weekend market")
        document.drawRightString(450, 701, "15.30")
        document.save()
        rows, notes, _ = read_statement(stream.getvalue(), "dmy", 2026)
        self.assertEqual(notes, [])
        self.assertEqual((rows[0]["date"], rows[0]["description"], rows[0]["amount"]),
                         ("2026-12-03", "Weekend market", Decimal("15.30")))

    def test_unreadable_and_password_protected_files(self):
        stream = BytesIO()
        empty = canvas.Canvas(stream)
        empty.showPage()
        empty.save()
        with self.assertRaisesRegex(ValueError, "no selectable text"):
            read_statement(stream.getvalue(), "dmy", None)
        with self.assertRaisesRegex(ValueError, "password-protected"):
            read_statement(statement_fixture(password="testing"), "dmy", None)
        with self.assertRaisesRegex(ValueError, "valid PDF"):
            read_statement(b"not a PDF", "dmy", None)

    def test_app_report_round_trips_without_changing_directions_or_refunds(self):
        sample = [
            {"date": "2026-12-01", "type": "expense", "description": "Groceries & produce",
             "category": "Groceries", "amount": "100.15"},
            {"date": "2026-12-02", "type": "expense", "description": "Refund",
             "category": "Groceries", "amount": "-100.15"},
            {"date": "2026-12-03", "type": "income", "description": "Pay",
             "category": "", "amount": "3450.50"},
        ]
        rows, notes, currency = read_statement(transaction_report(sample), "dmy", None)
        self.assertEqual(notes, [])
        self.assertEqual(currency, "USD")
        self.assertEqual([{key: str(row[key]) for key in expected} for row, expected in zip(rows, sample)], sample)
