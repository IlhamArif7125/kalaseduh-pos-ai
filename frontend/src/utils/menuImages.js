const FALLBACK_SVG_DATA_URI =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#F3EDE3"/><circle cx="200" cy="135" r="44" fill="#E6DDD0"/><path d="M178 135h44m-22-22v44" stroke="#B86B35" stroke-width="4" stroke-linecap="round"/><text x="200" y="210" text-anchor="middle" font-family="Georgia, serif" font-size="18" fill="#6E5A4F">Kala Seduh</text></svg>`
  );

const PRODUCT_IMAGE_MAP = {
  "roti bakar cokelat keju": "/menu/roti-bakar-cokelat-keju.jpg",
  "croissant butter original": "/menu/croissant-butter-original.jpg",
  "kopi susu gula aren": "/menu/kopi-susu-gula-aren.jpg",
  "americano iced": "/menu/americano-iced.jpg",
  "matcha latte iced": "/menu/matcha-latte-iced.jpg",
  "cokelat klasik dingin": "/menu/cokelat-klasik-dingin.jpg",
  "donat gula salju": "/menu/donat-gula-salju.jpg",
  "donat gula salju (isi 3)": "/menu/donat-gula-salju.jpg",
  "dimsum ayam mentai": "/menu/dimsum-ayam-mentai.jpg",
};

const CATEGORY_IMAGE_MAP = {
  kopi: "/menu/kopi-susu-gula-aren.jpg",
  "non-kopi": "/menu/matcha-latte-iced.jpg",
  roti: "/menu/roti-bakar-cokelat-keju.jpg",
  pastry: "/menu/croissant-butter-original.jpg",
  camilan: "/menu/dimsum-ayam-mentai.jpg",
};

export function getMenuImageUrl(productName, category, imageUrl = null) {
  if (typeof imageUrl === "string" && imageUrl.trim()) {
    return imageUrl.trim();
  }

  const nameKey = (productName || "").trim().toLowerCase();
  if (PRODUCT_IMAGE_MAP[nameKey]) {
    return PRODUCT_IMAGE_MAP[nameKey];
  }

  for (const [key, url] of Object.entries(PRODUCT_IMAGE_MAP)) {
    if (nameKey.includes(key) || key.includes(nameKey)) {
      return url;
    }
  }

  const catKey = (category || "").trim().toLowerCase();
  return CATEGORY_IMAGE_MAP[catKey] || FALLBACK_SVG_DATA_URI;
}

export function handleMenuImageError(event, category) {
  const img = event.currentTarget;
  if (img.dataset.fallbackApplied === "final") return;

  const catKey = (category || "").trim().toLowerCase();
  const catFallback = CATEGORY_IMAGE_MAP[catKey];

  if (!img.dataset.fallbackApplied && catFallback && img.src !== catFallback) {
    img.dataset.fallbackApplied = "category";
    img.src = catFallback;
    return;
  }

  img.dataset.fallbackApplied = "final";
  img.src = FALLBACK_SVG_DATA_URI;
}
