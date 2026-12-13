from contextlib import closing
from decimal import Decimal, InvalidOperation
from uuid import uuid4

from flask import jsonify, request

from decorators import login_required
from globals import conn_str
import pyodbc

from .saving_Goals import saving_bp


def ensure_contribution_table(cursor):
    cursor.execute("""
        IF OBJECT_ID(N'saving_contributions', N'U') IS NULL
        CREATE TABLE saving_contributions (
            id VARCHAR(36) PRIMARY KEY,
            goal_id VARCHAR(36) NOT NULL REFERENCES saving_goals(id) ON DELETE CASCADE,
            amount DECIMAL(12,2) NOT NULL CHECK (amount > 0),
            date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        IF NOT EXISTS (SELECT 1 FROM sys.indexes
                       WHERE name = N'IX_saving_contributions_goal'
                         AND object_id = OBJECT_ID(N'saving_contributions'))
        CREATE INDEX IX_saving_contributions_goal ON saving_contributions(goal_id);
    """)


@saving_bp.route("/api/v1.0/saving_goals/<goal_id>/contributions", methods=["GET", "POST"])
@login_required
def goal_contributions(goal_id, username):
    if request.method == "POST":
        data = request.get_json(silent=True)
        try:
            amount = Decimal(str(data["amount"]))
            if not amount.is_finite() or amount < Decimal("0.01") or amount >= 10**10 or amount != amount.quantize(Decimal("0.01")):
                raise ValueError
        except (InvalidOperation, KeyError, TypeError, ValueError):
            return jsonify(error="Enter a positive amount with no more than two decimal places."), 400

    with closing(pyodbc.connect(conn_str, autocommit=True)) as connection:
        cursor = connection.cursor()
        if request.method == "POST":
            new_id = str(uuid4())
            cursor.execute(
                "INSERT INTO saving_contributions (id, goal_id, amount) "
                "SELECT ?, id, ? FROM saving_goals WHERE id = ? AND username = ?",
                new_id, amount, goal_id, username,
            )
            if cursor.rowcount != 1:
                return jsonify(error="Saving goal not found."), 404
            return jsonify(id=new_id), 201

        if not cursor.execute("SELECT 1 FROM saving_goals WHERE id = ? AND username = ?", goal_id, username).fetchone():
            return jsonify(error="Saving goal not found."), 404
        rows = cursor.execute("""
            SELECT c.id, c.amount, c.date FROM saving_contributions c
            JOIN saving_goals g ON g.id = c.goal_id
            WHERE g.id = ? AND g.username = ? ORDER BY c.date DESC, c.id
        """, goal_id, username).fetchall()
        return jsonify([{"id": row.id, "amount": str(row.amount), "date": row.date.isoformat()} for row in rows])


@saving_bp.route("/api/v1.0/saving_goals/<goal_id>/contributions/<entry_id>", methods=["DELETE"])
@login_required
def delete_contribution(goal_id, entry_id, username):
    with closing(pyodbc.connect(conn_str, autocommit=True)) as connection:
        cursor = connection.cursor()
        cursor.execute("""
            DELETE c FROM saving_contributions c JOIN saving_goals g ON g.id = c.goal_id
            WHERE c.id = ? AND g.id = ? AND g.username = ?
        """, entry_id, goal_id, username)
        if cursor.rowcount != 1:
            return jsonify(error="Contribution not found."), 404
    return "", 204
