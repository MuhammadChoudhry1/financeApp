from flask import Blueprint, current_app, jsonify, make_response, request
from globals import cursor, conn
from datetime import date, datetime, timedelta
from decorators import jwt_required
from .cash_flow import HISTORY_MONTHS, MonthlyCashFlow, build_forecast, shift_month

expense_graph_bp = Blueprint('expense_graph_bp', __name__)


def read_monthly_records(report_cursor, username, start, end):
    report_cursor.execute("""
        WITH ledger AS (
            SELECT date, amount, 1 AS income_entry
            FROM salaries
            WHERE username = ? AND date >= ? AND date < ?
            UNION ALL
            SELECT date, amount, 0 AS income_entry
            FROM expenses
            WHERE username = ? AND date >= ? AND date < ?
        )
        SELECT DATEFROMPARTS(YEAR(date), MONTH(date), 1),
               SUM(CASE WHEN income_entry = 1 THEN amount ELSE 0 END),
               SUM(CASE WHEN income_entry = 0 THEN amount ELSE 0 END),
               SUM(CAST(income_entry AS BIGINT)),
               SUM(CAST(1 - income_entry AS BIGINT))
        FROM ledger
        GROUP BY YEAR(date), MONTH(date)
    """, (username, start, end, username, start, end))
    return {row[0]: MonthlyCashFlow(*row) for row in report_cursor.fetchall()}


@expense_graph_bp.get("/api/v1.0/monthly-review")
@jwt_required
def monthly_review(username):
    current = date.today().replace(day=1)
    available = [shift_month(current, -offset).strftime("%Y-%m") for offset in range(1, HISTORY_MONTHS + 1)]
    chosen = request.args.get("month", available[0])
    if chosen not in available:
        return jsonify(error="Choose one of the last 12 completed months."), 400
    month = date.fromisoformat(chosen + "-01")
    previous = shift_month(month, -1)
    end = shift_month(month, 1)
    # A projection for this month used completed records available the month before.
    start = shift_month(previous, -HISTORY_MONTHS)
    report_cursor = conn.cursor()
    try:
        rows = read_monthly_records(report_cursor, username, start, end)
        actual = rows.get(month, MonthlyCashFlow(month))
        prior = rows.get(previous, MonthlyCashFlow(previous))
        replay = build_forecast(previous, rows.values())
        category_rows = report_cursor.execute("""
            SELECT COALESCE(NULLIF(category, ''), 'Uncategorized'),
                   SUM(CASE WHEN date >= ? THEN amount ELSE 0 END),
                   SUM(CASE WHEN date < ? THEN amount ELSE 0 END)
            FROM expenses WHERE username = ? AND date >= ? AND date < ?
            GROUP BY COALESCE(NULLIF(category, ''), 'Uncategorized')
        """, month, month, username, previous, end).fetchall()
        changes = sorted(category_rows, key=lambda row: abs(row[1] - row[2]), reverse=True)
        return jsonify(
            month=chosen, available=available, actual=actual.as_record(), previous=prior.as_record(),
            forecast=replay["estimated_net"], forecast_months=replay["months_used"],
            categories=[{"category": name, "amount": str(amount), "previous": str(prior_amount),
                         "change": str(amount - prior_amount)} for name, amount, prior_amount in changes],
        )
    except Exception:
        current_app.logger.exception("Could not load monthly review")
        return jsonify(error="Could not load the monthly review."), 500
    finally:
        report_cursor.close()


