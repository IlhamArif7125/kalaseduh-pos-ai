import { Clock, ShoppingBag } from "lucide-react";
import { formatRupiah, getEditorialContextBadge } from "../utils/formatters";

export default function HeaderBar({
  recMeta,
  totalItems,
  totalAmount,
  onOpenCart,
}) {
  const contextLabel = getEditorialContextBadge(recMeta);

  return (
    <header className="sticky top-0 z-30 border-b border-[#E6DDD0] bg-[#FAF7F2]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3.5 py-3 sm:gap-3 sm:px-6 sm:py-3.5">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#E6DDD0] bg-[#FFFDF9] p-1 shadow-sm sm:h-10 sm:w-10">
            <img
              src="/logo-kalaseduh.png"
              alt="Logo Kala Seduh"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <h1 className="truncate font-serif text-lg font-semibold tracking-tight text-[#2C1E16] sm:text-2xl">
              Kala Seduh
            </h1>
            <p className="truncate text-[10px] font-medium tracking-wide text-[#6E5A4F] uppercase sm:text-xs">
              Artisan Bakery &amp; Coffee Bar
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {contextLabel && (
            <div className="hidden items-center gap-1.5 rounded-full border border-[#E6DDD0] bg-[#F3EDE3] px-3.5 py-1.5 text-xs font-medium text-[#2C1E16] md:flex">
              <Clock className="h-3.5 w-3.5 text-[#B86B35]" />
              <span className="tabular-nums">{contextLabel}</span>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#2C1E16] px-3 py-1.5 text-xs font-semibold text-[#FAF7F2] shadow-sm transition hover:bg-[#3F2C21] active:scale-[0.99] sm:gap-2 sm:px-4 sm:py-2 sm:text-sm cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4 shrink-0 text-[#E6B38A]" />
            <span>Keranjang</span>
            {totalItems > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#B86B35] px-1.5 py-0.5 text-[11px] font-bold text-white tabular-nums sm:px-2 sm:text-xs">
                {totalItems}
                <span className="hidden sm:inline">
                  &middot; {formatRupiah(totalAmount)}
                </span>
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}