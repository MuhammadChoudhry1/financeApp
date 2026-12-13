import csv
import hashlib
import io
import json
import re
from collections import Counter
from contextlib import contextmanager
from datetime import date, datetime
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from uuid import NAMESPACE_URL, uuid4, uuid5

from flask import Blueprint, Response, current_app, jsonify, request
import pyodbc

from decorators import login_required
from globals import conn_str
from blueprints.expenses.expenses import allowed_categories
from blueprints.statement_pdf import CURRENCIES, read_statement


files_bp = Blueprint("ledger_files", __name__)
CSV_COLUMNS = ("type", "date", "description", "amount", "category")
CSV_LIMIT = 2_000_000
PDF_LIMIT = 10_000_000
BACKUP_LIMIT = 10_000_000
BACKUP_FORMAT = "financeapp-ledger-v1"
CATEGORIES = {category.casefold(): category for category in allowed_categories}
TRANSACTIONS = {"income": ("salaries", "name"), "expense": ("expenses", "description")}
BACKUP_COLUMNS = {
    "expenses": ("id", "description", "amount", "category", "date"),
    "salaries": ("id", "name", "amount", "date"),
    "saving_goals": ("id", "description", "amount", "category", "status", "date"),
    "budgets": ("id", "category", "monthly_limit", "created_at", "updated_at"),
    "saving_contributions": ("id", "goal_id", "amount", "date"),
}


@contextmanager
def ledger_connection(username, writing=False):
    connection = pyodbc.connect(conn_str, autocommit=False)
    try:
        cursor = connection.cursor()
        if writing:
            # A transaction-wide lock keeps concurrent imports or restores for an account from inserting twice.
            lock_name = "FinanceAppLedger:" + hashlib.sha256(username.casefold().encode()).hexdigest()
            cursor.execute("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE")
            result = cursor.execute("""
                DECLARE @result INT;
                EXEC @result = sys.sp_getapplock @Resource = ?, @LockMode = 'Exclusive',
                                              @LockOwner = 'Transaction', @LockTimeout = 5000;
                SELECT @result;
            """, lock_name).fetchone()[0]
            if result < 0:
                raise ValueError("Another data operation is in progress. Try again.")
        yield cursor
        connection.commit()
    except BaseException:
        connection.rollback()
        raise
    finally:
        connection.close()


def file_error(error):
    if isinstance(error, (ValueError, csv.Error)):
        return jsonify(error=str(error)), 400
    current_app.logger.exception("Ledger file operation failed")
    return jsonify(error="The file could not be processed. Please try again."), 500


def parse_amount(value):
    try:
        amount = Decimal(str(value).strip())
        if amount.is_finite() and abs(amount) < 10**10 and amount == amount.quantize(Decimal("0.01")):
            return amount.quantize(Decimal("0.01"))
    except InvalidOperation:
        pass
    raise ValueError("Use a number with up to two decimal places for the amount.")


def bounded_text(value, maximum, label, *, empty=False):
    if not isinstance(value, str) or len(value) > maximum or (not empty and not value.strip()):
        raise ValueError(f"{label} must contain {'at most' if empty else '1 to'} {maximum} characters.")
    return value


def csv_text(value):
    # Keep spreadsheet programs from treating ledger descriptions as formulas.
    return "'" + value if value.lstrip().startswith(("=", "+", "-", "@", "'")) else value


def unescape_csv_text(value):
    if value.startswith("'") and value[1:].lstrip().startswith(("=", "+", "-", "@", "'")):
        return value[1:]
    return value


def read_ledger(cursor, username):
    rows = []
    for kind, (table, description_column) in TRANSACTIONS.items():
        category_column = "category" if kind == "expense" else "''"
        records = cursor.execute(
            f"SELECT {description_column}, amount, date, {category_column} FROM {table} WHERE username = ?",
            username,
        ).fetchall()
        rows.extend({
            "type": kind, "date": when.date().isoformat(), "description": description,
            "amount": str(amount), "category": category or "",
        } for description, amount, when, category in records)
    return sorted(rows, key=lambda row: (row["date"], row["type"], row["description"]))


