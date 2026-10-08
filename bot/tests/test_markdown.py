from handlers.error_handler import md


def test_md_escapes_legacy_markdown_specials():
    # Regression: transaction type 'add_fund' (and other DB/user strings
    # containing '_') crashed the wallet screen with Telegram's
    # "Can't parse entities: can't find end of the entity" error.
    assert md("add_fund") == "add\\_fund"
    assert md("order_payment") == "order\\_payment"
    assert md("user*name[x]") == "user\\*name\\[x]"
    assert md("back`tick") == "back\\`tick"


def test_md_passes_safe_values_through():
    assert md("Instagram Followers") == "Instagram Followers"
    assert md(12345) == "12345"
    assert md("USD") == "USD"
    assert md(None) == "None"


def test_md_returns_string_for_any_input():
    assert isinstance(md(3.14), str)
