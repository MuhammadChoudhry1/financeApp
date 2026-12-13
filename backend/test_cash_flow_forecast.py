import unittest
from datetime import date
from decimal import Decimal

from blueprints.graphs.cash_flow import MonthlyCashFlow, build_forecast


def record(month, income, expenses, income_count=1, expense_count=1):
    return MonthlyCashFlow(
        date(2026, month, 1), Decimal(income), Decimal(expenses), income_count, expense_count
    )


class CashFlowForecastTests(unittest.TestCase):
    current_month = date(2026, 12, 1)

    def test_uses_medians_of_completed_months_and_keeps_current_month_separate(self):
        report = build_forecast(self.current_month, [
            record(6, "2200", "600"),
            record(7, "2500", "700"),
            record(9, "2500", "800"),
            record(10, "100000000", "2000"),
            record(11, "2600", "750"),
            record(12, "750000000", "100000000", income_count=3, expense_count=2),
        ])

        self.assertEqual(report["target_month"], "2027-01")
        self.assertEqual(len(report["history"]), 12)
        self.assertEqual(report["history"][0]["month"], "2025-12")
        self.assertEqual(report["months_used"], 5)
        self.assertEqual(report["estimated_income"], "2500.00")
        self.assertEqual(report["estimated_expenses"], "750.00")
        self.assertEqual(report["estimated_net"], "1750.00")
        self.assertEqual(report["current_month"]["expenses"], "100000000")
        self.assertEqual(report["current_month"]["income_count"], 3)

    def test_does_not_project_from_only_two_completed_months(self):
        report = build_forecast(self.current_month, [
            record(10, "120", "40"), record(11, "180", "50"), record(12, "200", "100"),
        ])

        self.assertEqual(report["months_used"], 2)
        self.assertIsNone(report["estimated_income"])
        self.assertIsNone(report["estimated_expenses"])
        self.assertIsNone(report["estimated_net"])
        self.assertIsNone(report["backtest"])

    def test_handles_empty_and_one_sided_history(self):
        empty = build_forecast(self.current_month, [])
        self.assertEqual(empty["months_used"], 0)
        self.assertEqual(empty["current_month"]["income_count"], 0)

        report = build_forecast(self.current_month, [
            record(9, "0", "10", income_count=0),
            record(10, "0", "30", income_count=0),
            record(11, "0", "40", income_count=0),
        ])
        self.assertEqual(report["estimated_expenses"], "30.00")
        self.assertIsNone(report["estimated_income"])
        self.assertIsNone(report["estimated_net"])

    def test_keeps_recorded_zero_months_and_rounds_to_cents(self):
        report = build_forecast(self.current_month, [
            record(8, "0.00", "2.00"),
            record(9, "10.00", "2.00"),
            record(10, "10.01", "2.01"),
            record(11, "10.01", "2.01"),
        ])
        self.assertEqual(report["months_used"], 4)
        self.assertEqual(report["estimated_income"], "10.01")
        self.assertEqual(report["estimated_expenses"], "2.01")
        self.assertEqual(report["estimated_net"], "8.00")

    def test_backtest_uses_only_prior_months(self):
        report = build_forecast(self.current_month, [
            record(5, "100", "30"),
            record(6, "120", "40"),
            record(8, "140", "50"),
            record(9, "180", "40"),
            record(10, "210", "60"),
        ])
        self.assertEqual(report["backtest"], {"average_error": "60.00", "months_checked": 2})
