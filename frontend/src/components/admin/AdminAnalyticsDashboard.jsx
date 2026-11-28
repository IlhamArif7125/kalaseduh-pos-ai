import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Award,
  BarChart3,
  CheckCircle2,
  Coins,
  Receipt,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  fetchAdminAnalytics,
  refreshAdminPipeline,
} from "../../api/client";
import { formatRupiah, formatWibDateTime } from "../../utils/formatters";

const ORDERED_SLOTS = ["Pagi", "Siang", "Sore", "Malam", "Dini Hari"];

function CustomRevenueTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-xl border border-[#E6DDD0] bg-[#FFFDF9] p-3 text-xs shadow-lg">
      <p className="mb-1.5 font-serif text-sm font-semibold text-[#2C1E16]">
        Slot {label}
      </p>
      {payload.map((entry) => {
        const qtyKey =
          entry.dataKey === "weekdayRevenue" ? "weekdayQty" : "weekendQty";
        const qtyVal = entry.payload?.[qtyKey] ?? 0;
        return (
          <div
            key={entry.dataKey}
            className="flex items-center justify-between gap-4 py-0.5"
          >
            <span className="flex items-center gap-1.5 text-[#5A473C]">
              <span
                className="inline-block h-2.5 w-2.5 rounded-xs"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-semibold text-[#2C1E16] tabular-nums">
              {formatRupiah(entry.value)} ({qtyVal} porsi)
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default function AdminAnalyticsDashboard({ staffPin, onAuthFailure }) {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [refreshingPipeline, setRefreshingPipeline] = useState(false);
  const [pipelineResult, setPipelineResult] = useState(null);
  const [pipelineError, setPipelineError] = useState("");

  const [slotFilter, setSlotFilter] = useState("Semua");
  const [dayFilter, setDayFilter] = useState("Semua");

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchAdminAnalytics(staffPin);
      setAnalytics(data);
    } catch (err) {
      const msg = err?.message || "Gagal memuat data analitik admin.";
      setError(msg);
      if (msg.toLowerCase().includes("x-staff-pin")) {
        onAuthFailure?.();
      }
    } finally {
      setLoading(false);
    }
  }, [staffPin, onAuthFailure]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleRefreshPipeline = async () => {
    setRefreshingPipeline(true);
    setPipelineError("");
    setPipelineResult(null);
    try {
      const res = await refreshAdminPipeline(staffPin);
      setPipelineResult(res);
      await loadAnalytics();
    } catch (err) {
      setPipelineError(
        err?.message || "Gagal menjalankan sinkronisasi pipeline AI."
      );
    } finally {
      setRefreshingPipeline(false);
    }
  };

  const chartData = useMemo(() => {
    const agg = analytics?.time_slot_aggregation || [];
    return ORDERED_SLOTS.map((slot) => {
      const weekdayRow = agg.find(
        (r) => r.time_slot === slot && r.day_type === "Weekday"
      );
      const weekendRow = agg.find(
        (r) => r.time_slot === slot && r.day_type === "Weekend"
      );
      return {
        time_slot: slot,
        weekdayRevenue: weekdayRow ? weekdayRow.total_revenue : 0,
        weekendRevenue: weekendRow ? weekendRow.total_revenue : 0,
        weekdayQty: weekdayRow ? weekdayRow.total_qty : 0,
        weekendQty: weekendRow ? weekendRow.total_qty : 0,
      };
    });
  }, [analytics]);

  const filteredRecommendations = useMemo(() => {
    const rows = analytics?.final_recommendations || [];
    return rows.filter((r) => {
      const matchSlot = slotFilter === "Semua" || r.time_slot === slotFilter;
      const matchDay = dayFilter === "Semua" || r.day_type === dayFilter;
      return matchSlot && matchDay;
    });
  }, [analytics, slotFilter, dayFilter]);

  const topProduct = analytics?.product_sales_summary?.[0] || null;
  const kpi = analytics?.kpi || {
    total_revenue_paid: 0,
    total_orders_paid: 0,
    average_order_value: 0,
    total_orders_unpaid: 0,
  };

  if (loading && !analytics) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-[#E6DDD0] bg-[#F3EDE3]"
            />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-2xl border border-[#E6DDD0] bg-[#F3EDE3]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-[#D8B6A0] bg-[#FDF4EE] p-4 text-xs text-[#8D3B1D]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 4 Kartu KPI Utama */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article className="rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-5 shadow-[0_6px_18px_-14px_rgba(44,30,22,0.18)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#6E5A4F]">
              Total Omzet Lunas
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5EAE0] text-[#B86B35]">
              <Coins className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-serif text-2xl font-bold text-[#2C1E16] tabular-nums">
            {formatRupiah(kpi.total_revenue_paid)}
          </p>
          <p className="mt-1 text-[11px] text-[#8A776A]">
            Terekam dari seluruh transaksi berstatus PAID
          </p>
        </article>

        <article className="rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-5 shadow-[0_6px_18px_-14px_rgba(44,30,22,0.18)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#6E5A4F]">
              Total Transaksi Lunas
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5EAE0] text-[#B86B35]">
              <Receipt className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-serif text-2xl font-bold text-[#2C1E16] tabular-nums">
            {kpi.total_orders_paid.toLocaleString("id-ID")}
          </p>
          <p className="mt-1 text-[11px] text-[#8A776A] tabular-nums">
            {kpi.total_orders_unpaid} pesanan masih menunggu tunai (UNPAID)
          </p>
        </article>

        <article className="rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-5 shadow-[0_6px_18px_-14px_rgba(44,30,22,0.18)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#6E5A4F]">
              Rata-rata Nilai Pesanan (AOV)
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5EAE0] text-[#B86B35]">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-serif text-2xl font-bold text-[#2C1E16] tabular-nums">
            {formatRupiah(Math.round(kpi.average_order_value))}
          </p>
          <p className="mt-1 text-[11px] text-[#8A776A]">
            Rata-rata belanja per struk lunas
          </p>
        </article>

        <article className="rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-5 shadow-[0_6px_18px_-14px_rgba(44,30,22,0.18)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#6E5A4F]">
              Menu Paling Laris
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2C1E16] text-[#E6B38A]">
              <Award className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 truncate font-serif text-xl font-bold text-[#2C1E16]">
            {topProduct ? topProduct.product_name : "-"}
          </p>
          <p className="mt-1 text-[11px] text-[#8A776A] tabular-nums">
            {topProduct
              ? `${topProduct.total_qty.toLocaleString("id-ID")} porsi terjual · ${formatRupiah(topProduct.total_revenue)}`
              : "Belum ada data penjualan"}
          </p>
        </article>
      </section>

      {/* Grafik & Tabel Peringkat Produk */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-5 shadow-[0_6px_18px_-14px_rgba(44,30,22,0.18)] xl:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-[#B86B35]" />
              <div>
                <h2 className="font-serif text-lg font-semibold text-[#2C1E16]">
                  Perbandingan Omzet per Waktu Kunjungan
                </h2>
                <p className="text-xs text-[#6E5A4F]">
                  Perbandingan omzet Hari Kerja dan Akhir Pekan dari transaksi
                  lunas
                </p>
              </div>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 10, right: 12, left: 6, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE7DA" />
                <XAxis
                  dataKey="time_slot"
                  tick={{ fill: "#5A473C", fontSize: 12 }}
                  axisLine={{ stroke: "#DDD2C2" }}
                />
                <YAxis
                  tick={{ fill: "#6E5A4F", fontSize: 11 }}
                  axisLine={{ stroke: "#DDD2C2" }}
                  tickFormatter={(val) =>
                    val >= 1000000
                      ? `${(val / 1000000).toFixed(1)} Jt`
                      : `${Math.round(val / 1000)} Rb`
                  }
                />
                <Tooltip content={<CustomRevenueTooltip />} />
                <Legend
                  wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
                />
                <Bar
                  dataKey="weekdayRevenue"
                  name="Hari Kerja"
                  fill="#2C1E16"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="weekendRevenue"
                  name="Akhir Pekan"
                  fill="#B86B35"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-5 shadow-[0_6px_18px_-14px_rgba(44,30,22,0.18)] xl:col-span-5">
          <h2 className="font-serif text-lg font-semibold text-[#2C1E16]">
            Peringkat Penjualan per Produk
          </h2>
          <p className="mb-3 text-xs text-[#6E5A4F]">
            Urutan berdasarkan total porsi terjual
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E6DDD0] bg-[#FAF7F2] text-[11px] font-semibold text-[#6E5A4F] uppercase">
                  <th className="px-2.5 py-2">#</th>
                  <th className="px-2.5 py-2">Menu</th>
                  <th className="px-2.5 py-2 text-right">Porsi</th>
                  <th className="px-2.5 py-2 text-right">Omzet</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DA]">
                {(analytics?.product_sales_summary || []).map((prod, idx) => (
                  <tr key={prod.product_id} className="hover:bg-[#FAF7F2]/70">
                    <td className="px-2.5 py-2.5 font-semibold text-[#8A776A] tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="px-2.5 py-2.5">
                      <span className="block font-semibold text-[#2C1E16]">
                        {prod.product_name}
                      </span>
                      <span className="text-[11px] text-[#6E5A4F]">
                        {prod.category}
                      </span>
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-semibold text-[#2C1E16] tabular-nums">
                      {prod.total_qty.toLocaleString("id-ID")}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-semibold text-[#B86B35] tabular-nums">
                      {formatRupiah(prod.total_revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Daftar Menu Unggulan & Kalimat Promosi */}
      <section className="rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-5 shadow-[0_6px_18px_-14px_rgba(44,30,22,0.18)]">
        <div className="mb-4 flex flex-col justify-between gap-3 border-b border-[#EFE7DA] pb-4 md:flex-row md:items-center">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5EAE0] text-[#B86B35]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-serif text-lg font-semibold text-[#2C1E16]">
                Daftar Menu Unggulan &amp; Kalimat Promosi
              </h2>
              <p className="text-xs text-[#6E5A4F]">
                Daftar sajian andalan yang tampil otomatis di layar pelanggan
                sesuai waktu kunjungan.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRefreshPipeline}
            disabled={refreshingPipeline}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#2C1E16] px-4 py-2.5 text-xs font-semibold text-[#FAF7F2] shadow-sm transition hover:bg-[#3F2C21] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw
              className={`h-4 w-4 text-[#E6B38A] ${
                refreshingPipeline ? "animate-spin" : ""
              }`}
            />
            <span>
              {refreshingPipeline
                ? "Memperbarui Menu & Promosi..."
                : "Perbarui Menu Unggulan & Promosi"}
            </span>
          </button>
        </div>

        {pipelineError && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-[#D8B6A0] bg-[#FDF4EE] p-3 text-xs text-[#8D3B1D]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{pipelineError}</span>
          </div>
        )}

        {pipelineResult && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#A9CBB4] bg-[#ECF5EE] p-3.5 text-xs text-[#23663D]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">
                Menu unggulan dan kalimat promosi berhasil diperbarui.
              </p>
              <p className="mt-0.5 tabular-nums">
                Total {pipelineResult.recommendations_count} sajian unggulan
                telah disinkronkan pada{" "}
                {formatWibDateTime(pipelineResult.updated_at)}.
              </p>
            </div>
          </div>
        )}

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <select
            value={slotFilter}
            onChange={(e) => setSlotFilter(e.target.value)}
            aria-label="Filter Waktu Kunjungan"
            className="rounded-full border border-[#DDD2C2] bg-[#FAF7F2] px-3.5 py-1.5 text-xs font-medium text-[#2C1E16] focus:border-[#B86B35] focus:outline-none"
          >
            <option value="Semua">Semua Waktu Kunjungan</option>
            {ORDERED_SLOTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={dayFilter}
            onChange={(e) => setDayFilter(e.target.value)}
            aria-label="Filter Kategori Hari"
            className="rounded-full border border-[#DDD2C2] bg-[#FAF7F2] px-3.5 py-1.5 text-xs font-medium text-[#2C1E16] focus:border-[#B86B35] focus:outline-none"
          >
            <option value="Semua">Semua Hari</option>
            <option value="Weekday">Hari Kerja</option>
            <option value="Weekend">Akhir Pekan</option>
          </select>

          <span className="ml-auto text-xs text-[#6E5A4F] tabular-nums">
            Menampilkan {filteredRecommendations.length} dari{" "}
            {(analytics?.final_recommendations || []).length} menu unggulan
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#EFE7DA]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E6DDD0] bg-[#FAF7F2] text-[11px] font-semibold text-[#6E5A4F] uppercase">
                <th className="px-3 py-2.5">Waktu Kunjungan</th>
                <th className="px-3 py-2.5">Kategori Hari</th>
                <th className="px-3 py-2.5 text-center">Urutan</th>
                <th className="px-3 py-2.5">Menu</th>
                <th className="px-3 py-2.5">Kalimat Promosi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE7DA]">
              {filteredRecommendations.map((rec) => (
                <tr
                  key={rec.rec_id}
                  className="hover:bg-[#FAF7F2]/80 align-top"
                >
                  <td className="px-3 py-2.5 font-semibold text-[#2C1E16]">
                    {rec.time_slot}
                  </td>
                  <td className="px-3 py-2.5 text-[#5A473C]">
                    {rec.day_type === "Weekend" ? "Akhir Pekan" : "Hari Kerja"}
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <span
                      className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold tabular-nums ${
                        rec.rank_order === 1
                          ? "bg-[#2C1E16] text-[#FAF7F2]"
                          : "bg-[#F3EDE3] text-[#2C1E16]"
                      }`}
                    >
                      {rec.rank_order}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="block font-semibold text-[#2C1E16]">
                      {rec.product_name}
                    </span>
                    <span className="text-[11px] text-[#6E5A4F]">
                      {rec.category}
                    </span>
                  </td>
                  <td className="max-w-md px-3 py-2.5 text-[#4B3A2F] italic">
                    {rec.promo_tagline}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
