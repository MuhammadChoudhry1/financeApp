"""Extract transactions from text-based PDF statement tables."""

import io
import re
from collections import Counter
from datetime import date
from decimal import Decimal

PAGE_LIMIT = 75
ROW_LIMIT = 2000
CURRENCIES = ("USD", "GBP", "EUR", "CAD", "AUD", "NZD", "CHF")
MONTHS = {name: month for month, name in enumerate(
    "jan feb mar apr may jun jul aug sep oct nov dec".split(), 1
)}
HEADERS = {
    "date": ("transaction date", "posting date", "date", "posted"),
    "description": ("transaction description", "transaction details", "payment details", "description", "details", "merchant", "particulars"),
    "debit": ("money out", "paid out", "payments out", "withdrawals", "withdrawal", "debits", "debit", "charges"),
    "credit": ("money in", "paid in", "payments in", "deposits", "deposit", "credits", "credit"),
    "amount": ("transaction amount", "amount"),
    "balance": ("running balance", "balance"),
    "category": ("category",),
    "type": ("transaction type", "payment type", "type", "code"),
}
DATE_PATTERN = re.compile(
    r"^(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?|"
    r"\d{1,2}\s+[a-z]{3,9}(?:\s+\d{2,4})?|[a-z]{3,9}\s+\d{1,2}(?:,?\s+\d{2,4})?)$",
    re.I,
)
AMOUNT = re.compile(r"(?P<open>\()?\s*(?P<sign>[+\-−])?\s*(?:[£€$]\s*)?(?P<after>[+\-−])?\s*"
                    r"(?P<number>(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2})\s*"
                    r"(?P<suffix>CR|DR)?\s*(?P<close>\))?", re.I)
BALANCE_ROW = re.compile(
    r"^(?:(?:opening|closing|starting|ending|previous|new|available) balance|"
    r"balance (?:brought|carried|forward)|(?:brought|carried) forward|"
    r"total (?:debits|credits|deposits|withdrawals|money in|money out|payments)|totals?)\b",
    re.I,
)


def word_lines(page):
    current = []
    top = None
    for word in sorted(page.extract_words(x_tolerance=2, y_tolerance=2), key=lambda x: (x["top"], x["x0"])):
        if top is not None and word["top"] - top > 3:
            yield sorted(current, key=lambda x: x["x0"])
            current = []
        if not current:
            top = word["top"]
        current.append(word)
    if current:
        yield sorted(current, key=lambda x: x["x0"])


def find_columns(words):
    tokens = [re.sub(r"[^a-z]", "", token["text"].lower()) for token in words]
    result = {}
    for col, alternatives in HEADERS.items():
        for name in alternatives:
            parts = name.split()
            index = next((i for i in range(len(tokens)) if tokens[i:i + len(parts)] == parts), None)
            if index is not None:
                result[col] = (words[index]["x0"], words[index + len(parts) - 1]["x1"])
                break
    if "date" not in result or "description" not in result:
        return None
    if not (("debit" in result and "credit" in result) or "amount" in result):
        return None
    if result["date"][0] >= result["description"][0]:
        return None
    return result


def statement_date(value, order, year):
    value = " ".join(value.strip().split())
    if not DATE_PATTERN.fullmatch(value):
        return None
    try:
        if re.fullmatch(r"\d{4}-\d{1,2}-\d{1,2}", value):
            result = date(*map(int, value.split("-")))
        else:
            parts = re.split(r"[/.,\s-]+", value.lower())
            if any(part.isalpha() for part in parts):
                month_part = next(part for part in parts if part.isalpha())
                month = MONTHS[month_part[:3]]
                numbers = [int(part) for part in parts if part.isdigit()]
                day = numbers[0]
                parsed_year = numbers[1] if len(numbers) == 2 else year
            else:
                first, second = map(int, parts[:2])
                day, month = (second, first) if order == "mdy" else (first, second)
                parsed_year = int(parts[2]) if len(parts) == 3 else year
            if parsed_year is None:
                return None
            if parsed_year < 100:
                parsed_year += 2000
            result = date(parsed_year, month, day)
        return result if result.year >= 1753 else None
    except (ValueError, KeyError, IndexError):
        return None


