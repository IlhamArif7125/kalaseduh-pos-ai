import {
  Award,
  Clock,
  Flame,
  Minus,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import {
  formatRupiah,
  getEditorialContextBadge,
  getEditorialDayTypeLabel,
  getRecommendationContextHeadline,
} from "../utils/formatters";
import { getMenuImageUrl, handleMenuImageError } from "../utils/menuImages";

const RANK_BADGES = {
  1: { label: "#1 Terlaris", Icon: Flame },
  2: { label: "#2 Favorit", Icon: Award },
  3: { label: "#3 Pilihan", Icon: Sparkles },
};

export default function RecommendationSection({
  recMeta,
  recommendations,
  loading,
  error,
  cartQtyMap,
  onAddItem,
  onUpdateQty,
  simMode,
  simTime,
  simDayType,
  onSwitchToRealTime,
  onSwitchToSimulation,
  onChangeSimTime,
  onChangeSimDayType,
}) {
  const headline = getRecommendationContextHeadline(recMeta);
  const contextBadge = getEditorialContextBadge(recMeta);

  return (
    <section className="mb-8 sm:mb-10">
      <div className="mb-4 flex flex-col justify-between gap-3 sm:mb-5 lg:flex-row lg:items-end">
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                simMode
                  ? "border-[#B86B35] bg-[#FDF1E6] text-[#8F4E20]"
                  : "border-[#B86B35]/30 bg-[#F5EAE0] text-[#8F4E20]"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#B86B35]" />
              <span>{contextBadge || "Kurasi Hangat Hari Ini"}</span>
            </span>

            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                simMode
                  ? "bg-[#2C1E16] text-[#FAF7F2]"
                  : "border border-[#DDD2C2] bg-[#FFFDF9] text-[#5A473C]"
              }`}
            >
              {simMode ? (
                <>
                  <SlidersHorizontal className="h-3 w-3 text-[#E6B38A]" />
                  <span>
                    Mode Simulasi &middot;{" "}
                    {getEditorialDayTypeLabel(simDayType)}
                  </span>
                </>
              ) : (
                <>
                  <Clock className="h-3 w-3 text-[#B86B35]" />
                  <span>Mode Real-Time WIB</span>
                </>
              )}
            </span>
          </div>

          <h2 className="font-serif text-xl font-semibold tracking-tight text-[#2C1E16] sm:text-3xl">
            {headline}
          </h2>
          <p className="mt-1 max-w-xl text-xs text-[#6E5A4F] sm:text-sm">
            Tiga hidangan dan seduhan paling selaras dengan suasana waktu saat
            ini di Kala Seduh.
          </p>
        </div>

        {/* Kontrol Simulasi Waktu */}
        <div className="flex flex-col gap-2 rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-3 shadow-2xs sm:min-w-[320px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-full border border-[#DDD2C2] bg-[#FAF7F2] p-0.5">
              <button
                type="button"
                onClick={onSwitchToRealTime}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                  !simMode
                    ? "bg-[#2C1E16] text-[#FAF7F2] shadow-2xs"
                    : "text-[#5A473C] hover:text-[#2C1E16]"
                }`}
              >
                <Clock className="h-3 w-3" />
                <span>Real-Time</span>
              </button>
              <button
                type="button"
                onClick={onSwitchToSimulation}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                  simMode
                    ? "bg-[#B86B35] text-white shadow-2xs"
                    : "text-[#5A473C] hover:text-[#2C1E16]"
                }`}
              >
                <SlidersHorizontal className="h-3 w-3" />
                <span>Simulasi Jam</span>
              </button>
            </div>

            {simMode && (
              <button
                type="button"
                onClick={onSwitchToRealTime}
                className="inline-flex items-center gap-1 rounded-full border border-[#DDD2C2] bg-[#FAF7F2] px-2.5 py-1 text-[11px] font-semibold text-[#2C1E16] transition hover:border-[#B86B35] cursor-pointer"
              >
                <RotateCcw className="h-3 w-3 text-[#B86B35]" />
                <span>Reset Real-Time</span>
              </button>
            )}
          </div>

          {simMode && (
            <div className="flex flex-wrap items-center gap-2 border-t border-[#EFE7DA] pt-2">
              <label className="flex items-center gap-1.5 text-xs font-medium text-[#5A473C]">
                <span>Jam:</span>
                <input
                  type="time"
                  value={simTime}
                  onChange={(e) => onChangeSimTime(e.target.value)}
                  aria-label="Simulasi Jam dan Menit WIB"
                  className="rounded-lg border border-[#DDD2C2] bg-[#FAF7F2] px-2.5 py-1 text-xs font-semibold text-[#2C1E16] tabular-nums focus:border-[#B86B35] focus:outline-none"
                />
              </label>

              <div className="ml-auto inline-flex rounded-full border border-[#DDD2C2] bg-[#FAF7F2] p-0.5">
                {[
                  { key: "Weekday", label: "Hari Kerja" },
                  { key: "Weekend", label: "Akhir Pekan" },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => onChangeSimDayType(opt.key)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                      simDayType === opt.key
                        ? "bg-[#2C1E16] text-[#FAF7F2]"
                        : "text-[#5A473C] hover:text-[#2C1E16]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {loading && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-5">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-32 animate-pulse rounded-2xl border border-[#E6DDD0] bg-[#F3EDE3] md:h-80"
            />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-[#D8B6A0] bg-[#FDF4EE] p-4 text-sm text-[#7D3C17]">
          Gagal memuat rekomendasi waktu terkini: {error}
        </div>
      )}

      {!loading && !error && recommendations.length > 0 && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-5">
          {recommendations.map((item) => {
            const rankInfo = RANK_BADGES[item.rank_order] || {
              label: `#${item.rank_order} Pilihan`,
              Icon: Sparkles,
            };
            const RankIcon = rankInfo.Icon;
            const qty = cartQtyMap[item.product_id] || 0;
            const isTopOne = item.rank_order === 1;

            return (
              <article
                key={item.rec_id || item.product_id}
                className={`group flex flex-row items-stretch overflow-hidden rounded-2xl border transition duration-200 md:flex-col md:justify-between ${
                  isTopOne
                    ? "border-[#B86B35]/50 bg-[#FFFDF9] shadow-[0_10px_28px_-14px_rgba(44,30,22,0.22)]"
                    : "border-[#E6DDD0] bg-[#FFFDF9] shadow-[0_6px_18px_-12px_rgba(44,30,22,0.16)] hover:border-[#C9B9A5]"
                }`}
              >
                <div className="shrink-0 p-3 pr-0 md:relative md:w-full md:p-0">
                  <div className="h-24 w-24 overflow-hidden rounded-xl bg-[#F3EDE3] md:h-44 md:w-full md:rounded-none">
                    <img
                      src={getMenuImageUrl(
                        item.product_name,
                        item.category,
                        item.image_url
                      )}
                      alt={item.product_name}
                      loading="lazy"
                      onError={(e) => handleMenuImageError(e, item.category)}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="hidden md:block">
                    <span
                      className={`absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold shadow-sm ${
                        isTopOne
                          ? "bg-[#2C1E16] text-[#FAF7F2]"
                          : "bg-[#FFFDF9]/95 text-[#2C1E16]"
                      }`}
                    >
                      <RankIcon
                        className={`h-3.5 w-3.5 ${
                          isTopOne ? "text-[#E6B38A]" : "text-[#B86B35]"
                        }`}
                      />
                      <span>{rankInfo.label}</span>
                    </span>
                    <span className="absolute top-3 right-3 rounded-full border border-[#E6DDD0] bg-[#FAF7F2]/95 px-2.5 py-0.5 text-[11px] font-medium text-[#5A473C] shadow-xs">
                      {item.category}
                    </span>
                  </div>
                </div>

                <div className="flex min-w-0 flex-1 flex-col justify-between p-3 sm:p-4 md:p-5">
                  <div>
                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5 md:hidden">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          isTopOne
                            ? "bg-[#2C1E16] text-[#FAF7F2]"
                            : "bg-[#F3EDE3] text-[#2C1E16]"
                        }`}
                      >
                        <RankIcon
                          className={`h-3 w-3 ${
                            isTopOne ? "text-[#E6B38A]" : "text-[#B86B35]"
                          }`}
                        />
                        <span>{rankInfo.label}</span>
                      </span>
                      <span className="rounded-full border border-[#E6DDD0] bg-[#FAF7F2] px-2 py-0.5 text-[10px] font-medium text-[#6E5A4F]">
                        {item.category}
                      </span>
                    </div>

                    <h3 className="font-serif text-base font-semibold leading-snug text-[#2C1E16] line-clamp-1 sm:text-lg md:text-xl md:line-clamp-none">
                      {item.product_name}
                    </h3>

                    <p className="mt-1 border-l-2 border-[#B86B35]/60 pl-2.5 text-xs leading-relaxed text-[#5A473C] italic line-clamp-2 md:mt-2.5 md:pl-3 md:text-sm md:line-clamp-none">
                      {item.promo_tagline}
                    </p>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#EFE7DA] pt-2.5 md:mt-5 md:pt-4">
                    <div className="min-w-0">
                      <span className="hidden text-[11px] font-medium tracking-wide text-[#8A776A] uppercase md:block">
                        Harga
                      </span>
                      <span className="text-sm font-bold text-[#2C1E16] tabular-nums sm:text-base">
                        {formatRupiah(item.price)}
                      </span>
                    </div>

                    {qty === 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          onAddItem({
                            product_id: item.product_id,
                            product_name: item.product_name,
                            category: item.category,
                            price: item.price,
                            image_url: item.image_url,
                          })
                        }
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#B86B35] px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#9E5727] active:scale-[0.98] md:px-4 md:py-2 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Tambah</span>
                      </button>
                    ) : (
                      <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#DDD2C2] bg-[#FAF7F2] p-0.5 md:gap-2 md:p-1">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.product_id, qty - 1)}
                          aria-label={`Kurangi ${item.product_name}`}
                          className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FFFDF9] text-[#2C1E16] shadow-2xs transition hover:bg-[#EFE7DA] md:h-7 md:w-7 cursor-pointer"
                        >
                          <Minus className="h-3 w-3 md:h-3.5 md:w-3.5" />
                        </button>
                        <span className="min-w-4 text-center text-xs font-bold text-[#2C1E16] tabular-nums md:min-w-5">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.product_id, qty + 1)}
                          aria-label={`Tambah ${item.product_name}`}
                          className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2C1E16] text-[#FAF7F2] shadow-2xs transition hover:bg-[#463125] md:h-7 md:w-7 cursor-pointer"
                        >
                          <Plus className="h-3 w-3 md:h-3.5 md:w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
