from contextlib import closing

from flask import Blueprint, current_app, jsonify
from flask_cors import CORS

from decorators import login_required
from globals import conn


totals_bp = Blueprint("totals_bp", __name__)
CORS(totals_bp)


@totals_bp.get("/api/v1.0/account_balance")
@login_required
def get_total_balance(username):
    try:
        with closing(conn.cursor()) as cursor:
            income, expenses, saved = cursor.execute("""
                SELECT COALESCE((SELECT SUM(amount) FROM salaries WHERE username = ?), 0),
                       COALESCE((SELECT SUM(amount) FROM expenses WHERE username = ?), 0),
                       COALESCE((SELECT SUM(c.amount) FROM saving_contributions c
                                 JOIN saving_goals g ON g.id = c.goal_id WHERE g.username = ?), 0)
            """, username, username, username).fetchone()
        return jsonify(
            account_balance=round(income - expenses - saved, 2),
            total_income=round(income, 2),
            total_expenses=round(expenses, 2),
            total_savings=round(saved, 2),
        )
    except Exception:
        current_app.logger.exception("Could not load account balance")
        return jsonify(error="Could not load the account balance."), 500
