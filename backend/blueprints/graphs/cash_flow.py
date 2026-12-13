from dataclasses import dataclass
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from statistics import median


HISTORY_MONTHS = 12
MIN_HISTORY_MONTHS = 3
CENT = Decimal("0.01")
ZERO = Decimal("0.00")


def shift_month(month, offset):
    year, index = divmod(month.year * 12 + month.month - 1 + offset, 12)
    return date(year, index + 1, 1)


@dataclass(frozen=True)
class MonthlyCashFlow:
    month: date
    income: Decimal = ZERO
    expenses: Decimal = ZERO
    income_count: int = 0
    expense_count: int = 0

    @property
    def recorded(self):
        return self.income_count + self.expense_count > 0

    @property
    def net(self):
        return self.income - self.expenses

    def as_record(self):
        return {
            "month": self.month.strftime("%Y-%m"),
            "income": str(self.income),
            "expenses": str(self.expenses),
            "net": str(self.net),
            "income_count": self.income_count,
            "expense_count": self.expense_count,
        }


def estimate(months):
    if len(months) < MIN_HISTORY_MONTHS:
        return None, None

    income = None
    if any(month.income_count for month in months):
        income = median([month.income for month in months]).quantize(CENT, rounding=ROUND_HALF_UP)
    expenses = None
    if any(month.expense_count for month in months):
        expenses = median([month.expenses for month in months]).quantize(CENT, rounding=ROUND_HALF_UP)
    return income, expenses


def build_forecast(current_month, monthly_rows):
    records = {row.month: row for row in monthly_rows}
    history = []
    for offset in range(-HISTORY_MONTHS, 0):
        month = shift_month(current_month, offset)
        history.append(records.get(month, MonthlyCashFlow(month)))

    recorded = [month for month in history if month.recorded]
    income, expenses = estimate(recorded)
    net = income - expenses if income is not None and expenses is not None else None

    # Fit each historical estimate using only months that came before it.
    errors = []
    for index in range(MIN_HISTORY_MONTHS, len(recorded)):
        earlier_income, earlier_expenses = estimate(recorded[:index])
        if earlier_income is not None and earlier_expenses is not None:
            estimated_net = earlier_income - earlier_expenses
            errors.append(abs(estimated_net - recorded[index].net))

    backtest = None
    if errors:
        average_error = (sum(errors) / len(errors)).quantize(CENT, rounding=ROUND_HALF_UP)
        backtest = {"average_error": str(average_error), "months_checked": len(errors)}

    return {
        "target_month": shift_month(current_month, 1).strftime("%Y-%m"),
        "months_required": MIN_HISTORY_MONTHS,
        "months_used": len(recorded),
        "history": [month.as_record() for month in history],
        "current_month": records.get(current_month, MonthlyCashFlow(current_month)).as_record(),
        "estimated_income": str(income) if income is not None else None,
        "estimated_expenses": str(expenses) if expenses is not None else None,
        "estimated_net": str(net) if net is not None else None,
        "backtest": backtest,
    }
