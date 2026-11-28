from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

try:
    WIB_TZ = ZoneInfo("Asia/Jakarta")
except ZoneInfoNotFoundError:
    WIB_TZ = timezone(timedelta(hours=7))

TIME_SLOTS = ("Pagi", "Siang", "Sore", "Malam", "Dini Hari")
SLOT_ORDER_MAP = {
    "Pagi": 1,
    "Siang": 2,
    "Sore": 3,
    "Malam": 4,
    "Dini Hari": 5,
}
DAY_TYPES = ("Weekday", "Weekend")


def get_wib_now() -> datetime:
    """Return current timezone-aware datetime in Asia/Jakarta (WIB)."""
    return datetime.now(WIB_TZ)


def map_hour_to_time_slot(hour: int) -> str:
    """Map an hour (0-23) in WIB to the Kala Seduh time slot."""
    if 6 <= hour <= 10:
        return "Pagi"
    if 11 <= hour <= 14:
        return "Siang"
    if 15 <= hour <= 17:
        return "Sore"
    if 18 <= hour <= 22:
        return "Malam"
    return "Dini Hari"


def map_weekday_to_day_type(dt: datetime) -> str:
    """Map datetime weekday (Mon-Sun) to Weekday or Weekend."""
    return "Weekend" if dt.weekday() >= 5 else "Weekday"


def get_time_context(dt: Optional[datetime] = None) -> dict:
    """Return current WIB time context containing time_slot, day_type, and metadata."""
    now_wib = dt.astimezone(WIB_TZ) if dt is not None else get_wib_now()
    return {
        "time_slot": map_hour_to_time_slot(now_wib.hour),
        "day_type": map_weekday_to_day_type(now_wib),
        "current_hour_wib": now_wib.hour,
        "current_time_wib": now_wib.isoformat(),
    }
