const FALLBACK_SVG_DATA_URI =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#F3EDE3"/><circle cx="200" cy="135" r="44" fill="#E6DDD0"/><path d="M178 135h44m-22-22v44" stroke="#B86B35" stroke-width="4" stroke-linecap="round"/><text x="200" y="210" text-anchor="middle" font-family="Georgia, serif" font-size="18" fill="#6E5A4F">Kala Seduh</text></svg>`
  );

const PRODUCT_IMAGE_MAP = {
  "roti bakar cokelat keju":
    "https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80",
  "croissant butter original":
    "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=800&q=80",
  "kopi susu gula aren":
    "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80",
  "americano iced":
    "https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?auto=format&fit=crop&w=800&q=80",
  "matcha latte iced":
    "https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=800&q=80",
  "cokelat klasik dingin":
    "https://images.unsplash.com/photo-1542990253-0d0f5be5f0ed?auto=format&fit=crop&w=800&q=80",
  "donat gula salju":
    "https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=800&q=80",
  "donat gula salju (isi 3)":
    "https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=800&q=80",
  "dimsum ayam mentai":
    "https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=800&q=80",
  "lychee tea":
    "https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=800&q=80",
};

const CATEGORY_IMAGE_MAP = {
  kopi:
    "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80",
  "non-kopi":
    "https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=800&q=80",
  roti:
    "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80",
  pastry:
    "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80",
  camilan:
    "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80",
};

export function getMenuImageUrl(productName, category) {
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
