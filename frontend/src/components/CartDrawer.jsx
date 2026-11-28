import { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  Minus,
  Plus,
  QrCode,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { formatRupiah, formatTableForOrder } from "../utils/formatters";

// Deterministic QR-like decorative matrix for realistic QRIS preview
const QR_PATTERN = [
  "11111110101101111111",
  "10000010010101000001",
  "10111010111001011101",
  "10111010010101011101",
  "10111010101101011101",
  "10000010110001000001",
  "11111110101011111111",
  "00000000110100000000",
  "10110111011011010110",
  "01011000101100101101",
  "11001110110011100100",
  "00110011001101011011",
  "00000000110100101100",
  "11111110101011010011",
  "10000010011100101101",
  "10111010110011011010",
  "10111010011010110101",
  "10111010100101101011",
  "10000010110110010100",
  "11111110011011101011",
];

function SimulatedQrisCard({ totalAmount }) {
  return (
    <div className="mt-3 rounded-xl border border-[#DDD2C2] bg-[#FAF7F2] p-4 text-center">
      <div className="mb-2 flex items-center justify-between text-[11px] font-semibold tracking-wide text-[#6E5A4F] uppercase">
        <span>QRIS Nasional</span>
        <span>Kala Seduh Coffee</span>
      </div>
      <div className="mx-auto inline-block rounded-lg border border-[#E6DDD0] bg-white p-3 shadow-2xs">
        <svg
          viewBox="0 0 20 20"
          className="h-36 w-36"
          role="img"
          aria-label="Simulasi Kode QR QRIS Kala Seduh"
        >
          <rect width="20" height="20" fill="#FFFFFF" />
          {QR_PATTERN.map((row, rIdx) =>
            row.split("").map((cell, cIdx) =>
              cell === "1" ? (
                <rect
                  key={`${rIdx}-${cIdx}`}
                  x={cIdx}
                  y={rIdx}
                  width="1"
                  height="1"
                  fill="#2C1E16"
                />
              ) : null
            )
          )}
        </svg>
      </div>
      <p className="mt-2.5 text-xs font-medium text-[#2C1E16]">
        Nominal Tagihan:{" "}
        <span className="font-bold text-[#B86B35] tabular-nums">
          {formatRupiah(totalAmount)}
        </span>
      </p>
      <p className="mt-0.5 text-[11px] text-[#6E5A4F]">
        Konfirmasi pembayaran diproses instan begitu Anda menekan tombol pesan.
      </p>
    </div>
  );
}

export default function CartDrawer({
  isOpen,
  onClose,
  cartItems,
  tableInput,
  onTableChange,
  onUpdateQty,
  onRemoveItem,
  onSubmitOrder,
  submitting,
  submitError,
}) {
  const [customerName, setCustomerName] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("QRIS");
  const [validationError, setValidationError] = useState("");

  if (!isOpen) return null;

  const totalAmount = cartItems.reduce(
    (sum, item) => sum + item.price * item.qty,
    0
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setValidationError("");

    const trimmedName = customerName.trim();
    if (!trimmedName) {
      setValidationError("Mohon isi nama pemesan terlebih dahulu.");
      return;
    }
    if (cartItems.length === 0) {
      setValidationError("Keranjang masih kosong.");
      return;
    }

    await onSubmitOrder({
      customer_name: trimmedName,
      table_number: formatTableForOrder(tableInput),
      payment_method: paymentMethod,
      items: cartItems.map((item) => ({
        product_id: item.product_id,
        qty: item.qty,
      })),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#2C1E16]/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Laci Keranjang dan Checkout"
    >
      <div className="flex h-full w-full max-w-md flex-col overflow-x-hidden border-l border-[#E6DDD0] bg-[#FAF7F2] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E6DDD0] bg-[#FFFDF9] px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#B86B35]" />
            <div>
              <h2 className="font-serif text-lg font-semibold text-[#2C1E16]">
                Keranjang Pesanan
              </h2>
              <p className="text-xs text-[#6E5A4F]">
                {cartItems.reduce((acc, i) => acc + i.qty, 0)} item dipilih
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup keranjang"
            className="rounded-full p-1.5 text-[#6E5A4F] transition hover:bg-[#F3EDE3] hover:text-[#2C1E16] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          {cartItems.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#F3EDE3] text-[#B86B35]">
                <ShoppingBag className="h-6 w-6" />
              </div>
              <p className="font-serif text-lg font-medium text-[#2C1E16]">
                Keranjang Anda masih kosong
              </p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#6E5A4F]">
                Pilih menu rekomendasi atau jelajahi katalog kami untuk mulai
                membuat pesanan.
              </p>
            </div>
          ) : (
            <form id="checkout-form" onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2.5">
                {cartItems.map((item) => (
                  <div
                    key={item.product_id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E6DDD0] bg-[#FFFDF9] p-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-serif text-sm font-semibold text-[#2C1E16]">
                        {item.product_name}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#6E5A4F] tabular-nums">
                        {formatRupiah(item.price)} &times; {item.qty} ={" "}
                        <span className="font-semibold text-[#2C1E16]">
                          {formatRupiah(item.price * item.qty)}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <div className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD2C2] bg-[#FAF7F2] p-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQty(item.product_id, item.qty - 1)
                          }
                          aria-label={`Kurangi ${item.product_name}`}
                          className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FFFDF9] text-[#2C1E16] hover:bg-[#EFE7DA] cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-4 text-center text-xs font-bold tabular-nums">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQty(item.product_id, item.qty + 1)
                          }
                          aria-label={`Tambah ${item.product_name}`}
                          className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2C1E16] text-white hover:bg-[#463125] cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.product_id)}
                        aria-label={`Hapus ${item.product_name}`}
                        className="rounded-full p-1.5 text-[#9D8D80] transition hover:bg-[#FDF4EE] hover:text-[#9E3F24] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3 rounded-xl border border-[#E6DDD0] bg-[#FFFDF9] p-4">
                <div>
                  <label
                    htmlFor="customer-name-input"
                    className="mb-1 block text-xs font-semibold text-[#2C1E16]"
                  >
                    Nama Pemesan
                  </label>
                  <input
                    id="customer-name-input"
                    type="text"
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      if (validationError) setValidationError("");
                    }}
                    placeholder="Contoh: Nadia"
                    maxLength={80}
                    className="w-full rounded-lg border border-[#DDD2C2] bg-[#FAF7F2] px-3 py-2 text-sm text-[#2C1E16] placeholder:text-[#A59486] focus:border-[#B86B35] focus:ring-2 focus:ring-[#B86B35]/20 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="table-input-drawer"
                    className="mb-1 block text-xs font-semibold text-[#2C1E16]"
                  >
                    Nomor Meja / Takeaway
                  </label>
                  <input
                    id="table-input-drawer"
                    type="text"
                    value={tableInput}
                    onChange={(e) => onTableChange(e.target.value)}
                    placeholder="01"
                    maxLength={20}
                    className="w-full rounded-lg border border-[#DDD2C2] bg-[#FAF7F2] px-3 py-2 text-sm text-[#2C1E16] placeholder:text-[#A59486] focus:border-[#B86B35] focus:ring-2 focus:ring-[#B86B35]/20 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-[#6E5A4F]">
                    Masukkan 2 digit nomor meja (contoh: 01, 07) atau ketik
                    Takeaway.
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[#E6DDD0] bg-[#FFFDF9] p-4">
                <p className="mb-2.5 text-xs font-semibold text-[#2C1E16]">
                  Metode Pembayaran
                </p>
                <div className="grid grid-cols-1 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("QRIS")}
                    className={`flex items-start gap-3 rounded-xl border p-3 text-left transition cursor-pointer ${
                      paymentMethod === "QRIS"
                        ? "border-[#B86B35] bg-[#F5EAE0]/60 ring-1 ring-[#B86B35]/40"
                        : "border-[#E6DDD0] bg-[#FAF7F2] hover:border-[#C9B9A5]"
                    }`}
                  >
                    <QrCode className="mt-0.5 h-5 w-5 shrink-0 text-[#B86B35]" />
                    <div>
                      <span className="block text-sm font-semibold text-[#2C1E16]">
                        QRIS (Konfirmasi Instan)
                      </span>
                      <span className="mt-0.5 block text-xs text-[#6E5A4F]">
                        Pindai QR dan status langsung tercatat lunas.
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod("CASH")}
                    className={`flex items-start gap-3 rounded-xl border p-3 text-left transition cursor-pointer ${
                      paymentMethod === "CASH"
                        ? "border-[#B86B35] bg-[#F5EAE0]/60 ring-1 ring-[#B86B35]/40"
                        : "border-[#E6DDD0] bg-[#FAF7F2] hover:border-[#C9B9A5]"
                    }`}
                  >
                    <Banknote className="mt-0.5 h-5 w-5 shrink-0 text-[#B86B35]" />
                    <div>
                      <span className="block text-sm font-semibold text-[#2C1E16]">
                        Tunai di Kasir (Bayar di Meja Kasir)
                      </span>
                      <span className="mt-0.5 block text-xs text-[#6E5A4F]">
                        Tunjukkan kode pesanan di kasir untuk pelunasan tunai.
                      </span>
                    </div>
                  </button>
                </div>

                {paymentMethod === "QRIS" && (
                  <SimulatedQrisCard totalAmount={totalAmount} />
                )}
              </div>

              {(validationError || submitError) && (
                <div className="flex items-start gap-2 rounded-xl border border-[#D8B6A0] bg-[#FDF4EE] p-3 text-xs text-[#8D3B1D]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{validationError || submitError}</span>
                </div>
              )}
            </form>
          )}
        </div>

        {cartItems.length > 0 && (
          <div className="border-t border-[#E6DDD0] bg-[#FFFDF9] px-5 py-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-medium text-[#6E5A4F]">
                Total Pembayaran
              </span>
              <span className="text-xl font-bold text-[#2C1E16] tabular-nums">
                {formatRupiah(totalAmount)}
              </span>
            </div>
            <button
              type="submit"
              form="checkout-form"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#2C1E16] px-5 py-3 text-sm font-semibold text-[#FAF7F2] shadow-sm transition hover:bg-[#3F2C21] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
            >
              <span>
                {submitting ? "Memproses Pesanan..." : "Kirim Pesanan"}
              </span>
              {!submitting && <ArrowRight className="h-4 w-4 text-[#E6B38A]" />}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
