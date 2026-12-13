"""
Exercise every API endpoint against the local backend (http://localhost:5000).
Run from the backend folder with the backend running:  .venv\\Scripts\\python.exe test_all_endpoints.py
Uses the local test account in LOCAL_TEST_ACCOUNT.txt. Cleans up the records it creates.
Never calls forgot-password with a registered email, so no real email is sent.
"""

import base64
import json
import secrets
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta

import pyodbc

import globals as db  # same connection settings as the app

BASE = "http://localhost:5000/api/v1.0"
results = []


def call(method, path, form=None, js=None, headers=None):
    headers = dict(headers or {})
    data = None
    if form is not None:
        data = urllib.parse.urlencode(form).encode()
        headers["Content-Type"] = "application/x-www-form-urlencoded"
    elif js is not None:
        data = json.dumps(js).encode()
        headers["Content-Type"] = "application/json"
    elif method in ("POST", "PUT"):
        data = b""
    req = urllib.request.Request(BASE + path, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            body = r.read().decode()
            status = r.status
    except urllib.error.HTTPError as e:
        body, status = e.read().decode(), e.code
    try:
        return status, json.loads(body)
    except ValueError:
        return status, body


def check(name, status, body, expected):
    ok = status in (expected if isinstance(expected, tuple) else (expected,))
    results.append((ok, name, status, json.dumps(body)[:110] if not isinstance(body, str) else body[:110]))
    return body


account = dict(line.split(": ", 1) for line in open("LOCAL_TEST_ACCOUNT.txt").read().splitlines()[1:])
basic = base64.b64encode(f"{account['username']}:{account['password']}".encode()).decode()

# --- Auth
s, b = call("POST", "/login", headers={"Authorization": "Basic " + basic})
token = check("login (correct password)", s, b, 200).get("token")
H = {"x-access-token": token}
s, b = call("POST", "/login", headers={"Authorization": "Basic " + base64.b64encode(f"{account['username']}:wrong".encode()).decode()})
check("login (wrong password is refused)", s, b, 401)
s, b = call("POST", "/register", form={"name": "Dup", "username": account["username"], "email": "dup@example.test", "password": "x"})
check("register (duplicate username is refused)", s, b, 409)
s, b = call("GET", "/expenses")
check("protected endpoint without token is refused", s, b, (401, 403))

# --- Expenses
s, b = call("POST", "/expenses", form={"description": "Movie", "amount": "9.99", "category": "Entertainment", "date": "2026-12-01"}, headers=H)
exp_id = check("expenses: add", s, b, 201).get("id")
s, b = call("GET", "/expenses", headers=H)
check("expenses: list", s, b, 200)
s, b = call("GET", f"/expenses/{exp_id}", headers=H)
check("expenses: get one", s, b, 200)
s, b = call("PUT", f"/expenses/{exp_id}", form={"description": "Shopping", "amount": "15", "category": "Groceries", "date": "2026-12-02"}, headers=H)
check("expenses: edit", s, b, 200)
s, b = call("POST", "/expenses", form={"description": "Hack", "amount": "1", "category": "X", "date": "2026-12-01"}, headers=H)
check("expenses: invalid choice is refused", s, b, 400)

# --- Income (salaries)
s, b = call("POST", "/salaries", form={"name": "Test salary", "amount": "1500"}, headers=H)
sal_id = check("income: add", s, b, 201).get("id")
s, b = call("GET", "/salaries", headers=H)
check("income: list", s, b, 200)
s, b = call("GET", f"/salaries/{sal_id}", headers=H)
check("income: get one", s, b, 200)
s, b = call("PUT", f"/salaries/{sal_id}", form={"name": "Test salary edited", "amount": "1600"}, headers=H)
check("income: edit", s, b, 200)

# --- Saving goals
s, b = call("POST", "/saving_goals", js={"description": "Holiday", "amount": "300", "category": "Travel", "status": "ongoing"}, headers=H)
goal_id = check("saving goals: add", s, b, 201).get("id")
s, b = call("GET", "/saving_goals", headers=H)
check("saving goals: list", s, b, 200)
s, b = call("GET", f"/saving_goals/{goal_id}", headers=H)
check("saving goals: get one", s, b, 200)
s, b = call("PUT", f"/saving_goals/{goal_id}", js={"description": "Holiday", "amount": "350", "category": "Travel", "status": "completed"}, headers=H)
check("saving goals: edit", s, b, 200)

# --- Budgets
s, b = call("POST", "/budgets", js={"category": "Groceries", "monthly_limit": "200"}, headers=H)
bud_id = check("budgets: add", s, b, 201).get("id")
s, b = call("GET", "/budgets", headers=H)
check("budgets: list", s, b, 200)
s, b = call("PUT", f"/budgets/{bud_id}", js={"category": "Groceries", "monthly_limit": "250"}, headers=H)
check("budgets: edit", s, b, 200)

# --- Summaries, charts, forecast
for path in ["/account_balance", "/expenses/summary", "/expenses/monthly", "/expenses/monthly-category", "/predict-next-month"]:
    s, b = call("GET", path, headers=H)
    check(f"report: {path}", s, b, 200)

# --- Deletes (clean up what this test made)
for name, path in [("budgets", f"/budgets/{bud_id}"), ("saving goals", f"/saving_goals/{goal_id}"),
                   ("income", f"/salaries/{sal_id}"), ("expenses", f"/expenses/{exp_id}")]:
    s, b = call("DELETE", path, headers=H)
    check(f"{name}: delete", s, b, (200, 204))

# --- Password reset (token put straight into the database instead of emailed)
s, b = call("POST", "/forgot-password", js={"email": "nobody-" + secrets.token_hex(4) + "@example.test"})
check("forgot-password: unknown email is refused (no email sent)", s, b, (400, 404))
reset_token = secrets.token_urlsafe(24)
cur = pyodbc.connect(db.conn_str, autocommit=True).cursor()
email = cur.execute("SELECT email FROM logins WHERE username = ?", (account["username"],)).fetchone()[0]
cur.execute("INSERT INTO password_resets (email, token, expires_at, created_at) VALUES (?, ?, ?, ?)",
            (email, reset_token, datetime.utcnow() + timedelta(hours=1), datetime.utcnow()))
s, b = call("POST", "/reset-password", js={"token": reset_token, "password": account["password"]})
check("reset-password: valid token", s, b, 200)
s, b = call("POST", "/reset-password", js={"token": reset_token, "password": "x"})
check("reset-password: used token is refused", s, b, 400)
s, b = call("POST", "/login", headers={"Authorization": "Basic " + basic})
token = check("login after password reset", s, b, 200).get("token")
H = {"x-access-token": token}

# --- Google login endpoint (creates/finds a user by email)
s, b = call("POST", "/google-login", js={"email": "google-tester@example.test", "name": "Google Tester"})
check("google-login", s, b, 200)

# --- Logout, then the token must stop working
s, b = call("POST", "/logout", headers=H)
check("logout", s, b, 200)
s, b = call("GET", "/expenses", headers=H)
check("token refused after logout", s, b, (401, 403))

cur.execute("DELETE FROM logins WHERE email = ?", ("google-tester@example.test",))  # user made by google-login test

width = max(len(r[1]) for r in results)
for ok, name, status, body in results:
    print(f"{'PASS' if ok else 'FAIL'}  {name.ljust(width)}  {status}  {'' if ok else body}")
print(f"\n{sum(r[0] for r in results)} / {len(results)} passed")
