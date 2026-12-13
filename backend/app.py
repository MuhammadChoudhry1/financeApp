from contextlib import closing
import os
import secrets

from flask import Flask, request
from flask_cors import CORS
from globals import conn 

from blueprints.salaries.salaries import salaries_bp
from blueprints.expenses.expenses import expense_bp
from blueprints.saving_goals.saving_Goals import saving_bp
from blueprints.auth.auth import auth_bp
from blueprints.graphs.graphs_expenses import expense_graph_bp
from blueprints.totalsalaries.totalsalaries import totals_bp
from blueprints.budget.budget import budget_bp
from blueprints.saving_goals.contributions import ensure_contribution_table
from blueprints.ledger_files import files_bp

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})

app.config['SECRET_KEY'] = os.environ.get('FINANCE_SECRET_KEY') or secrets.token_urlsafe(32)

@app.before_request
def log_request_info():
    print(f"{request.method} {request.path}")

with closing(conn.cursor()) as schema_cursor:
    ensure_contribution_table(schema_cursor)
app.register_blueprint(auth_bp)
app.register_blueprint(expense_bp)
app.register_blueprint(salaries_bp)
app.register_blueprint(saving_bp)
app.register_blueprint(expense_graph_bp)
app.register_blueprint(totals_bp)
app.register_blueprint(budget_bp)
app.register_blueprint(files_bp)

if __name__ == '__main__':
    print("Starting Flask application...")
    app.run(host='0.0.0.0', port=5000, debug=True)