def money_field(value):
    value = value.strip()
    if not value or value in ("-", "–", "—"):
        return None
    match = AMOUNT.fullmatch(value)
    if not match or bool(match["open"]) != bool(match["close"]):
        raise ValueError("The amount is unclear.")
    suffix = (match["suffix"] or "").upper()
    sign = match["sign"] or match["after"]
    negative = sign in ("-", "−") or bool(match["open"])
    if (match["sign"] and match["after"]) or (negative and suffix == "CR") or (sign == "+" and suffix == "DR"):
        raise ValueError("The amount has conflicting signs.")
    direction = "expense" if negative or suffix == "DR" else "income" if sign == "+" or suffix == "CR" else None
    return Decimal(match["number"].replace(",", "")), direction


def split_fields(words, columns):
    monetary = sorted((extent[1], key) for key, extent in columns.items()
                      if key in ("credit", "debit", "amount", "balance"))
    first_money = monetary[0][0]
    desc_start = columns["description"][0]
    type_start = columns.get("type", (desc_start,))[0]
    date_end = min(type_start, desc_start) if type_start > columns["date"][0] else desc_start
    category_start = columns.get("category", (first_money,))[0]
    # Report headers and values commonly share their right edge. A boundary between
    # those edges keeps blank credit/debit cells from shifting the other amounts.
    money_start = max(desc_start + 32, first_money - 92)
    fields = {key: [] for key in columns}
    for word in words:
        value = word["text"]
        if word["x0"] < desc_start - 3:
            if word["x0"] < date_end - 3:
                fields["date"].append(value)
        elif word["x1"] > money_start and (
            re.search(r"\d(?:[,.]?\d)*\.\d{2}", value)
            or (value.upper() in ("CR", "DR", "£", "€", "$", "-", "+", "−")
                and word["x0"] > money_start)
        ):
            _, key = min(monetary, key=lambda column: abs(column[0] - word["x1"]))
            fields[key].append(value)
        elif "category" in fields and word["x0"] >= category_start - 3:
            fields["category"].append(value)
        elif word["x0"] < money_start and not (desc_start < type_start <= word["x0"] + 3):
            fields["description"].append(value)
    return {key: " ".join(value) for key, value in fields.items()}


def row_amount(fields, app_report):
    if "debit" in fields and "credit" in fields:
        debit = money_field(fields["debit"])
        credit = money_field(fields["credit"])
        debit = debit if debit and debit[0] else None
        credit = credit if credit and credit[0] else None
        if debit and credit:
            raise ValueError("This row has both an outgoing and an incoming amount.")
        if debit:
            if "CR" in fields["debit"].upper():
                raise ValueError("The debit column contains a credit.")
            amount = -debit[0] if app_report and debit[1] == "expense" else debit[0]
            return amount, "expense", False
        if credit:
            if credit[1] == "expense" and not app_report:
                raise ValueError("The credit column contains a debit.")
            amount = -credit[0] if app_report and credit[1] == "expense" else credit[0]
            return amount, "income", False
        return None
    amount = money_field(fields["amount"])
    return (*amount, True) if amount and amount[0] else None


