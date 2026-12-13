import os

import pyodbc

# Database settings come from environment variables. The defaults use the local
# SQL Server Express instance with Windows authentication (no password needed).
# To use SQL Server logins instead, set FINANCE_DB_USER and FINANCE_DB_PASSWORD.
SERVER = os.environ.get('FINANCE_DB_SERVER', r'localhost\SQLEXPRESS')
DATABASE = os.environ.get('FINANCE_DB_NAME', 'FinanceDB')
USERNAME = os.environ.get('FINANCE_DB_USER', '')
PASSWORD = os.environ.get('FINANCE_DB_PASSWORD', '')
DRIVER = os.environ.get('FINANCE_DB_DRIVER', 'ODBC Driver 17 for SQL Server')

auth = f'UID={USERNAME};PWD={PASSWORD}' if USERNAME else 'Trusted_Connection=yes'
conn_str = f'DRIVER={{{DRIVER}}};SERVER={SERVER};DATABASE={DATABASE};{auth}'

conn = pyodbc.connect(conn_str, autocommit=True)
cursor = conn.cursor()
