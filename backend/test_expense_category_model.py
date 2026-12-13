import unittest

from blueprints.expenses.category_model import suggest_category


EXAMPLES = [
    ("Harbor coffee latte", "Dining"),
    ("Harbor coffee lunch", "Dining"),
    ("City rail commuter pass", "Transport"),
    ("City rail weekend pass", "Transport"),
    ("Weekly groceries shop", "Groceries"),
    ("Weekly groceries basket", "Groceries"),
]


class ExpenseCategoryModelTests(unittest.TestCase):
    def test_suggests_categories_for_new_descriptions(self):
        for description, category in [
            ("harbor coffee meeting", "Dining"),
            ("city rail commuter renewal", "Transport"),
            ("weekly groceries order", "Groceries"),
        ]:
            with self.subTest(description=description):
                self.assertEqual(suggest_category(description, EXAMPLES), {"category": category})

    def test_abstains_for_sparse_or_unrelated_history(self):
        self.assertIsNone(suggest_category("Harbor coffee", EXAMPLES[:1])["category"])
        self.assertEqual(suggest_category("Bike repair equipment", EXAMPLES), {"category": None, "reason": "no_match"})

    def test_abstains_for_conflicting_labels(self):
        conflicting = [("Harbor coffee latte", "Groceries")] + EXAMPLES
        self.assertEqual(suggest_category("Harbor coffee latte", conflicting), {"category": None, "reason": "ambiguous"})

    def test_uses_corrected_labels_on_the_next_prediction(self):
        corrected = [(text, "Food" if text.startswith("Harbor") else label) for text, label in EXAMPLES]
        corrected.append(("Harbor coffee meeting", "Food"))
        self.assertEqual(suggest_category("Harbor coffee pickup", corrected), {"category": "Food"})