def read_csv(text):
    reader = csv.reader(io.StringIO(text.removeprefix("\ufeff"), newline=""), strict=True)
    headers = [value.strip().lower() for value in next(reader, [])]
    if len(headers) != len(set(headers)) or not set(CSV_COLUMNS[:4]).issubset(headers):
        raise ValueError("Use the CSV template with type, date, description and amount headers. Expenses also need a category.")

    rows, errors, invalid = [], [], 0
    for fields in reader:
        if not any(field.strip() for field in fields):
            continue
        line = reader.line_num
        try:
            if len(headers) != len(fields):
                raise ValueError("This row has a different number of fields from the header.")
            fields = dict(zip(headers, fields))
            kind = fields["type"].strip().lower()
            if kind not in TRANSACTIONS:
                raise ValueError("Type must be income or expense.")
            text_date = fields["date"].strip()
            try:
                when = date.fromisoformat(text_date)
                if when.isoformat() != text_date or when.year < 1753:
                    raise ValueError
            except ValueError:
                raise ValueError("Use a date in YYYY-MM-DD format.")
            description = bounded_text(
                unescape_csv_text(fields["description"]), 255 if kind == "expense" else 100, "Description",
            )
            raw_category = fields.get("category", "").strip()
            if kind == "expense" and raw_category.casefold() not in CATEGORIES:
                raise ValueError("Choose an expense category from: " + ", ".join(allowed_categories) + ".")
            category = CATEGORIES[raw_category.casefold()] if kind == "expense" else ""
            rows.append({
                "type": kind, "date": text_date, "description": description,
                "amount": str(parse_amount(fields["amount"])), "category": category, "line": line,
            })
        except ValueError as error:
            invalid += 1
            if len(errors) < 30:
                errors.append({"line": line, "message": str(error)})
    return rows, errors, invalid


def transaction_key(row):
    return (row["type"], row["date"], row["description"].strip().casefold(),
            parse_amount(row["amount"]), row["category"].strip().casefold())


def insert_transaction(cursor, username, row):
    fields = (str(uuid4()), row["description"], Decimal(row["amount"]), date.fromisoformat(row["date"]), username)
    if row["type"] == "income":
        cursor.execute("INSERT INTO salaries (id, name, amount, date, username) VALUES (?, ?, ?, ?, ?)", *fields)
    else:
        cursor.execute("INSERT INTO expenses (id, description, amount, date, username, category) VALUES (?, ?, ?, ?, ?, ?)",
                       *fields, row["category"])


@files_bp.get("/api/v1.0/data/transactions.csv")
@login_required
def export_transactions(username):
    try:
        with ledger_connection(username) as cursor:
            rows = read_ledger(cursor, username)
        output = io.StringIO()
        writer = csv.DictWriter(output, CSV_COLUMNS)
        writer.writeheader()
        for row in rows:
            writer.writerow({**row, "description": csv_text(row["description"]), "category": csv_text(row["category"])})
        return Response("\ufeff" + output.getvalue(), mimetype="text/csv",
                        headers={"Content-Disposition": 'attachment; filename="financeapp-transactions.csv"'})
    except Exception as error:
        return file_error(error)


@files_bp.post("/api/v1.0/data/import-csv")
@login_required
def import_transactions(username):
    try:
        if (request.content_length or 0) > CSV_LIMIT:
            raise ValueError("Choose a CSV under 2 MB.")
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict) or not isinstance(payload.get("csv"), str):
            raise ValueError("Choose a CSV file.")
        if len(payload["csv"].encode()) > CSV_LIMIT:
            raise ValueError("Choose a CSV under 2 MB.")
        commit = payload.get("commit") is True
        rows, errors, invalid = read_csv(payload["csv"])
        with ledger_connection(username, writing=commit and not invalid) as cursor:
            known = {transaction_key(row) for row in read_ledger(cursor, username)}
            new = duplicates = 0
            preview = []
            for row in rows:
                key = transaction_key(row)
                duplicate = key in known
                if duplicate:
                    duplicates += 1
                else:
                    known.add(key)
                    new += 1
                    if commit and not invalid:
                        insert_transaction(cursor, username, row)
                if len(preview) < 30:
                    preview.append({**row, "duplicate": duplicate})
        return jsonify(new=new, duplicates=duplicates, invalid=invalid, errors=errors, rows=preview,
                       imported=new if commit and not invalid else 0)
    except Exception as error:
        return file_error(error)


@files_bp.get("/api/v1.0/data/transactions.pdf")
@login_required
def download_transaction_report(username):
    try:
        from blueprints.transaction_report import transaction_report

        with ledger_connection(username) as cursor:
            rows = read_ledger(cursor, username)
        return Response(transaction_report(rows), mimetype="application/pdf",
                        headers={"Content-Disposition": 'attachment; filename="financeapp-transactions.pdf"',
                                 "Cache-Control": "no-store"})
    except Exception as error:
        return file_error(error)


def statement_key(row):
    return transaction_key(row)[:-1]


