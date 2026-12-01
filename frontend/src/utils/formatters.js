const EDITORIAL_TIME_SLOT_MAP = {
  Pagi: "Pagi yang Hangat",
  Siang: "Selamat Siang",
  Sore: "Sore Santai",
  Malam: "Malam Syahdu",
  "Dini Hari": "Larut Malam",
};

const EDITORIAL_DAY_TYPE_MAP = {
  Weekend: "Akhir Pekan",
  Weekday: "Hari Kerja",
};

export const PAYMENT_DEADLINE_MS = 15 * 60 * 1000;

export function formatRupiah(amount) {
  const value = Number(amount) || 0;
  return `Rp ${new Intl.NumberFormat("id-ID").format(value)}`;
}

export function formatWibDateTime(isoString) {
  if (!isoString) return "-";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "-";

  const formatted = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).format(date);

  return `${formatted} WIB`;
}

export function formatWibTimeOnly(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";

  const formatted = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).format(date);

  return `${formatted} WIB`;
}

export function getCurrentWibTimeInput(isoString = null) {
  const date = isoString ? new Date(isoString) : new Date();
  const target = Number.isNaN(date.getTime()) ? new Date() : date;
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).formatToParts(target);
  const hh = parts.find((p) => p.type === "hour")?.value || "12";
  const mm = parts.find((p) => p.type === "minute")?.value || "00";
  return `${hh}:${mm}`;
}

export function mapHourToTimeSlot(hour) {
  const h = Number(hour);
  if (h >= 6 && h <= 10) return "Pagi";
  if (h >= 11 && h <= 14) return "Siang";
  if (h >= 15 && h <= 17) return "Sore";
  if (h >= 18 && h <= 22) return "Malam";
  return "Dini Hari";
}

export function getEditorialSlotLabel(timeSlot) {
  return EDITORIAL_TIME_SLOT_MAP[timeSlot] || timeSlot || "Selamat Datang";
}

export function getEditorialDayTypeLabel(dayType) {
  return EDITORIAL_DAY_TYPE_MAP[dayType] || dayType || "Hari Ini";
}

export function getEditorialContextBadge(recMeta) {
  if (!recMeta) return "";
  const slotLabel = getEditorialSlotLabel(recMeta.time_slot);
  const dayLabel = getEditorialDayTypeLabel(recMeta.day_type);
  const timeText =
    recMeta.is_simulated && recMeta.simulated_time
      ? `${recMeta.simulated_time.replace(":", ".")} WIB`
      : formatWibTimeOnly(recMeta.current_time_wib);
  return timeText
    ? `${slotLabel} · ${dayLabel} (${timeText})`
    : `${slotLabel} · ${dayLabel}`;
}

export function getRecommendationContextHeadline(recMeta) {
  if (!recMeta) return "Pilihan Hangat Spesial Hari Ini";
  const slotLabel = getEditorialSlotLabel(recMeta.time_slot);
  const dayLabel = getEditorialDayTypeLabel(recMeta.day_type);
  return `Pilihan Spesial ${slotLabel} di ${dayLabel}`;
}

export function formatTableForOrder(tableInput) {
  const cleaned = (tableInput || "").trim();
  if (!cleaned) return "Meja 01";
  if (/^takeaway$/i.test(cleaned)) return "Takeaway";
  if (/^meja\s+/i.test(cleaned)) return cleaned;
  return `Meja ${cleaned}`;
}

export function getPaymentCountdownInfo(createdAtIso, nowMs = Date.now()) {
  if (!createdAtIso) {
    return { isExpired: false, remainingMs: PAYMENT_DEADLINE_MS, formatted: "15:00" };
  }
  const createdMs = new Date(createdAtIso).getTime();
  if (Number.isNaN(createdMs)) {
    return { isExpired: false, remainingMs: PAYMENT_DEADLINE_MS, formatted: "15:00" };
  }
  const remainingMs = createdMs + PAYMENT_DEADLINE_MS - nowMs;
  if (remainingMs <= 0) {
    return { isExpired: true, remainingMs: 0, formatted: "00:00" };
  }
  const totalSec = Math.ceil(remainingMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return {
    isExpired: false,
    remainingMs,
    formatted: `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`,
  };
}
