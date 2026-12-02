import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Banknote,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileDown,
  Minus,
  Plus,
  PlusCircle,
  QrCode,
  RefreshCw,
  Search,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import {
  cancelStaffOrder,
  confirmStaffOrder,
  createOrder,
  fetchProducts,
  fetchStaffOrders,
} from "../../api/client";
import {
  formatRupiah,
  formatTableForOrder,
  formatWibDateTime,
  getPaymentCountdownInfo,
} from "../../utils/formatters";
import { getMenuImageUrl, handleMenuImageError } from "../../utils/menuImages";
import { downloadReceiptPdf } from "../../utils/receiptPdf";

const CATEGORIES = ["Semua", "Kopi", "Non-Kopi", "Roti", "Pastry", "Camilan"];

export default function CashierWorkspace({
  staffPin,
  refreshKey = 0,
  onAuthFailure,
}) {
  const [activeSubTab, setActiveSubTab] = useState("pos");

  // Catalog & Walk-in POS state
  const [products, setProducts] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("Semua");
  const [catalogSearch, setCatalogSearch] = useState("");
  const [posItems, setPosItems] = useState([]);
  const [customerName, setCustomerName] = useState("");
  const [tableInput, setTableInput] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [paidImmediately, setPaidImmediately] = useState(true);
  const [cashPaidInput, setCashPaidInput] = useState("");
  const [posSubmitting, setPosSubmitting] = useState(false);
  const [posError, setPosError] = useState("");
  const [lastCreatedTx, setLastCreatedTx] = useState(null);

  // Order queue state
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [confirmingId, setConfirmingId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadOrders = useCallback(
    async (silent = false) => {
      if (!silent) setOrdersLoading(true);
      try {
        const data = await fetchStaffOrders(staffPin, 200);
        setOrders(Array.isArray(data) ? data : []);
        setOrdersError("");
      } catch (err) {
        const msg = err?.message || "Gagal memuat antrean pesanan.";
        setOrdersError(msg);
        if (msg.toLowerCase().includes("x-staff-pin")) {
          onAuthFailure?.();
        }
      } finally {
        if (!silent) setOrdersLoading(false);
      }
    },
    [staffPin, onAuthFailure]
  );

  useEffect(() => {
    let active = true;
    fetchProducts()
      .then((data) => {
        if (active) setProducts(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (active) setProducts([]);
      });
    loadOrders(false);

    const timer = setInterval(() => {
      loadOrders(true);
    }, 10000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [loadOrders, refreshKey]);

  useEffect(() => {
    if (activeSubTab !== "queue") return undefined;
    const tickId = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(tickId);
  }, [activeSubTab]);

  const posQtyMap = useMemo(() => {
    const map = {};
    posItems.forEach((item) => {
      map[item.product_id] = item.qty;
    });
    return map;
  }, [posItems]);

  const posTotal = useMemo(
    () => posItems.reduce((sum, item) => sum + item.price * item.qty, 0),
    [posItems]
  );

  const cashPaidNumber = useMemo(() => {
    const digitsOnly = String(cashPaidInput || "").replace(/\D/g, "");
    return digitsOnly ? Number(digitsOnly) : 0;
  }, [cashPaidInput]);

  const isCashSettlementMode = paymentMethod === "CASH" && paidImmediately;
  const isCashInsufficient =
    isCashSettlementMode && posTotal > 0 && cashPaidNumber < posTotal;
  const cashShortfall = Math.max(0, posTotal - cashPaidNumber);
  const cashChange = Math.max(0, cashPaidNumber - posTotal);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat =
        selectedCategory === "Semua" || p.category === selectedCategory;
      const matchesSearch =
        !q ||
        p.product_name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.short_desc.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [products, selectedCategory, catalogSearch]);

  const updatePosItemQty = (prod, nextQty) => {
    setPosItems((prev) => {
      if (nextQty <= 0) {
        return prev.filter((i) => i.product_id !== prod.product_id);
      }
      const exists = prev.some((i) => i.product_id === prod.product_id);
      if (exists) {
        return prev.map((i) =>
          i.product_id === prod.product_id ? { ...i, qty: nextQty } : i
        );
      }
      return [
        ...prev,
        {
          product_id: prod.product_id,
          product_name: prod.product_name,
          price: prod.price,
          qty: nextQty,
        },
      ];
    });
  };

  const handlePosSubmit = async (e) => {
    e.preventDefault();
    setPosError("");
    setLastCreatedTx(null);

    const trimmedName = customerName.trim();
    if (!trimmedName) {
      setPosError("Mohon isi nama pelanggan.");
      return;
    }
    if (posItems.length === 0) {
      setPosError("Pilih minimal satu menu terlebih dahulu.");
      return;
    }
    if (isCashInsufficient) {
      setPosError(
        `Nominal uang tunai kurang sebesar ${formatRupiah(cashShortfall)}.`
      );
      return;
    }

    setPosSubmitting(true);
    try {
      const created = await createOrder({
        customer_name: trimmedName,
        table_number: formatTableForOrder(tableInput),
        payment_method: paymentMethod,
        paid_immediately: paymentMethod === "CASH" ? paidImmediately : false,
        amount_paid:
          paymentMethod === "CASH" && paidImmediately
            ? cashPaidNumber
            : undefined,
        items: posItems.map((i) => ({
          product_id: i.product_id,
          qty: i.qty,
        })),
      });

      const receiptPaymentInfo =
        created.payment_method === "CASH" && created.amount_paid != null
          ? {
              cashPaid: created.amount_paid,
              changeAmount: created.change_amount ?? 0,
            }
          : null;

      setLastCreatedTx({
        order: created,
        paymentInfo: receiptPaymentInfo,
      });
      setPosItems([]);
      setCustomerName("");
      setTableInput("");
      setCashPaidInput("");
      await loadOrders(true);
    } catch (err) {
      setPosError(err?.message || "Gagal membuat pesanan walk-in.");
    } finally {
      setPosSubmitting(false);
    }
  };

  const handleConfirmPayment = async (orderId) => {
    setConfirmingId(orderId);
    try {
      const updated = await confirmStaffOrder(staffPin, orderId);
      setOrders((prev) =>
        prev.map((o) => (o.order_id === orderId ? updated : o))
      );
    } catch (err) {
      setOrdersError(err?.message || "Gagal mengonfirmasi pembayaran.");
      await loadOrders(true);
    } finally {
      setConfirmingId(null);
    }
  };

  const handleCancelOrder = async (orderId) => {
    setCancellingId(orderId);
    try {
      const updated = await cancelStaffOrder(staffPin, orderId);
      setOrders((prev) =>
        prev.map((o) => (o.order_id === orderId ? updated : o))
      );
    } catch (err) {
      setOrdersError(err?.message || "Gagal membatalkan pesanan.");
      await loadOrders(true);
    } finally {
      setCancellingId(null);
    }
  };

  const unpaidCount = useMemo(
    () => orders.filter((o) => o.status === "UNPAID").length,
    [orders]
  );
  const paidCount = useMemo(
    () => orders.filter((o) => o.status === "PAID").length,
    [orders]
  );
  const cancelledCount = useMemo(
    () => orders.filter((o) => o.status === "CANCELLED").length,
    [orders]
  );

  const visibleOrders = useMemo(() => {
    if (statusFilter === "UNPAID") {
      return orders.filter((o) => o.status === "UNPAID");
    }
    if (statusFilter === "PAID") {
      return orders.filter((o) => o.status === "PAID");
    }
    if (statusFilter === "CANCELLED") {
      return orders.filter((o) => o.status === "CANCELLED");
    }
    return orders;
  }, [orders, statusFilter]);

  return (
    <div className="space-y-5">
      {/* Sub-Tab Bar Lebar Penuh */}
      <div className="flex flex-wrap gap-2.5 rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-2 shadow-2xs">
        <button
          type="button"
          onClick={() => setActiveSubTab("pos")}
          className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition sm:flex-none sm:text-sm cursor-pointer ${
            activeSubTab === "pos"
              ? "bg-[#2C1E16] text-[#FAF7F2] shadow-xs"
              : "text-[#5A473C] hover:bg-[#FAF7F2] hover:text-[#2C1E16]"
          }`}
        >
          <PlusCircle className="h-4 w-4 text-[#E6B38A]" />
          <span>Input Pesanan Baru (POS)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab("queue")}
          className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition sm:flex-none sm:text-sm cursor-pointer ${
            activeSubTab === "queue"
              ? "bg-[#2C1E16] text-[#FAF7F2] shadow-xs"
              : "text-[#5A473C] hover:bg-[#FAF7F2] hover:text-[#2C1E16]"
          }`}
        >
          <ClipboardList className="h-4 w-4 text-[#B86B35]" />
          <span>Konfirmasi &amp; Antrean Pesanan</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
              unpaidCount > 0
                ? "bg-[#B86B35] text-white"
                : "bg-[#EFE7DA] text-[#5A473C]"
            }`}
          >
            {unpaidCount} UNPAID
          </span>
        </button>
      </div>

      {/* Sub-tab 1: Input Pesanan Baru (POS) */}
      {activeSubTab === "pos" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.85fr_1fr]">
          {/* Kiri ~65%: Grid Kartu Menu Bergambar */}
          <section className="rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-5 shadow-[0_6px_20px_-14px_rgba(44,30,22,0.2)]">
            <div className="mb-4 flex flex-col justify-between gap-3 border-b border-[#EFE7DA] pb-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-serif text-lg font-semibold text-[#2C1E16]">
                  Katalog Sajian Kasir
                </h2>
                <p className="text-xs text-[#6E5A4F]">
                  Pilih menu dan atur kuantitas untuk pesanan walk-in.
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8A776A]" />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Cari menu..."
                  className="w-full rounded-full border border-[#DDD2C2] bg-[#FAF7F2] py-2 pr-8 pl-9 text-xs text-[#2C1E16] placeholder:text-[#A59486] focus:border-[#B86B35] focus:outline-none"
                />
                {catalogSearch && (
                  <button
                    type="button"
                    onClick={() => setCatalogSearch("")}
                    aria-label="Hapus pencarian menu"
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-[#8A776A] hover:text-[#2C1E16] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="mb-4 flex flex-wrap gap-2">
              {CATEGORIES.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`rounded-full px-3.5 py-1 text-xs font-semibold transition cursor-pointer ${
                    selectedCategory === category
                      ? "bg-[#2C1E16] text-[#FAF7F2]"
                      : "border border-[#DDD2C2] bg-[#FAF7F2] text-[#5A473C] hover:border-[#B86B35]/60"
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredCatalog.map((prod) => {
                const qty = posQtyMap[prod.product_id] || 0;
                return (
                  <article
                    key={prod.product_id}
                    className={`flex flex-col justify-between overflow-hidden rounded-xl border transition ${
                      qty > 0
                        ? "border-[#B86B35] bg-[#FAF7F2] ring-1 ring-[#B86B35]/30"
                        : "border-[#E6DDD0] bg-[#FAF7F2] hover:border-[#C9B9A5]"
                    }`}
                  >
                    <div>
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F3EDE3]">
                        <img
                          src={getMenuImageUrl(
                            prod.product_name,
                            prod.category,
                            prod.image_url
                          )}
                          alt={prod.product_name}
                          loading="lazy"
                          onError={(e) =>
                            handleMenuImageError(e, prod.category)
                          }
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute top-2 left-2 rounded-full border border-[#E6DDD0] bg-[#FAF7F2]/95 px-2 py-0.5 text-[10px] font-semibold text-[#5A473C]">
                          {prod.category}
                        </span>
                      </div>

                      <div className="p-3 pb-0">
                        <h3 className="font-serif text-sm font-semibold leading-snug text-[#2C1E16]">
                          {prod.product_name}
                        </h3>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#6E5A4F] line-clamp-2">
                          {prod.short_desc}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-[#E6DDD0] px-3 py-2.5">
                      <span className="text-xs font-bold text-[#2C1E16] tabular-nums">
                        {formatRupiah(prod.price)}
                      </span>

                      {qty === 0 ? (
                        <button
                          type="button"
                          onClick={() => updatePosItemQty(prod, 1)}
                          className="inline-flex items-center gap-1 rounded-full bg-[#B86B35] px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-[#9E5727] cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Tambah</span>
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD2C2] bg-[#FFFDF9] p-0.5">
                          <button
                            type="button"
                            onClick={() => updatePosItemQty(prod, qty - 1)}
                            aria-label={`Kurangi ${prod.product_name}`}
                            className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FAF7F2] text-[#2C1E16] hover:bg-[#EFE7DA] cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="min-w-4 text-center text-xs font-bold tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updatePosItemQty(prod, qty + 1)}
                            aria-label={`Tambah ${prod.product_name}`}
                            className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2C1E16] text-white hover:bg-[#463125] cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Kanan ~35%: Panel Ringkasan & Pembayaran */}
          <aside className="rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-5 shadow-[0_6px_20px_-14px_rgba(44,30,22,0.2)]">
            <div className="mb-4 flex items-center justify-between border-b border-[#EFE7DA] pb-3">
              <h2 className="font-serif text-lg font-semibold text-[#2C1E16]">
                Ringkasan &amp; Pembayaran
              </h2>
              {posItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPosItems([])}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#8D3B1D] hover:underline cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Kosongkan</span>
                </button>
              )}
            </div>

            {posItems.length === 0 ? (
              <div className="mb-4 rounded-xl border border-dashed border-[#DDD2C2] bg-[#FAF7F2] p-5 text-center text-xs text-[#6E5A4F]">
                Belum ada item dipilih. Klik tombol Tambah pada kartu menu di
                sebelah kiri.
              </div>
            ) : (
              <div className="mb-4 space-y-2 rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] p-3.5">
                {posItems.map((item) => (
                  <div
                    key={item.product_id}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-[#2C1E16]">
                        {item.product_name}
                      </p>
                      <p className="text-[11px] text-[#6E5A4F] tabular-nums">
                        {item.qty}&times; {formatRupiah(item.price)}
                      </p>
                    </div>
                    <span className="font-bold text-[#2C1E16] tabular-nums">
                      {formatRupiah(item.price * item.qty)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="mb-4 flex items-center justify-between rounded-xl border border-[#E6DDD0] bg-[#F3EDE3]/70 px-4 py-3">
              <span className="text-xs font-semibold tracking-wide text-[#5A473C] uppercase">
                Total Tagihan
              </span>
              <span className="font-serif text-xl font-bold text-[#B86B35] tabular-nums">
                {formatRupiah(posTotal)}
              </span>
            </div>

            <form onSubmit={handlePosSubmit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="pos-customer-name"
                  className="mb-1 block text-xs font-semibold text-[#2C1E16]"
                >
                  Nama Pelanggan
                </label>
                <input
                  id="pos-customer-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    if (posError) setPosError("");
                  }}
                  placeholder="Nama pelanggan walk-in"
                  maxLength={80}
                  className="w-full rounded-xl border border-[#DDD2C2] bg-[#FAF7F2] px-3 py-2 text-xs text-[#2C1E16] focus:border-[#B86B35] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="pos-table-input"
                  className="mb-1 block text-xs font-semibold text-[#2C1E16]"
                >
                  Nomor Meja / Takeaway
                </label>
                <input
                  id="pos-table-input"
                  type="text"
                  value={tableInput}
                  onChange={(e) => setTableInput(e.target.value)}
                  placeholder="01"
                  maxLength={20}
                  className="w-full rounded-xl border border-[#DDD2C2] bg-[#FAF7F2] px-3 py-2 text-xs text-[#2C1E16] placeholder:text-[#A59486] focus:border-[#B86B35] focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-[#6E5A4F]">
                  Ketik 2 digit nomor meja (contoh: 01, 07, 12) atau tulis
                  Takeaway
                </p>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-semibold text-[#2C1E16]">
                  Metode Pembayaran
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("CASH")}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                      paymentMethod === "CASH"
                        ? "border-[#B86B35] bg-[#F5EAE0] text-[#2C1E16]"
                        : "border-[#DDD2C2] bg-[#FAF7F2] text-[#6E5A4F]"
                    }`}
                  >
                    <Banknote className="h-4 w-4 text-[#B86B35]" />
                    <span>Tunai (CASH)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("QRIS")}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                      paymentMethod === "QRIS"
                        ? "border-[#B86B35] bg-[#F5EAE0] text-[#2C1E16]"
                        : "border-[#DDD2C2] bg-[#FAF7F2] text-[#6E5A4F]"
                    }`}
                  >
                    <QrCode className="h-4 w-4 text-[#B86B35]" />
                    <span>QRIS</span>
                  </button>
                </div>
              </div>

              {paymentMethod === "CASH" && (
                <div className="space-y-3 rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] p-3.5">
                  <label className="flex items-start gap-2.5 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={paidImmediately}
                      onChange={(e) => setPaidImmediately(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded accent-[#B86B35]"
                    />
                    <span>
                      <span className="block font-semibold text-[#2C1E16]">
                        Terima Uang Tunai / Langsung Lunas
                      </span>
                      <span className="text-[11px] text-[#6E5A4F]">
                        Centang jika uang tunai sudah diterima langsung di
                        kasir.
                      </span>
                    </span>
                  </label>

                  <div>
                    <label
                      htmlFor="pos-cash-paid"
                      className="mb-1 block text-xs font-semibold text-[#2C1E16]"
                    >
                      Uang Tunai Dibayar (Rp)
                    </label>
                    <input
                      id="pos-cash-paid"
                      type="number"
                      min="0"
                      step="1000"
                      value={cashPaidInput}
                      onChange={(e) => setCashPaidInput(e.target.value)}
                      placeholder="0"
                      className="w-full rounded-xl border border-[#DDD2C2] bg-[#FFFDF9] px-3 py-2 text-sm font-semibold text-[#2C1E16] tabular-nums focus:border-[#B86B35] focus:outline-none"
                    />
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCashPaidInput(String(posTotal))}
                        className="rounded-full border border-[#DDD2C2] bg-[#FFFDF9] px-2.5 py-1 text-[11px] font-semibold text-[#2C1E16] transition hover:border-[#B86B35] cursor-pointer"
                      >
                        Uang Pas
                      </button>
                      <button
                        type="button"
                        onClick={() => setCashPaidInput("50000")}
                        className="rounded-full border border-[#DDD2C2] bg-[#FFFDF9] px-2.5 py-1 text-[11px] font-semibold text-[#2C1E16] transition hover:border-[#B86B35] cursor-pointer"
                      >
                        Rp 50.000
                      </button>
                      <button
                        type="button"
                        onClick={() => setCashPaidInput("100000")}
                        className="rounded-full border border-[#DDD2C2] bg-[#FFFDF9] px-2.5 py-1 text-[11px] font-semibold text-[#2C1E16] transition hover:border-[#B86B35] cursor-pointer"
                      >
                        Rp 100.000
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#E6DDD0] pt-2.5 text-xs">
                    <span className="font-semibold text-[#5A473C]">
                      Kembalian (Rp)
                    </span>
                    <span
                      className={`text-sm font-bold tabular-nums ${
                        isCashInsufficient
                          ? "text-[#8D3B1D]"
                          : "text-[#23663D]"
                      }`}
                    >
                      {formatRupiah(cashChange)}
                    </span>
                  </div>

                  {isCashInsufficient && (
                    <div className="flex items-start gap-2 rounded-lg border border-[#D8B6A0] bg-[#FDF4EE] p-2.5 text-[11px] text-[#8D3B1D]">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>
                        Uang tunai kurang{" "}
                        <span className="font-bold tabular-nums">
                          {formatRupiah(cashShortfall)}
                        </span>{" "}
                        dari total tagihan.
                      </span>
                    </div>
                  )}
                </div>
              )}

              {posError && (
                <div className="flex items-start gap-2 rounded-xl border border-[#D8B6A0] bg-[#FDF4EE] p-2.5 text-xs text-[#8D3B1D]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{posError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={posSubmitting || isCashInsufficient}
                className="w-full rounded-full bg-[#B86B35] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#9E5727] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm cursor-pointer"
              >
                {posSubmitting ? "Menyimpan Pesanan..." : "Buat Pesanan"}
              </button>
            </form>

            {lastCreatedTx && (
              <div
                className={`mt-4 rounded-xl border p-4 text-xs ${
                  lastCreatedTx.order.status === "PAID"
                    ? "border-[#A9CBB4] bg-[#ECF5EE] text-[#23663D]"
                    : "border-[#E3C193] bg-[#FCF1E2] text-[#9A4F1B]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-bold">
                    {lastCreatedTx.order.status === "PAID" ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <Clock className="h-4 w-4 shrink-0" />
                    )}
                    <span>
                      Transaksi {lastCreatedTx.order.order_code} Berhasil
                    </span>
                  </div>
                  <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold uppercase">
                    {lastCreatedTx.order.status === "PAID"
                      ? "LUNAS"
                      : "UNPAID"}
                  </span>
                </div>

                <dl className="mt-2.5 space-y-1 text-[11px]">
                  <div className="flex justify-between">
                    <dt>Pelanggan / Meja</dt>
                    <dd className="font-semibold">
                      {lastCreatedTx.order.customer_name} &middot;{" "}
                      {lastCreatedTx.order.table_number}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Total Tagihan</dt>
                    <dd className="font-bold tabular-nums">
                      {formatRupiah(lastCreatedTx.order.total_amount)}
                    </dd>
                  </div>
                  {lastCreatedTx.paymentInfo && (
                    <>
                      <div className="flex justify-between">
                        <dt>Uang Tunai Dibayar</dt>
                        <dd className="font-semibold tabular-nums">
                          {formatRupiah(lastCreatedTx.paymentInfo.cashPaid)}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Kembalian</dt>
                        <dd className="font-bold tabular-nums">
                          {formatRupiah(lastCreatedTx.paymentInfo.changeAmount)}
                        </dd>
                      </div>
                    </>
                  )}
                </dl>

                {lastCreatedTx.order.status === "PAID" && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadReceiptPdf(
                        lastCreatedTx.order,
                        lastCreatedTx.paymentInfo
                      )
                    }
                    className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-full bg-[#2C1E16] px-3.5 py-2 text-xs font-semibold text-[#FAF7F2] shadow-2xs transition hover:bg-[#3F2C21] cursor-pointer"
                  >
                    <FileDown className="h-3.5 w-3.5 text-[#E6B38A]" />
                    <span>Unduh Struk PDF</span>
                  </button>
                )}
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Sub-tab 2: Konfirmasi & Antrean Pesanan */}
      {activeSubTab === "queue" && (
        <section className="rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-5 shadow-[0_6px_20px_-14px_rgba(44,30,22,0.2)]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE7DA] pb-3">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-[#B86B35]" />
              <div>
                <h2 className="font-serif text-lg font-semibold text-[#2C1E16]">
                  Konfirmasi &amp; Antrean Pesanan
                </h2>
                <p className="text-xs text-[#6E5A4F]">
                  Otomatis diperbarui setiap 10 detik. Prioritas pesanan UNPAID
                  di paling atas.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => loadOrders(false)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD2C2] bg-[#FAF7F2] px-3.5 py-1.5 text-xs font-semibold text-[#2C1E16] transition hover:border-[#B86B35] cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#B86B35] ${
                  ordersLoading ? "animate-spin" : ""
                }`}
              />
              <span>Segarkan</span>
            </button>
          </div>

          <div className="mb-4 flex flex-wrap gap-2">
            {[
              { key: "ALL", label: `Semua (${orders.length})` },
              { key: "UNPAID", label: `Menunggu Tunai (${unpaidCount})` },
              { key: "PAID", label: `Lunas (${paidCount})` },
              { key: "CANCELLED", label: `Dibatalkan (${cancelledCount})` },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition cursor-pointer ${
                  statusFilter === tab.key
                    ? "bg-[#2C1E16] text-[#FAF7F2]"
                    : "border border-[#DDD2C2] bg-[#FAF7F2] text-[#6E5A4F] hover:text-[#2C1E16]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {ordersError && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-[#D8B6A0] bg-[#FDF4EE] p-3 text-xs text-[#8D3B1D]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{ordersError}</span>
            </div>
          )}

          {ordersLoading && orders.length === 0 ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-24 animate-pulse rounded-xl border border-[#EFE7DA] bg-[#F3EDE3]"
                />
              ))}
            </div>
          ) : visibleOrders.length === 0 ? (
            <div className="rounded-xl border border-[#EFE7DA] bg-[#FAF7F2] p-8 text-center text-xs text-[#6E5A4F]">
              Belum ada transaksi pada filter ini.
            </div>
          ) : (
            <div className="space-y-3">
              {visibleOrders.map((order) => {
                const isUnpaid = order.status === "UNPAID";
                const isPaid = order.status === "PAID";
                const isCancelled = order.status === "CANCELLED";
                const countdown = isUnpaid
                  ? getPaymentCountdownInfo(order.created_at, nowMs)
                  : null;

                return (
                  <article
                    key={order.order_id}
                    className={`rounded-xl border p-4 transition ${
                      isUnpaid
                        ? countdown?.isExpired
                          ? "border-[#D67F6E] bg-[#FDF1EE]"
                          : "border-[#D99A4E] bg-[#FCF4E6]/70"
                        : isCancelled
                        ? "border-[#E0B5AE] bg-[#F7E4E1]/50 opacity-85"
                        : "border-[#E6DDD0] bg-[#FAF7F2]"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-serif text-base font-bold text-[#2C1E16]">
                            {order.order_code}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                              isUnpaid
                                ? "bg-[#F5DEC0] text-[#8F4A14]"
                                : isCancelled
                                ? "bg-[#F7E4E1] text-[#8D2F23]"
                                : "bg-[#E2EFE5] text-[#23663D]"
                            }`}
                          >
                            {isUnpaid ? (
                              <Clock className="h-3 w-3" />
                            ) : isCancelled ? (
                              <XCircle className="h-3 w-3" />
                            ) : (
                              <CheckCircle2 className="h-3 w-3" />
                            )}
                            <span>
                              {isUnpaid
                                ? "UNPAID"
                                : isCancelled
                                ? "DIBATALKAN"
                                : "LUNAS"}
                            </span>
                          </span>
                          <span className="rounded-full border border-[#DDD2C2] bg-[#FFFDF9] px-2 py-0.5 text-[11px] font-medium text-[#5A473C]">
                            {order.payment_method}
                          </span>
                          {isUnpaid && countdown && (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                                countdown.isExpired
                                  ? "bg-[#8D2F23] text-white"
                                  : "border border-[#D99A4E] bg-[#FFFDF9] text-[#8F4A14]"
                              }`}
                            >
                              {countdown.isExpired ? (
                                <>
                                  <AlertTriangle className="h-3 w-3" />
                                  <span>Kedaluwarsa</span>
                                </>
                              ) : (
                                <>
                                  <Clock className="h-3 w-3" />
                                  <span>Sisa {countdown.formatted}</span>
                                </>
                              )}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-[#6E5A4F]">
                          <span className="font-semibold text-[#2C1E16]">
                            {order.customer_name}
                          </span>{" "}
                          &middot; {order.table_number} &middot;{" "}
                          <span className="tabular-nums">
                            {formatWibDateTime(order.created_at)}
                          </span>
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="text-sm font-bold text-[#2C1E16] tabular-nums">
                          {formatRupiah(order.total_amount)}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 border-t border-[#E6DDD0]/80 pt-2.5 text-xs text-[#5A473C]">
                      {order.items?.map((item) => (
                        <span key={`${order.order_id}-${item.product_id}`}>
                          <span className="font-semibold text-[#2C1E16] tabular-nums">
                            {item.qty}&times;
                          </span>{" "}
                          {item.product_name}
                        </span>
                      ))}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                      {isPaid && (
                        <button
                          type="button"
                          onClick={() => downloadReceiptPdf(order)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD2C2] bg-[#FFFDF9] px-3 py-1.5 text-xs font-semibold text-[#2C1E16] transition hover:border-[#B86B35] cursor-pointer"
                        >
                          <FileDown className="h-3.5 w-3.5 text-[#B86B35]" />
                          <span>Unduh Struk PDF</span>
                        </button>
                      )}

                      {isUnpaid && !countdown?.isExpired && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleCancelOrder(order.order_id)}
                            disabled={
                              cancellingId === order.order_id ||
                              confirmingId === order.order_id
                            }
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#E0B5AE] bg-[#FDF4F2] px-3.5 py-1.5 text-xs font-semibold text-[#8D2F23] transition hover:bg-[#F7E4E1] disabled:opacity-60 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>
                              {cancellingId === order.order_id
                                ? "Membatalkan..."
                                : "Batalkan"}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleConfirmPayment(order.order_id)}
                            disabled={
                              confirmingId === order.order_id ||
                              cancellingId === order.order_id
                            }
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#2C1E16] px-3.5 py-1.5 text-xs font-semibold text-[#FAF7F2] shadow-2xs transition hover:bg-[#3F2C21] disabled:opacity-60 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#E6B38A]" />
                            <span>
                              {confirmingId === order.order_id
                                ? "Memproses..."
                                : "ACC Pembayaran Tunai"}
                            </span>
                          </button>
                        </>
                      )}

                      {isUnpaid && countdown?.isExpired && (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E0B5AE] bg-[#F7E4E1] px-3 py-1 text-[11px] font-semibold text-[#8D2F23]">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>
                            Pesanan telah kedaluwarsa (melewati batas waktu 15
                            menit)
                          </span>
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