def pdf_options():
    order = request.form.get("date_order", "dmy")
    year = request.form.get("year", "").strip()
    currency = request.form.get("currency", "").upper()
    if order not in ("dmy", "mdy"):
        raise ValueError("Choose the statement's date format.")
    if year and (not re.fullmatch(r"\d{4}", year) or int(year) < 1753):
        raise ValueError("Enter a four-digit statement year.")
    if currency and currency not in CURRENCIES:
        raise ValueError("Choose the currency printed on the statement.")
    return order, int(year) if year else None, currency


def statement_conversion(currency):
    if currency == "USD":
        return Decimal(1)
    rate = request.form.get("rate", "").strip()
    if not rate:
        return None
    if not re.fullmatch(r"\d{1,6}(?:\.\d{1,8})?", rate) or Decimal(rate) <= 0:
        raise ValueError("Enter a positive USD conversion rate with up to eight decimal places.")
    return Decimal(rate)


@files_bp.post("/api/v1.0/data/import-statement")
@login_required
def import_statement(username):
    try:
        if (request.content_length or 0) > PDF_LIMIT + 200_000:
            raise ValueError("Choose a PDF under 10 MB.")
        uploaded = request.files.get("statement")
        if uploaded is None:
            raise ValueError("Choose a PDF bank statement.")
        data = uploaded.stream.read(PDF_LIMIT + 1)
        if len(data) > PDF_LIMIT:
            raise ValueError("Choose a PDF under 10 MB.")
        order, year, selected_currency = pdf_options()
        rows, errors, detected_currency = read_statement(data, order, year)
        if selected_currency and detected_currency and selected_currency != detected_currency:
            raise ValueError(f"The statement shows {detected_currency}. Choose that currency or use automatic detection.")
        currency = detected_currency or selected_currency
        rate = statement_conversion(currency) if currency else None
        commit = request.form.get("commit") == "true"
        if not rate:
            if commit:
                raise ValueError("Confirm the statement currency and conversion rate before importing.")
            return jsonify(currency=currency, needs_currency=not currency, needs_rate=bool(currency))

        try:
            review = json.loads(request.form.get("review", "{}"))
            if not isinstance(review, dict):
                raise ValueError
            excluded = set(review.get("excluded", []))
            categories = review.get("categories", {})
            if not isinstance(categories, dict):
                raise ValueError
        except (ValueError, TypeError):
            raise ValueError("Reopen the statement preview and try again.")

        with ledger_connection(username, writing=commit) as cursor:
            existing = Counter(statement_key(row) for row in read_ledger(cursor, username))
            new = duplicates = 0
            preview = []
            for row in rows:
                description_limit = 255 if row["type"] == "expense" else 100
                original_amount = row["amount"]
                amount = (original_amount * rate).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                if len(row["description"]) > description_limit or abs(amount) >= 10**10 or not amount:
                    errors.append({"page": row["page"], "message": "A description or converted amount exceeds the app's limits."})
                    continue
                category = categories.get(str(row["id"]), row["category"] or "Uncategorized")
                category = CATEGORIES.get(category.casefold()) if isinstance(category, str) else None
                item = {**row, "source_amount": str(original_amount), "amount": str(amount),
                        "category": (category or "Uncategorized") if row["type"] == "expense" else ""}
                key = statement_key(item)
                duplicate = existing[key] > 0
                if duplicate:
                    existing[key] -= 1
                    duplicates += 1
                elif row["id"] not in excluded:
                    new += 1
                    if commit:
                        insert_transaction(cursor, username, item)
                if not commit:
                    preview.append({**item, "duplicate": duplicate})
        if not commit and not preview:
            raise ValueError(errors[0]["message"] if errors else "No importable transactions were found.")
        return jsonify(currency=currency, new=new, duplicates=duplicates, invalid=len(errors), errors=errors[:30],
                       rows=preview, categories=allowed_categories, imported=new if commit else 0)
    except Exception as error:
        return file_error(error)


def backup_rows(cursor, table, columns, username):
    select = ", ".join(f"a.{column}" for column in columns)
    if table == "saving_contributions":
        return cursor.execute(f"SELECT {select} FROM {table} a JOIN saving_goals g ON g.id = a.goal_id WHERE g.username = ?",
                              username).fetchall()
    return cursor.execute(f"SELECT {select} FROM {table} a WHERE a.username = ?", username).fetchall()


def encode_value(value):
    if isinstance(value, Decimal):
        return str(value)
    if isinstance(value, datetime):
        return value.isoformat()
    return value


