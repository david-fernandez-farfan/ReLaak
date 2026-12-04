"""Validate the static Community Board dataset with the Python standard library."""

import json
import re
import sys
from datetime import date, datetime
from pathlib import Path
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

CATEGORIES = {"repair", "furniture", "swap", "university", "donation", "upcycling", "community", "education"}
ITEMS = {"kitchenware", "books", "home-decor", "electronics", "textiles", "furniture", "other"}
WEEKDAYS = {"MO", "TU", "WE", "TH", "FR", "SA", "SU"}
LOCAL_ZONE = "Europe/Amsterdam"


def valid_date(value):
    return isinstance(value, str) and date.fromisoformat(value).isoformat() == value


def valid_url(value):
    if not isinstance(value, str) or re.search(r"\s", value):
        return False
    parts = urlsplit(value)
    return parts.scheme in {"http", "https"} and bool(parts.hostname) and parts.username is None


def timestamp(value):
    if not isinstance(value, str) or not re.fullmatch(
        r"\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)", value
    ):
        raise ValueError("use ISO 8601 timestamps with an explicit offset")
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def require(condition, message):
    if not condition:
        raise ValueError(message)


def validate_event(event, ids):
    identifier = event.get("id")
    require(isinstance(identifier, str) and re.fullmatch(r"[a-z0-9][a-z0-9-]*", identifier), "invalid id")
    require(identifier not in ids, "duplicate id")
    ids.add(identifier)
    for key in ("title", "description", "organiser", "sourceTitle", "city"):
        require(isinstance(event.get(key), str) and event[key].strip(), f"missing {key}")
    require(event.get("category") in CATEGORIES, "invalid category")
    require(event.get("publicationStatus") in {"published", "cancelled"}, "invalid publicationStatus; keep drafts outside the public file")
    verification = event.get("verificationStatus")
    require(verification in {"verified", "partial", "unverified"}, "invalid verificationStatus")
    checked = event.get("lastVerified")
    require((checked is None and verification != "verified") or valid_date(checked), "invalid or missing lastVerified")
    if verification != "verified":
        require(event.get("verificationNotes"), "explain what still needs verification")
    require(valid_url(event.get("sourceUrl")), "invalid sourceUrl")
    if event.get("organiserUrl"):
        require(valid_url(event["organiserUrl"]), "invalid organiserUrl")
    require(event.get("timezone") == LOCAL_ZONE, f"timezone must be {LOCAL_ZONE}")
    require(type(event.get("allDay", False)) is bool, "allDay must be boolean")
    schedule = event.get("scheduleType")
    require(schedule in {"single", "recurring", "undated"}, "invalid scheduleType")
    if schedule == "single":
        start = timestamp(event.get("startDateTime"))
        raw_end = event.get("endDateTime")
        end = timestamp(raw_end) if raw_end is not None else None
        require(end is None or end > start, "end must follow start")
        if event.get("allDay"):
            zone = ZoneInfo(LOCAL_ZONE)
            for value in (start, end):
                require(value is None or value.astimezone(zone).time() == datetime.min.time(),
                        "all-day timestamps must be local midnight; end date is exclusive")
    else:
        require(event.get("startDateTime") is None and event.get("endDateTime") is None,
                "only a single event can have timestamps")
    recurrence = event.get("recurrence")
    if schedule == "recurring":
        require(isinstance(recurrence, dict) and recurrence.get("scheduleNotes"), "recurrence needs scheduleNotes")
        require(recurrence.get("frequency") in {"weekly", "monthly", "other"}, "invalid recurrence frequency")
        days = recurrence.get("weekdays", [])
        require(isinstance(days, list) and set(days) <= WEEKDAYS, "invalid recurrence weekdays")
        for key in ("localStart", "localEnd"):
            if recurrence.get(key) is not None:
                require(re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", recurrence[key]), f"invalid {key}")
        if recurrence.get("localStart") and recurrence.get("localEnd"):
            require(recurrence["localEnd"] > recurrence["localStart"], "recurrence end must follow start")
        for key in ("startDate", "endDate"):
            if recurrence.get(key) is not None:
                require(valid_date(recurrence[key]), f"invalid {key}")
        if recurrence.get("startDate") and recurrence.get("endDate"):
            require(recurrence["endDate"] >= recurrence["startDate"], "invalid recurrence date range")
        exclusions = recurrence.get("excludedDates", [])
        require(isinstance(exclusions, list) and all(valid_date(day) for day in exclusions), "invalid excludedDates")
    else:
        require(recurrence is None, "only recurring activities can contain recurrence")
    lat, lng = event.get("latitude"), event.get("longitude")
    require((lat is None and lng is None) or
            (type(lat) in (float, int) and type(lng) in (float, int) and -90 <= lat <= 90 and -180 <= lng <= 180),
            "coordinates must be a valid pair")
    registration = event.get("registration", {})
    require(isinstance(registration, dict), "registration must be an object")
    required = registration.get("required")
    require(required is None or type(required) is bool, "registration.required must be true, false or null")
    url = registration.get("url")
    require(url is None or valid_url(url), "invalid registration URL")
    require(required is not True or url or registration.get("notes"), "explain how to register")
    cost = event.get("cost", {})
    require(isinstance(cost, dict) and cost.get("type") in {"free", "contribution", "paid", "unknown"}, "invalid cost type")
    amount = cost.get("amount")
    require(amount is None or (type(amount) in (int, float) and amount >= 0 and cost["type"] == "paid"),
            "only a paid event can specify a nonnegative amount")
    for action in event.get("opportunities", []):
        require(action.get("type") in {"donate", "receive", "repair", "exchange", "learn"}, "invalid opportunity type")
        items = action.get("items")
        require(isinstance(items, list) and set(items) <= ITEMS, "invalid opportunity items")


def main():
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "data/events.json"
    try:
        with path.open(encoding="utf-8") as file:
            data = json.load(file, parse_constant=lambda value: require(False, f"invalid JSON number {value}"))
        require(type(data["schemaVersion"]) is int and data["schemaVersion"] == 1, "unsupported schemaVersion")
        require(valid_date(data.get("lastUpdated")), "invalid lastUpdated")
        require(isinstance(data["events"], list), "events must be an array")
    except (OSError, ValueError, TypeError, KeyError) as error:
        print(f"{path}: {error}", file=sys.stderr)
        return 1
    ids, errors = set(), []
    for index, event in enumerate(data["events"], 1):
        try:
            validate_event(event, ids)
        except (ValueError, TypeError, AttributeError) as error:
            errors.append(f"Event {index} ({event.get('id', '?') if isinstance(event, dict) else '?'}): {error}")
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    print(f"Validated {len(data['events'])} event records.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
