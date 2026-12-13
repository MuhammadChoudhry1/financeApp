# FinanceApp

FinanceApp is a personal finance tracker that runs on your own computer. Use it to log income and expenses, see what’s left in your monthly budgets, and track how much you’ve actually put towards each saving goal.

![FinanceApp overview with sample income, expenses and spending charts](docs/screenshots/overview.png)

## What you can do

- **Track spending and income.** Add, edit, or delete entries and use search and filters to find them later. The expense form suggests a category when a description matches patterns in your past entries.
- **Set monthly budgets and saving goals.** Budget cards show what you’ve spent and flag categories that are over budget. Saving goals record individual contributions and show the amount still to save.
- **Review a month.** See how income and spending changed from the previous month and which categories drove the difference. The next-month cash-flow estimate uses the median income and expenses from up to 12 completed months. It needs at least three completed months with transactions.
- **Import bank statements.** Upload a PDF with selectable text, check the dates and amounts, assign categories, and exclude any rows you don’t want to import. The preview flags duplicates. The ledger is in USD and asks you for a conversion rate for statements in another currency.
- **Download or back up your data.** Download income and expenses as a PDF report. The separate JSON backup includes budgets, saving goals, and contributions and can be restored through Data tools.

![FinanceApp analytics with spending charts and a cash-flow forecast](docs/screenshots/analytics.png)

<details>
<summary>See Data tools on a phone-sized screen</summary>

<img src="docs/screenshots/mobile-data-tools.png" alt="FinanceApp mobile Data tools with PDF and backup actions" width="340">

</details>

The screenshots show the app running with sample transactions.

## Run it locally on Windows

You’ll need Git, Python 3.13, Node.js and npm, SQL Server Express, and Microsoft ODBC Driver 17 for SQL Server. The default database connection uses the `SQLEXPRESS` instance on this PC and your Windows login.

Clone the repo and start the Flask API in PowerShell.

```powershell
git clone https://github.com/MuhammadChoudhry1/financeApp.git
cd financeApp\backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe setup_local_db.py --no-sample-data
.\.venv\Scripts\python.exe app.py
```

Keep that terminal open. Open a second terminal in the repository and start the Expo web app.

```powershell
cd frontend
npm.cmd ci
npm.cmd run web -- --port 8081
```

Open [FinanceApp on localhost](http://localhost:8081), choose **Create account**, and add a few income and expense entries. The API runs at `http://localhost:5000`. Data lives in the local SQL Server database between sessions.

### Configuration

For a different SQL Server instance, set `FINANCE_DB_SERVER` before running setup or starting the API. You can also set `FINANCE_DB_NAME`, `FINANCE_DB_DRIVER`, and, for SQL authentication, `FINANCE_DB_USER` and `FINANCE_DB_PASSWORD`. The defaults are `localhost\SQLEXPRESS`, `FinanceDB`, and `ODBC Driver 17 for SQL Server`.

Password reset email is optional. It uses `FINANCE_SMTP_USER` and `FINANCE_SMTP_PASSWORD` for Gmail SMTP and `FINANCE_APP_URL` for the link back to the app. Set `FINANCE_SECRET_KEY` if you want sign-in tokens to stay valid across backend restarts.

## Run the focused tests

Run this from the `backend` folder.

```powershell
.\.venv\Scripts\python.exe -m unittest test_cash_flow_forecast test_expense_category_model test_statement_pdf
```