@files_bp.get("/api/v1.0/data/backup")
@login_required
def download_backup(username):
    try:
        with ledger_connection(username) as cursor:
            cursor.execute("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE")
            account_id = cursor.execute("SELECT id FROM logins WHERE username = ?", username).fetchone()[0]
            tables = {
                table: [{column: encode_value(value) for column, value in zip(columns, row)}
                        for row in backup_rows(cursor, table, columns, username)]
                for table, columns in BACKUP_COLUMNS.items()
            }
        return jsonify(format=BACKUP_FORMAT, account_id=account_id, tables=tables)
    except Exception as error:
        return file_error(error)


def checked_id(value):
    # Older accounts and imported samples use shortened IDs.
    if not isinstance(value, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,36}", value):
        raise ValueError("The backup contains an invalid record ID.")
    return value.casefold()


def restore_value(column, value, table):
    if column in ("id", "goal_id"):
        return checked_id(value)
    if column in ("date", "created_at", "updated_at"):
        try:
            result = datetime.fromisoformat(value)
            if result.year < 1753 or result.tzinfo is not None:
                raise ValueError
            return result
        except (TypeError, ValueError):
            raise ValueError("The backup contains an invalid record date.")
    if column in ("amount", "monthly_limit"):
        amount = parse_amount(value)
        if table == "saving_contributions" and amount <= 0:
            raise ValueError("A saving contribution must be positive.")
        return amount
    if column == "status" and value not in ("save", "ongoing", "completed"):
        raise ValueError("The backup contains an invalid saving goal status.")
    if column == "category" and value is None and table == "expenses":
        return None
    return bounded_text(value, 255 if column == "description" else 100, column, empty=True)


def parse_backup(payload):
    if not isinstance(payload, dict) or payload.get("format") != BACKUP_FORMAT or not isinstance(payload.get("tables"), dict):
        raise ValueError("Choose a FinanceApp JSON backup.")
    archive = payload["tables"]
    validated = {}
    for table, columns in BACKUP_COLUMNS.items():
        rows = archive.get(table)
        if not isinstance(rows, list):
            raise ValueError(f"The backup is missing {table}.")
        table_rows = {}
        for row in rows:
            if not isinstance(row, dict) or not set(columns).issubset(row):
                raise ValueError(f"The backup contains an incomplete {table} row.")
            values = {column: restore_value(column, row[column], table) for column in columns}
            if values["id"] in table_rows:
                raise ValueError(f"The backup repeats a {table} record ID.")
            table_rows[values["id"]] = values
        validated[table] = table_rows
    if any(row["goal_id"] not in validated["saving_goals"] for row in validated["saving_contributions"].values()):
        raise ValueError("A contribution in the backup has no saving goal.")
    return checked_id(payload.get("account_id")), validated


def restore_records(cursor, username, source_id, records, commit):
    target_id = checked_id(cursor.execute("SELECT id FROM logins WHERE username = ?", username).fetchone()[0])
    same_account = target_id == source_id
    goal_ids = {}
    result = {}
    for table in BACKUP_COLUMNS:
        existing = {str(row.id).casefold() for row in backup_rows(cursor, table, ("id",), username)}
        new = 0
        for original_id, row in records[table].items():
            if same_account:
                restored_id = original_id
            else:
                restored_id = str(uuid5(NAMESPACE_URL, f"financeapp/{target_id}/{table}/{original_id}"))
            if table == "saving_goals":
                goal_ids[original_id] = restored_id
            if restored_id in existing:
                continue
            new += 1
            if commit:
                fields = {**row, "id": restored_id}
                if table == "saving_contributions":
                    fields["goal_id"] = goal_ids[row["goal_id"]]
                else:
                    fields["username"] = username
                    if table == "budgets":
                        fields["used_amount"] = 0  # The budget API derives usage from expenses.
                field_names = ", ".join(fields)
                bind = ", ".join("?" for _ in fields)
                cursor.execute(f"INSERT INTO {table} ({field_names}) VALUES ({bind})", *fields.values())
        result[table] = {"new": new, "existing": len(records[table]) - new}
    return result


@files_bp.post("/api/v1.0/data/restore")
@login_required
def restore_backup(username):
    try:
        if (request.content_length or 0) > BACKUP_LIMIT:
            raise ValueError("Choose a backup under 10 MB.")
        body = request.get_json(silent=True)
        if not isinstance(body, dict):
            raise ValueError("Choose a FinanceApp JSON backup.")
        source_id, records = parse_backup(body.get("backup"))
        commit = body.get("commit") is True
        with ledger_connection(username, writing=commit) as cursor:
            tables = restore_records(cursor, username, source_id, records, commit)
        return jsonify(tables=tables, restored=sum(count["new"] for count in tables.values()) if commit else 0)
    except Exception as error:
        return file_error(error)