def read_statement(data, order, year):
    import pdfplumber
    from pdfplumber.utils.exceptions import PdfminerException
    from pdfminer.pdfdocument import PDFPasswordIncorrect
    from pdfminer.pdfparser import PDFSyntaxError

    if not data.startswith(b"%PDF-"):
        raise ValueError("Choose a valid PDF bank statement.")
    rows, errors = [], []
    currencies = Counter()
    columns = None
    had_header = had_text = False
    app_report = False

    def issue(page, message):
        errors.append({"page": page, "message": message})

    try:
        with pdfplumber.open(io.BytesIO(data), unicode_norm="NFKC") as pdf:
            if len(pdf.pages) > PAGE_LIMIT:
                raise ValueError(f"Choose a statement with up to {PAGE_LIMIT} pages.")
            for page_number, page in enumerate(pdf.pages, 1):
                recent_date = None
                pending_description = ""
                last_amount_top = None
                for words in word_lines(page):
                    had_text = True
                    line = " ".join(word["text"] for word in words)
                    if line.casefold() == "financeapp transaction report":
                        app_report = True
                    header = find_columns(words)
                    if header:
                        columns = header
                        pending_description = ""
                        last_amount_top = None
                        had_header = True
                        for code in re.findall(r"\b(?:" + "|".join(CURRENCIES) + r")\b", line, re.I):
                            currencies[code.upper()] += 1
                        continue
                    currency_title = re.search(r"\b(?:currency|amounts? in)\s*[:(]?\s*(" + "|".join(CURRENCIES) + r")\b", line, re.I)
                    if currency_title:
                        currencies[currency_title[1].upper()] += 1
                    if not columns:
                        continue
                    fields = split_fields(words, columns)
                    if BALANCE_ROW.match(fields["description"]) or BALANCE_ROW.match(line):
                        continue
                    day_text = fields["date"]
                    day = statement_date(day_text, order, year) if day_text else recent_date
                    description = fields["description"]
                    money_text = " ".join(fields.get(col, "") for col in ("amount", "debit", "credit"))
                    if not money_text.strip():
                        if day_text:
                            recent_date = day
                            pending_description = description
                        elif pending_description and description:
                            pending_description += " " + description
                        elif app_report and description and last_amount_top is not None and words[0]["top"] - last_amount_top <= 13:
                            rows[-1]["description"] += " " + description
                            last_amount_top = words[0]["top"]
                        continue
                    if day_text and not DATE_PATTERN.fullmatch(day_text):
                        continue
                    if not day_text and pending_description:
                        description = " ".join(filter(None, (pending_description, description)))
                    pending_description = ""
                    if not description:
                        continue
                    if day is None:
                        issue(page_number, "A transaction date could not be read. Check the date format and year.")
                        recent_date = None
                        continue
                    recent_date = day
                    try:
                        money = row_amount(fields, app_report)
                        if not money:
                            continue
                    except ValueError as error:
                        issue(page_number, str(error))
                        continue
                    amount, direction, single = money
                    for symbol, currency in (("£", "GBP"), ("€", "EUR")):
                        if symbol in money_text:
                            currencies[currency] += 1
                    for currency in CURRENCIES:
                        if re.search(rf"\b{currency}\b", money_text, re.I):
                            currencies[currency] += 1
                    rows.append({
                        "id": len(rows) + 1, "date": day.isoformat(), "description": description,
                        "amount": amount, "type": direction, "single": single, "page": page_number,
                        "category": fields.get("category", ""),
                    })
                    last_amount_top = words[0]["top"]
                    if len(rows) > ROW_LIMIT:
                        raise ValueError(f"Choose a statement with up to {ROW_LIMIT} transactions.")
    except (PdfminerException, PDFPasswordIncorrect, PDFSyntaxError) as error:
        source = error.args[0] if isinstance(error, PdfminerException) and error.args else error
        if isinstance(source, PDFPasswordIncorrect):
            raise ValueError("The PDF is password-protected. Choose an unlocked copy.") from error
        raise ValueError("This PDF could not be opened. Try downloading the statement again.") from error

    if not had_text:
        raise ValueError("This statement has no selectable text. Download the original PDF from your bank.")
    if not had_header:
        raise ValueError("A transaction table with Date, Description and amount columns could not be found.")
    signed_debit = any(row["single"] and row["type"] == "expense" for row in rows)
    transactions = []
    for row in rows:
        if row["type"] is None:
            if not signed_debit:
                issue(row["page"], "An unsigned amount could not be identified as income or an expense.")
                continue
            row["type"] = "income"
        transactions.append(row)
    if not transactions:
        reason = errors[0]["message"] if errors else "A supported transaction row could not be found."
        raise ValueError("No transactions were read. " + reason)
    if len(currencies) > 1:
        raise ValueError("This PDF contains multiple currencies. Use a single-currency statement.")
    return transactions, errors, next(iter(currencies), None)
