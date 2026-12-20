"""Official daily figures for Tarbela and Mangla from the Sindh Irrigation Department.

The department's public site (irrigation.sindh.gov.pk/Flows) draws its tables
from a JSON feed at api.hicsindh.pk. Two endpoints cover the two dams, each
with every day from the start of the previous month to the latest entry:

  Flows/Reservoirs/Month/1   Tarbela level, inflow, outflow (from IRSA)
  Flows/Tributry/Month/1     Mangla level, inflow, outflow (from the Punjab
                             Irrigation Department; inflows unrounded)

These are the same WAPDA/IRSA figures the news stories carry: checked against
13 shared days per dam in Nov-Dec 2026, levels matched to the hundredth of a
foot every day and Mangla inflows within 1% (the news rounds to 100).

Values are entered by hand, so the feed has its own typos (Tarbela inflow
246,000 for 24,600 on 2026-11-11). spikes() quarantines an inflow that is
several times its own neighbours, before the usual validation runs.
"""
from __future__ import annotations

import json
import statistics
from datetime import date, timedelta

BASE = "https://api.hicsindh.pk/public/Flows"
FEEDS = {"tarbela": ("Reservoirs/Month/1", "tarbela"), "mangla": ("Tributry/Month/1", "mangla")}
SOURCE = "hicsindh"
PAGE = "https://irrigation.sindh.gov.pk/Flows/Pakistan"
TIMEOUT_S = 60          # the department's servers can be slow
SPIKE_RATIO = 4.0       # an inflow 4x (or a quarter of) its neighbours' median is a typo
SPIKE_WINDOW_DAYS = 3


def url(station: str) -> str:
    return f"{BASE}/{FEEDS[station][0]}"


def fetch(station: str, get=None) -> list[dict]:
    """The feed's JSON list for one dam. Raises on HTTP errors or bad JSON."""
    if get is None:
        from .. import http

        get = http.get
    r = get(url(station), timeout=TIMEOUT_S)
    r.raise_for_status()
    data = r.json()
    if not isinstance(data, list):
        raise ValueError(f"unexpected {SOURCE} response for {station}: {type(data).__name__}")
    return data


def _num(v) -> float | None:
    """A positive number, or None (the feed writes 0 for a missing reading)."""
    try:
        v = float(v)
    except (TypeError, ValueError):
        return None
    return v if v > 0 else None


def parse(payload: list[dict], station: str) -> list[dict]:
    """Observation rows for one dam, oldest first; days with no reading dropped."""
    key = FEEDS[station][1]
    rows = {}
    for item in payload:
        s = item.get(key) or {}
        day = str(s.get("dated") or item.get("dated") or "")[:10]
        try:
            d = date.fromisoformat(day)
        except ValueError:
            continue
        row = {"date": d, "station_id": station, "level_ft": _num(s.get("level")),
               "inflow_cusecs": _num(s.get("inflow")), "outflow_cusecs": _num(s.get("outflow")),
               "live_storage_maf": None, "source": SOURCE}
        if row["level_ft"] or row["inflow_cusecs"]:
            rows[d] = row
    return [rows[d] for d in sorted(rows)]


def spikes(rows: list[dict]) -> tuple[list[dict], list[tuple[str, str]]]:
    """Split off rows whose inflow is SPIKE_RATIO times off its neighbours' median."""
    by_day = {r["date"]: r["inflow_cusecs"] for r in rows if r["inflow_cusecs"]}
    keep, bad = [], []
    for r in rows:
        v = r["inflow_cusecs"]
        nb = [by_day[r["date"] + timedelta(days=k)] for k in range(-SPIKE_WINDOW_DAYS, SPIKE_WINDOW_DAYS + 1)
              if k and r["date"] + timedelta(days=k) in by_day]
        if v and len(nb) >= 2:
            m = statistics.median(nb)
            if v > SPIKE_RATIO * m or v < m / SPIKE_RATIO:
                bad.append((json.dumps(r, default=str, sort_keys=True),
                            f"inflow {v:,.0f} is {v / m:.1f}x the days around it ({m:,.0f}): likely a typo in the feed"))
                continue
        keep.append(r)
    return keep, bad


def close(field: str, a: float, b: float) -> bool:
    """Same reading, allowing for the news rounding flows to the nearest 100."""
    if field == "level_ft":
        return abs(a - b) <= 0.05
    return abs(a - b) <= max(100.0, 0.01 * max(a, b))


def merge(existing: dict[date, dict], rows: list[dict]) -> tuple[list[dict], list[dict], list[dict]]:
    """Plan the load against what the database already holds for this dam.

    Returns (new_rows, fills, conflicts): new_rows are days the history lacks
    (loaded whole, source = this feed); fills add only the fields an existing
    day lacks (its source is kept); conflicts are fields where both have a
    value and they disagree, which are logged and never overwritten.
    """
    fields = ("level_ft", "inflow_cusecs", "outflow_cusecs")
    new_rows, fills, conflicts = [], [], []
    for r in rows:
        old = existing.get(r["date"])
        if old is None or all(old.get(f) is None for f in fields):
            new_rows.append(r)
            continue
        fill = {f: None for f in (*fields, "live_storage_maf")}
        for f in fields:
            if r[f] is None:
                continue
            if old.get(f) is None:
                fill[f] = r[f]
            elif not close(f, old[f], r[f]):
                conflicts.append({"date": r["date"].isoformat(), "station_id": r["station_id"], "field": f,
                                  "kept": old[f], "kept_source": old.get("source"), "feed": r[f]})
        if any(v is not None for v in fill.values()):
            # the row keeps its own source: a fill only adds the missing fields
            fills.append({"date": r["date"], "station_id": r["station_id"], **fill,
                          "source": old.get("source") or SOURCE})
    return new_rows, fills, conflicts
