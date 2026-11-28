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
  const timeText = formatWibTimeOnly(recMeta.current_time_wib);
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