@expense_graph_bp.route("/api/v1.0/cash-flow-forecast", methods=["GET"])
@expense_graph_bp.route("/api/v1.0/predict-next-month", methods=["GET"])
@jwt_required
def cash_flow_forecast(username):
    today = date.today()
    current_month = today.replace(day=1)
    start = shift_month(current_month, -HISTORY_MONTHS)
    end = today + timedelta(days=1)
    report_cursor = None

    try:
        report_cursor = conn.cursor()
        rows = read_monthly_records(report_cursor, username, start, end)
        report = build_forecast(current_month, rows.values())
    except Exception:
        current_app.logger.exception("Could not generate cash flow forecast")
        return jsonify({"error": "Could not generate cash flow forecast."}), 500
    finally:
        if report_cursor is not None:
            report_cursor.close()

    if request.path.endswith("/predict-next-month"):
        # Older clients can still read the estimate using the original response keys.
        report["prediction"] = float(report["estimated_net"]) if report["estimated_net"] is not None else None
        report["details"] = {
            "income": float(report["estimated_income"]) if report["estimated_income"] is not None else None,
            "expense": float(report["estimated_expenses"]) if report["estimated_expenses"] is not None else None,
            "savings": 0,
        }
        report["message"] = "Next month cash flow estimate" if report["estimated_net"] is not None else "Not enough recorded history for a cash flow estimate"

    return jsonify(report)

def parse_date(date_input):
    """Helper function to handle both string and datetime dates"""
    if isinstance(date_input, datetime):
        return date_input
    try:
        return datetime.strptime(date_input, '%Y-%m-%d')
    except (TypeError, ValueError):
        return None

@expense_graph_bp.route("/api/v1.0/expenses/summary", methods=["GET"])
@jwt_required
def expense_summary(username):
    """GET: Return total amount spent per category for the logged-in user"""
    try:
        cursor.execute("SELECT category, amount FROM expenses WHERE username = ?", (username,))
        expenses = cursor.fetchall()
        
        if not expenses:
            return make_response(jsonify({"error": "No expenses found"}), 404)
        
        summary = {}
        for category, amount in expenses:
            if not category:
                continue
            if category not in summary:
                summary[category] = 0.0
            try:
                summary[category] += float(amount)
            except (TypeError, ValueError):
                continue
                
        return make_response(jsonify(summary), 200)
        
    except Exception as e:
        return make_response(jsonify({"error": str(e)}), 500)

@expense_graph_bp.route("/api/v1.0/expenses/monthly", methods=["GET"])
@jwt_required
def monthly_summary(username):
    """GET: Return total expenses per month (format: YYYY-MM) for the logged-in user"""
    try:
        cursor.execute("SELECT date, amount FROM expenses WHERE username = ? ORDER BY date", (username,))
        expenses = cursor.fetchall()
        
        if not expenses:
            return make_response(jsonify({"error": "No expenses found"}), 404)
        
        monthly_data = {}
        for date_value, amount in expenses:
            date_obj = parse_date(date_value)
            if not date_obj:
                continue
                
            month_key = date_obj.strftime('%Y-%m')
            
            try:
                amount_float = float(amount)
            except (TypeError, ValueError):
                continue
                
            if month_key not in monthly_data:
                monthly_data[month_key] = 0.0
            monthly_data[month_key] += amount_float
        
        result = [{"month": month, "amount": total} 
                 for month, total in sorted(monthly_data.items())]
        
        return make_response(jsonify(result), 200)
        
    except Exception as e:
        return make_response(jsonify({"error": str(e)}), 500)
    
@expense_graph_bp.route("/api/v1.0/expenses/monthly-category", methods=["GET"])
@jwt_required
def monthly_category_summary(username):
    """GET: Return total expenses per category per month (format: YYYY-MM) for the logged-in user"""
    try:
        cursor.execute("SELECT date, category, amount FROM expenses WHERE username = ? ORDER BY date", (username,))
        rows = cursor.fetchall()
        
        if not rows:
            return make_response(jsonify({"error": "No expenses found"}), 404)
        
        monthly_category_data = {}
        
        for date_value, category, amount in rows:
            date_obj = parse_date(date_value)
            if not date_obj or not category:
                continue
            
            month_key = date_obj.strftime('%Y-%m')
            key = (month_key, category)

            try:
                amount_float = float(amount)
            except (TypeError, ValueError):
                continue

            if key not in monthly_category_data:
                monthly_category_data[key] = 0.0
            monthly_category_data[key] += amount_float
        
        result = [
            {"month": month, "category": category, "total": total}
            for (month, category), total in sorted(monthly_category_data.items())
        ]
        
        return make_response(jsonify(result), 200)
    
    except Exception as e:
        return make_response(jsonify({"error": str(e)}), 500)
