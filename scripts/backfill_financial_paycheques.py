"""Add one-time paycheque entries to a user's financial tracker state.

Run a dry run first:
    python scripts/backfill_financial_paycheques.py --user-id <id> --category <category> \\
        --subcategory <subcategory> --amount <amount> --start-date <YYYY-MM-DD> \\
        --interval-days <days>

Apply the changes only after reviewing the dates:
    python scripts/backfill_financial_paycheques.py --user-id <id> --category <category> \\
        --subcategory <subcategory> --amount <amount> --start-date <YYYY-MM-DD> \\
        --interval-days <days> --apply

The script reads SUPABASE_SERVICE_ROLE_KEY from the environment or root .env,
and reads SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) from the environment,
root .env, or frontend/.env.local.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import uuid
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any, Dict, List, Optional
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from dotenv import dotenv_values, load_dotenv


REPO_ROOT = Path(__file__).resolve().parent.parent
MODULE_ID = "financial-tracker"


def parse_amount(value: str) -> Decimal:
    try:
        amount = Decimal(value)
    except InvalidOperation as error:
        raise argparse.ArgumentTypeError("Amount must be a valid dollar value.") from error
    if not amount.is_finite() or amount <= 0:
        raise argparse.ArgumentTypeError(
            "Amount must be greater than zero with at most two decimals."
        )
    try:
        rounded_amount = amount.quantize(Decimal("0.01"))
    except InvalidOperation as error:
        raise argparse.ArgumentTypeError(
            "Amount must be greater than zero with at most two decimals."
        ) from error
    if amount != rounded_amount:
        raise argparse.ArgumentTypeError(
            "Amount must be greater than zero with at most two decimals."
        )
    return amount


def parse_positive_integer(value: str) -> int:
    try:
        interval = int(value)
    except ValueError as error:
        raise argparse.ArgumentTypeError(
            "Interval must be a whole number greater than zero."
        ) from error
    if interval < 1:
        raise argparse.ArgumentTypeError(
            "Interval must be a whole number greater than zero."
        )
    return interval


def parse_arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--user-id", required=True, help="Supabase auth user UUID to update.")
    parser.add_argument(
        "--type",
        choices=("expense", "revenue"),
        default="revenue",
        help="Transaction type (default: revenue).",
    )
    parser.add_argument("--category", required=True, help="Transaction category.")
    parser.add_argument("--subcategory", required=True, help="Transaction subcategory.")
    parser.add_argument("--amount", required=True, type=parse_amount, help="Amount in dollars.")
    parser.add_argument(
        "--start-date",
        required=True,
        type=date.fromisoformat,
        help="First occurrence date (YYYY-MM-DD).",
    )
    parser.add_argument(
        "--interval-days",
        required=True,
        type=parse_positive_integer,
        help="Number of days between occurrences.",
    )
    parser.add_argument(
        "--through",
        type=date.fromisoformat,
        default=date.today(),
        help="Add scheduled paycheques through this date (default: today, YYYY-MM-DD).",
    )
    parser.add_argument(
        "--recurring-entry-id",
        help="Select the existing matching recurring entry if more than one is found.",
    )
    parser.add_argument(
        "--apply",
        action="store_true",
        help="Write the changes to Supabase. Without this flag, only show a dry run.",
    )
    return parser.parse_args()


def get_supabase_credentials() -> tuple[str, str]:
    load_dotenv(REPO_ROOT / ".env")
    frontend_env = dotenv_values(REPO_ROOT / "frontend" / ".env.local")

    supabase_url = (
        os.getenv("SUPABASE_URL")
        or os.getenv("NEXT_PUBLIC_SUPABASE_URL")
        or frontend_env.get("NEXT_PUBLIC_SUPABASE_URL")
    )
    service_role_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    if not supabase_url or not service_role_key:
        raise ValueError(
            "Set SUPABASE_SERVICE_ROLE_KEY in the environment or root .env. "
            "The Supabase URL can also come from frontend/.env.local."
        )
    return supabase_url.rstrip("/"), service_role_key


def request_supabase(
    supabase_url: str,
    service_role_key: str,
    method: str,
    query: Dict[str, str],
    payload: Optional[Dict[str, Any]] = None,
) -> Any:
    url = f"{supabase_url}/rest/v1/user_module_data?{urlencode(query)}"
    body = json.dumps(payload).encode("utf-8") if payload is not None else None
    request = Request(
        url,
        data=body,
        headers={
            "apikey": service_role_key,
            "Authorization": f"Bearer {service_role_key}",
            "Content-Type": "application/json",
            "Prefer": "return=representation",
        },
        method=method,
    )

    try:
        with urlopen(request, timeout=30) as response:
            response_body = response.read()
    except HTTPError as error:
        details = error.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Supabase request failed ({error.code}): {details}") from error
    except URLError as error:
        raise RuntimeError(f"Could not connect to Supabase: {error.reason}") from error

    return json.loads(response_body) if response_body else None


def ensure_category(
    state: Dict[str, Any], transaction_type: str, category_name: str, subcategory_name: str
) -> str:
    categories = state.setdefault("categories", {})
    if not isinstance(categories, dict):
        raise ValueError("The financial state has an invalid categories value.")

    category_list = categories.setdefault(transaction_type, [])
    if not isinstance(category_list, list):
        raise ValueError(f"The financial state has an invalid {transaction_type} categories value.")

    for index, item in enumerate(category_list):
        name = (
            item
            if isinstance(item, str)
            else item.get("name")
            if isinstance(item, dict)
            else None
        )
        if not isinstance(name, str) or name.casefold() != category_name.casefold():
            continue

        category = {"name": name, "subcategories": ["Other"]} if isinstance(item, str) else item
        subcategories = category.get("subcategories")
        if not isinstance(subcategories, list):
            subcategories = []
            category["subcategories"] = subcategories

        if not any(
            isinstance(subcategory, str) and subcategory.casefold() == "other"
            for subcategory in subcategories
        ):
            subcategories.append("Other")
        if not any(
            isinstance(subcategory, str)
            and subcategory.casefold() == subcategory_name.casefold()
            for subcategory in subcategories
        ):
            subcategories.append(subcategory_name)

        category_list[index] = category
        return name

    category_list.append({"name": category_name, "subcategories": ["Other", subcategory_name]})
    return category_name


def is_matching_recurring_entry(
    entry: Dict[str, Any],
    transaction_type: str,
    category_name: str,
    subcategory_name: str,
    start_date: date,
    interval_days: int,
) -> bool:
    return (
        entry.get("type") == transaction_type
        and isinstance(entry.get("category"), str)
        and entry["category"].casefold() == category_name.casefold()
        and isinstance(entry.get("subcategory"), str)
        and entry["subcategory"].casefold() == subcategory_name.casefold()
        and entry.get("date") == start_date.isoformat()
        and entry.get("repeatInterval") == interval_days
        and entry.get("repeatUnit") == "days"
    )


def is_existing_entry(
    entry: Dict[str, Any],
    occurrence_date: str,
    transaction_type: str,
    category_name: str,
    subcategory_name: str,
    amount_cents: int,
) -> bool:
    return (
        entry.get("type") == transaction_type
        and isinstance(entry.get("category"), str)
        and entry["category"].casefold() == category_name.casefold()
        and isinstance(entry.get("subcategory"), str)
        and entry["subcategory"].casefold() == subcategory_name.casefold()
        and entry.get("amountCents") == amount_cents
        and entry.get("date") == occurrence_date
        and entry.get("repeatInterval") is None
        and entry.get("repeatUnit") is None
    )


def build_paycheque_entries(
    dates: List[date],
    transaction_type: str,
    category_name: str,
    subcategory_name: str,
    amount_cents: int,
    existing_entries: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    existing_dates = {
        entry["date"]
        for entry in existing_entries
        if isinstance(entry.get("date"), str)
        and is_existing_entry(
            entry,
            entry["date"],
            transaction_type,
            category_name,
            subcategory_name,
            amount_cents,
        )
    }
    created_at = datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace(
        "+00:00", "Z"
    )

    return [
        {
            "id": str(uuid.uuid4()),
            "type": transaction_type,
            "amountCents": amount_cents,
            "category": category_name,
            "subcategory": subcategory_name,
            "description": None,
            "date": occurrence_date.isoformat(),
            "repeatInterval": None,
            "repeatUnit": None,
            "endDate": None,
            "createdAt": created_at,
        }
        for occurrence_date in dates
        if occurrence_date.isoformat() not in existing_dates
    ]


def main() -> int:
    args = parse_arguments()
    user_id = str(uuid.UUID(args.user_id))
    if args.through < args.start_date:
        raise ValueError("--through must be on or after --start-date.")
    category_input = args.category.strip()
    subcategory_input = args.subcategory.strip()
    if not category_input or not subcategory_input:
        raise ValueError("--category and --subcategory must not be empty.")
    amount_cents = int(args.amount * 100)

    supabase_url, service_role_key = get_supabase_credentials()
    filters = {
        "select": "state",
        "user_id": f"eq.{user_id}",
        "module_id": f"eq.{MODULE_ID}",
    }
    rows = request_supabase(supabase_url, service_role_key, "GET", filters)
    if not isinstance(rows, list) or len(rows) != 1:
        raise ValueError("Expected exactly one financial tracker state row for this user.")

    state = rows[0].get("state")
    if isinstance(state, str):
        state = json.loads(state)
    if not isinstance(state, dict):
        raise ValueError("The user's financial tracker state is not a JSON object.")

    entries = state.get("entries", [])
    if not isinstance(entries, list) or any(not isinstance(entry, dict) for entry in entries):
        raise ValueError("The financial state has an invalid entries value.")

    category_name = ensure_category(
        state, args.type, category_input, subcategory_input
    )
    dates: List[date] = []
    occurrence_date = args.start_date
    while occurrence_date <= args.through:
        dates.append(occurrence_date)
        occurrence_date += timedelta(days=args.interval_days)

    matching_rules = [
        entry
        for entry in entries
        if is_matching_recurring_entry(
            entry,
            args.type,
            category_name,
            subcategory_input,
            args.start_date,
            args.interval_days,
        )
    ]
    if args.recurring_entry_id:
        matching_rules = [
            entry for entry in matching_rules if entry.get("id") == args.recurring_entry_id
        ]
        if not matching_rules:
            raise ValueError("The specified recurring entry was not found among matching rules.")
    elif len(matching_rules) > 1:
        ids = ", ".join(str(entry.get("id", "<missing id>")) for entry in matching_rules)
        raise ValueError(
            f"Found multiple matching recurring entries ({ids}); pass --recurring-entry-id."
        )

    removed_rule = matching_rules[0] if matching_rules else None
    preserved_entries = [entry for entry in entries if entry is not removed_rule]
    new_entries = build_paycheque_entries(
        dates,
        args.type,
        category_name,
        subcategory_input,
        amount_cents,
        preserved_entries,
    )
    state["entries"] = [*preserved_entries, *new_entries]

    print(f"Paycheque dates through {args.through.isoformat()}: {len(dates)}")
    if removed_rule:
        print(f"Recurring rule to replace: {removed_rule.get('id', '<missing id>')}")
    print(f"New one-time entries: {len(new_entries)}")
    for entry in new_entries:
        print(
            f"  {entry['date']}  ${amount_cents / 100:.2f}  "
            f"{category_name} / {subcategory_input}"
        )

    if not args.apply:
        print("Dry run only. Re-run with --apply to write these changes.")
        return 0

    result = request_supabase(
        supabase_url,
        service_role_key,
        "PATCH",
        filters,
        {
            "state": state,
            "updated_at": datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace(
                "+00:00", "Z"
            ),
        },
    )
    if not isinstance(result, list) or len(result) != 1:
        raise RuntimeError("Supabase did not confirm updating the financial tracker row.")

    print("Paycheque entries saved.")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (ValueError, RuntimeError) as error:
        print(f"Error: {error}", file=sys.stderr)
        raise SystemExit(1) from error
