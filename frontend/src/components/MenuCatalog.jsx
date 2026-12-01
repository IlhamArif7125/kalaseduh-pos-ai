import { Minus, Plus, Search, Utensils, X } from "lucide-react";
import { formatRupiah } from "../utils/formatters";
import { getMenuImageUrl, handleMenuImageError } from "../utils/menuImages";

const CATEGORIES = ["Semua", "Kopi", "Non-Kopi", "Roti", "Pastry", "Camilan"];

export default function MenuCatalog({
  products,
  loading,
  error,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  cartQtyMap,
  onAddItem,
  onUpdateQty,
}) {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredProducts = products.filter((prod) => {
    const matchesCategory =
      selectedCategory === "Semua" || prod.category === selectedCategory;
    const matchesSearch =
      !normalizedQuery ||
      prod.product_name.toLowerCase().includes(normalizedQuery) ||
      prod.short_desc.toLowerCase().includes(normalizedQuery) ||
      prod.category.toLowerCase().includes(normalizedQuery);
    return matchesCategory && matchesSearch;
  });

  return (
    <section>
      <div className="mb-4 flex flex-col gap-3 border-b border-[#E6DDD0] pb-4 sm:mb-5 sm:gap-4 sm:pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#B86B35] uppercase">
            <Utensils className="h-3.5 w-3.5" />
            <span>Daftar Sajian</span>
          </div>
          <h2 className="font-serif text-xl font-semibold tracking-tight text-[#2C1E16] sm:text-2xl">
            Katalog Menu Lengkap
          </h2>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8A776A]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari kopi, roti, atau camilan..."
              className="w-full rounded-full border border-[#DDD2C2] bg-[#FFFDF9] py-2 pr-9 pl-10 text-sm text-[#2C1E16] placeholder:text-[#9D8D80] focus:border-[#B86B35] focus:ring-2 focus:ring-[#B86B35]/20 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Hapus pencarian"
                className="absolute top-1/2 right-3 -translate-y-1/2 text-[#8A776A] hover:text-[#2C1E16] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap gap-1.5 sm:mb-6 sm:gap-2">
        {CATEGORIES.map((category) => {
          const active = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => onSelectCategory(category)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition sm:px-4 sm:text-sm cursor-pointer ${
                active
                  ? "bg-[#2C1E16] text-[#FAF7F2] shadow-2xs"
                  : "border border-[#DDD2C2] bg-[#FFFDF9] text-[#5A473C] hover:border-[#B86B35]/60 hover:text-[#2C1E16]"
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {loading && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4 lg:gap-5">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-56 animate-pulse rounded-2xl border border-[#E6DDD0] bg-[#F3EDE3] sm:h-72"
            />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-[#D8B6A0] bg-[#FDF4EE] p-4 text-sm text-[#7D3C17]">
          Gagal memuat daftar menu: {error}
        </div>
      )}

      {!loading && !error && filteredProducts.length === 0 && (
        <div className="rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-8 text-center">
          <p className="font-serif text-lg font-medium text-[#2C1E16]">
            Menu tidak ditemukan
          </p>
          <p className="mt-1 text-sm text-[#6E5A4F]">
            Coba kata kunci lain atau pilih kategori Semua untuk melihat seluruh
            pilihan kami.
          </p>
        </div>
      )}

      {!loading && !error && filteredProducts.length > 0 && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4 lg:gap-5">
          {filteredProducts.map((prod) => {
            const qty = cartQtyMap[prod.product_id] || 0;
            return (
              <article
                key={prod.product_id}
                className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] shadow-[0_4px_14px_-10px_rgba(44,30,22,0.16)] transition hover:border-[#C9B9A5]"
              >
                <div>
                  <div className="relative h-28 w-full overflow-hidden bg-[#F3EDE3] sm:h-40 md:h-44">
                    <img
                      src={getMenuImageUrl(
                        prod.product_name,
                        prod.category,
                        prod.image_url
                      )}
                      alt={prod.product_name}
                      loading="lazy"
                      onError={(e) => handleMenuImageError(e, prod.category)}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                    <span className="absolute top-2 left-2 rounded-full border border-[#E6DDD0] bg-[#FAF7F2]/95 px-2 py-0.5 text-[10px] font-medium text-[#5A473C] shadow-xs sm:top-2.5 sm:left-2.5 sm:px-2.5 sm:text-[11px]">
                      {prod.category}
                    </span>
                  </div>

                  <div className="p-3 pb-0 sm:p-4 sm:pb-0">
                    <h3 className="font-serif text-sm font-semibold leading-snug text-[#2C1E16] line-clamp-1 sm:text-base">
                      {prod.product_name}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#6E5A4F] line-clamp-2">
                      {prod.short_desc}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-1.5 border-t border-[#EFE7DA] px-3 py-2.5 sm:mt-4 sm:px-4 sm:py-3.5">
                  <span className="text-sm font-bold text-[#2C1E16] tabular-nums sm:text-base">
                    {formatRupiah(prod.price)}
                  </span>

                  {qty === 0 ? (
                    <button
                      type="button"
                      onClick={() => onAddItem(prod)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#B86B35] bg-[#FAF7F2] px-2.5 py-1 text-[11px] font-semibold text-[#9E5727] transition hover:bg-[#B86B35] hover:text-white active:scale-[0.98] sm:px-3.5 sm:py-1.5 sm:text-xs cursor-pointer"
                    >
                      <Plus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                      <span>Tambah</span>
                    </button>
                  ) : (
                    <div className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#DDD2C2] bg-[#FAF7F2] p-0.5 sm:gap-2">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(prod.product_id, qty - 1)}
                        aria-label={`Kurangi ${prod.product_name}`}
                        className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FFFDF9] text-[#2C1E16] transition hover:bg-[#EFE7DA] sm:h-7 sm:w-7 cursor-pointer"
                      >
                        <Minus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                      </button>
                      <span className="min-w-4 text-center text-xs font-bold text-[#2C1E16] tabular-nums">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(prod.product_id, qty + 1)}
                        aria-label={`Tambah ${prod.product_name}`}
                        className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2C1E16] text-[#FAF7F2] transition hover:bg-[#463125] sm:h-7 sm:w-7 cursor-pointer"
                      >
                        <Plus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
