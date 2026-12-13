"""
Create the FinanceDB database on a local SQL Server and load the sample data.

Run from the backend folder:  python setup_local_db.py
Uses the same settings as globals.py (FINANCE_DB_* environment variables, default
localhost\\SQLEXPRESS with Windows authentication). Safe to run again: tables are only
created if missing, and sample data is only loaded into empty tables.
"""

import argparse
import base64
import csv
import os

import pyodbc

SERVER = os.environ.get("FINANCE_DB_SERVER", r"localhost\SQLEXPRESS")
DATABASE = os.environ.get("FINANCE_DB_NAME", "FinanceDB")
USERNAME = os.environ.get("FINANCE_DB_USER", "")
PASSWORD = os.environ.get("FINANCE_DB_PASSWORD", "")
DRIVER = os.environ.get("FINANCE_DB_DRIVER", "ODBC Driver 17 for SQL Server")
AUTH = f"UID={USERNAME};PWD={PASSWORD}" if USERNAME else "Trusted_Connection=yes"
DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "Database")

# The schema the backend's queries use
TABLES = {
    "logins": """
        id VARCHAR(36) PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        username VARCHAR(100) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE
    """,
    "expenses": """
        id VARCHAR(36) PRIMARY KEY,
        description VARCHAR(255) NOT NULL,
        amount DECIMAL(12,2) NOT NULL,
        category VARCHAR(100) NOT NULL,
        date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        username VARCHAR(100) NULL
    """,
    "salaries": """
        id VARCHAR(36) PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        amount DECIMAL(12,2) NOT NULL,
        date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        username VARCHAR(100) NULL
    """,
    "saving_goals": """
        id VARCHAR(36) PRIMARY KEY,
        description VARCHAR(255) NOT NULL,
        amount DECIMAL(12,2) NOT NULL,
        category VARCHAR(100) NOT NULL,
        status VARCHAR(50) NOT NULL,  -- the API checks the allowed values
        date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        username VARCHAR(100) NULL
    """,
    "budgets": """
        id VARCHAR(36) PRIMARY KEY,
        username VARCHAR(100) NOT NULL,
        category VARCHAR(100) NOT NULL,
        monthly_limit DECIMAL(12,2) NOT NULL,
        used_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    """,
    "blacklist": """
        token VARCHAR(1000) NOT NULL
    """,
    "password_resets": """
        email VARCHAR(255) NOT NULL,
        token VARCHAR(255) NOT NULL,
        expires_at DATETIME NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    """,
}


def connect(database):
    return pyodbc.connect(
        f"DRIVER={{{DRIVER}}};SERVER={SERVER};DATABASE={database};{AUTH}", autocommit=True
    )


def read_csv(name):
    with open(os.path.join(DATA_DIR, name), newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def is_empty(cursor, table):
    return cursor.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0] == 0


def main(load_samples=True):
    master = connect("master")
    master.execute(f"IF DB_ID('{DATABASE}') IS NULL CREATE DATABASE [{DATABASE}]")
    print(f"Database {DATABASE} ready on {SERVER}")
    master.close()

    conn = connect(DATABASE)
    cursor = conn.cursor()
    for table, columns in TABLES.items():
        cursor.execute(f"IF OBJECT_ID('{table}', 'U') IS NULL CREATE TABLE {table} ({columns})")
    print("Tables ready:", ", ".join(TABLES))

    if not load_samples:
        conn.close()
        return

    # Sample users: the CSV stores each bcrypt hash base64-encoded, the login check needs the raw hash
    users = read_csv("logins.csv")
    if is_empty(cursor, "logins"):
        for u in users:
            raw_hash = base64.b64decode(u["password"]).decode("utf-8")
            cursor.execute(
                "INSERT INTO logins (id, name, username, password, email) VALUES (?, ?, ?, ?, ?)",
                (u["id"], u["name"], u["username"], raw_hash, u["email"]),
            )
        print(f"Loaded {len(users)} sample users")

    # Sample records have no owner in the CSVs, so they are shared out between the sample users
    owners = [u["username"] for u in users] or [None]
    samples = {
        "expenses": ("expenses.csv", ["id", "description", "amount", "category", "date"]),
        "salaries": ("salaries.csv", ["id", "name", "amount", "date"]),
        "saving_goals": ("saving_goals.csv", ["id", "description", "amount", "category", "status", "date"]),
    }
    for table, (file, cols) in samples.items():
        if not is_empty(cursor, table):
            continue
        rows = read_csv(file)
        placeholders = ", ".join("?" for _ in range(len(cols) + 1))
        sql = f"INSERT INTO {table} ({', '.join(cols)}, username) VALUES ({placeholders})"
        loaded = 0
        for i, row in enumerate(rows):
            try:
                cursor.execute(sql, [row[c] for c in cols] + [owners[i % len(owners)]])
                loaded += 1
            except pyodbc.IntegrityError:
                pass  # duplicate id in the sample file
        print(f"Loaded {loaded} rows into {table}")

    conn.close()
    print("Done.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Set up the local FinanceApp database.")
    parser.add_argument("--no-sample-data", action="store_true", help="Create the tables without loading the bundled sample data.")
    main(load_samples=not parser.parse_args().no_sample_data)
