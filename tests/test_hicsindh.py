"""The official Sindh Irrigation feed: parsing, typo guard, merging, and the daily job's alarm rule."""
import csv
import json
from datetime import date
from types import SimpleNamespace

import pytest
from sqlalchemy import select

from conftest import FIXTURES
from pipeline import config, daily, db
from pipeline.sources import hicsindh as hs

RES = json.loads((FIXTURES / "hicsindh_reservoirs_month.json").read_text())
TRIB = json.loads((FIXTURES / "hicsindh_tributry_month.json").read_text())


def fake_get(fail=()):
    def get(url, **kw):
        station = "tarbela" if "Reservoirs" in url else "mangla"
        if station in fail:
            raise TimeoutError("read timed out")
        data = RES if station == "tarbela" else TRIB
        return SimpleNamespace(status_code=200, json=lambda: data, raise_for_status=lambda: None)
    return get


@pytest.fixture
def dirs(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "INVENTORY_DIR", tmp_path / "inventory")
    monkeypatch.setattr(config, "DATA_DIR", tmp_path / "data")
    return tmp_path


def test_parse_both_feeds():
    t, m = hs.parse(RES, "tarbela"), hs.parse(TRIB, "mangla")
    assert len(t) == len(m) == 47
    assert t[0] == {"date": date(2026, 11, 1), "station_id": "tarbela", "level_ft": 1507.72, "inflow_cusecs": 27700,
                    "outflow_cusecs": 65000, "live_storage_maf": None, "source": "hicsindh"}
    assert (m[-1]["date"], m[-1]["level_ft"], m[-1]["inflow_cusecs"]) == (date(2026, 12, 17), 1155, 7359)
    assert hs.parse([{"dated": "2026-12-18T00:00:00", "mangla": {"level": 0, "inflow": 0, "outflow": 0}}], "mangla") == []


def test_spike_guard_catches_the_feeds_own_typo_and_nothing_else():
    for payload, station in ((RES, "tarbela"), (TRIB, "mangla")):
        keep, bad = hs.spikes(hs.parse(payload, station))
        if station == "tarbela":
            assert len(bad) == 1 and '"2026-11-11"' in bad[0][0] and "246,000" in bad[0][1]
            assert len(keep) == 46
        else:
            assert bad == [] and len(keep) == 47


def test_merge_fills_gaps_and_never_overwrites():
    rows = hs.parse(RES, "tarbela")[10:14]  # 11 to 14 Nov
    existing = {
        date(2026, 11, 11): {"level_ft": 1489.87, "inflow_cusecs": 24600, "outflow_cusecs": None, "source": "app"},
        date(2026, 11, 13): {"level_ft": 1488.05, "inflow_cusecs": 25900, "outflow_cusecs": 45000, "source": "app"},
        date(2026, 11, 12): {"level_ft": 1488.93, "inflow_cusecs": 25600, "outflow_cusecs": 45000, "source": "app"},
    }
    new, fills, conflicts = hs.merge(existing, rows)
    assert [r["date"] for r in new] == [date(2026, 11, 14)]
    assert fills == [{"date": date(2026, 11, 11), "station_id": "tarbela", "level_ft": None, "inflow_cusecs": None,
                      "outflow_cusecs": 77600, "live_storage_maf": None, "source": "app"}]
    assert {(c["date"], c["field"], c["kept"], c["feed"]) for c in conflicts} == {
        ("2026-11-11", "inflow_cusecs", 24600, 246000), ("2026-11-13", "inflow_cusecs", 25900, 26900)}
    assert hs.close("inflow_cusecs", 5200, 5239) and hs.close("level_ft", 1192.3, 1192.3)


def test_step_loads_both_dams_without_touching_existing_values(engine, dirs):
    with engine.begin() as c:
        db.upsert(c, db.observations, [
            {"date": date(2026, 11, 13), "station_id": "tarbela", "level_ft": 1488.05, "inflow_cusecs": 25900,
             "outflow_cusecs": 45000, "source": "app"},
            {"date": date(2026, 11, 6), "station_id": "mangla", "level_ft": 1192.3, "inflow_cusecs": 5200,
             "outflow_cusecs": None, "source": "app"}], keys=["date", "station_id"])
    with engine.begin() as c:
        status, n, note = daily.step_hicsindh(c, date(2026, 12, 20), get=fake_get())
        obs = {(r["station_id"], r["date"]): r for r in c.execute(select(db.observations)).mappings()}
        quarantined = c.execute(select(db.quarantine)).mappings().all()
    assert status == "ok", note
    assert ("tarbela", date(2026, 11, 11)) not in obs  # the 246,000 typo was quarantined
    assert len(quarantined) == 1 and quarantined[0]["source"] == "hicsindh"
    assert obs[("tarbela", date(2026, 11, 13))]["inflow_cusecs"] == 25900  # kept, disagreement logged
    assert obs[("tarbela", date(2026, 11, 13))]["source"] == "app"
    m6 = obs[("mangla", date(2026, 11, 6))]
    assert (m6["inflow_cusecs"], m6["outflow_cusecs"], m6["source"]) == (5200, 30880, "app")  # outflow filled
    assert obs[("mangla", date(2026, 12, 17))]["source"] == "hicsindh"
    assert sum(1 for k in obs if k[0] == "mangla") == 47 and sum(1 for k in obs if k[0] == "tarbela") == 46
    logged = list(csv.DictReader((dirs / "inventory" / "feed_conflicts.csv").open()))
    assert [(r["date"], r["field"]) for r in logged] == [("2026-11-13", "inflow_cusecs")]
    assert (dirs / "data" / "raw" / "hicsindh" / "2026-12-20_mangla.json").exists()
    with engine.begin() as c:  # a second run adds nothing and logs nothing twice
        daily.step_hicsindh(c, date(2026, 12, 21), get=fake_get())
    assert len(list(csv.DictReader((dirs / "inventory" / "feed_conflicts.csv").open()))) == 1


def test_one_dam_failing_is_partial(engine, dirs):
    with engine.begin() as c:
        status, n, note = daily.step_hicsindh(c, date(2026, 12, 20), get=fake_get(fail=("mangla",)))
    assert status == "partial" and "mangla: TimeoutError" in note and n == 46


@pytest.mark.parametrize("today, fail, code", [
    (date(2026, 12, 20), (), 0),                       # newest 17 Dec: 3 days old, fine
    (date(2026, 12, 20), ("tarbela", "mangla"), 0),    # feed down today, data still fresh: no alarm
    (date(2026, 12, 24), ("tarbela", "mangla"), 1),    # 7 days without new figures: alarm
])
def test_alarm_only_when_data_goes_stale(engine, dirs, monkeypatch, today, fail, code):
    monkeypatch.setattr(db, "get_engine", lambda *a, **k: engine)
    if fail:  # load the figures once, as an earlier run would have
        with engine.begin() as c:
            daily.step_hicsindh(c, date(2026, 12, 18), get=fake_get())
    monkeypatch.setattr(hs, "fetch", lambda station, get=None: fake_get(fail)(hs.url(station)).json())
    assert daily.run(today, skip_weather=True, skip_news=True, press_url=None) == code
