import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileDown,
  RefreshCw,
  X,
  XCircle,
} from "lucide-react";
import { fetchOrderByCode } from "../api/client";
import {
  formatRupiah,
  formatWibDateTime,
  getPaymentCountdownInfo,
} from "../utils/formatters";
import { downloadReceiptPdf } from "../utils/receiptPdf";

export default function OrderConfirmationModal({
  order,
  onOrderUpdated,
  onClose,
}) {
  const [polling, setPolling] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!order || order.status !== "UNPAID") return undefined;

    let cancelled = false;
    const intervalId = setInterval(async () => {
      try {
        setPolling(true);
        const latest = await fetchOrderByCode(order.order_code);
        if (!cancelled && latest) {
          onOrderUpdated(latest);
        }
      } catch {
        // Keep silent on transient polling failure and retry on next interval
      } finally {
        if (!cancelled) {
          setPolling(false);
        }
      }
    }, 5000);

    const tickId = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
      clearInterval(tickId);
    };
  }, [order, onOrderUpdated]);

  if (!order) return null;

  const isPaid = order.status === "PAID";
  const isCancelled = order.status === "CANCELLED";
  const isUnpaid = order.status === "UNPAID";
  const countdown = isUnpaid
    ? getPaymentCountdownInfo(order.created_at, nowMs)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C1E16]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Konfirmasi Pesanan"
    >
      <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E6DDD0] bg-[#FAF7F2] shadow-2xl">
        <div className="flex items-start justify-between border-b border-[#E6DDD0] bg-[#FFFDF9] px-6 py-4">
          <div>
            <p className="text-[11px] font-semibold tracking-widest text-[#B86B35] uppercase">
              Ringkasan Pesanan
            </p>
            <h2 className="mt-0.5 font-serif text-xl font-semibold text-[#2C1E16]">
              {order.order_code}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup konfirmasi pesanan"
            className="rounded-full p-1.5 text-[#6E5A4F] transition hover:bg-[#F3EDE3] hover:text-[#2C1E16] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          <div
            className={`flex items-start gap-3 rounded-xl border p-4 ${
              isPaid
                ? "border-[#A9CBB4] bg-[#ECF5EE] text-[#23663D]"
                : isCancelled
                ? "border-[#E0B5AE] bg-[#F7E4E1] text-[#8D2F23]"
                : "border-[#E3C193] bg-[#FCF1E2] text-[#9A4F1B]"
            }`}
          >
            {isPaid ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            ) : isCancelled ? (
              <XCircle className="mt-0.5 h-5 w-5 shrink-0" />
            ) : countdown?.isExpired ? (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            ) : (
              <Clock className="mt-0.5 h-5 w-5 shrink-0" />
            )}

            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold tracking-wide uppercase">
                  {isPaid
                    ? "LUNAS"
                    : isCancelled
                    ? "DIBATALKAN"
                    : "MENUNGGU PEMBAYARAN DI KASIR"}
                </span>
                {isUnpaid && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium">
                    <RefreshCw
                      className={`h-3 w-3 ${polling ? "animate-spin" : ""}`}
                    />
                    <span>
                      {countdown?.isExpired
                        ? "Kedaluwarsa (>15 menit)"
                        : `Batas bayar ${countdown?.formatted}`}
                    </span>
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed">
                {isPaid
                  ? `Pembayaran telah terkonfirmasi${
                      order.paid_at
                        ? ` pada ${formatWibDateTime(order.paid_at)}`
                        : ""
                    }. Pesanan Anda segera disiapkan.`
                  : isCancelled
                  ? "Pesanan ini telah dibatalkan oleh staf/kasir dan tidak diproses lebih lanjut. Silakan buat pesanan baru apabila ingin memesan kembali."
                  : "Silakan lakukan pembayaran tunai di meja kasir dalam batas waktu 15 menit dengan menyebutkan kode pesanan di atas. Status akan berubah menjadi LUNAS secara otomatis."}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#E6DDD0] bg-[#FFFDF9] p-4">
            <dl className="grid grid-cols-2 gap-y-2.5 text-xs">
              <dt className="text-[#6E5A4F]">Nama Pemesan</dt>
              <dd className="text-right font-semibold text-[#2C1E16]">
                {order.customer_name}
              </dd>

              <dt className="text-[#6E5A4F]">Nomor Meja</dt>
              <dd className="text-right font-semibold text-[#2C1E16]">
                {order.table_number}
              </dd>

              <dt className="text-[#6E5A4F]">Waktu Pesan</dt>
              <dd className="text-right font-medium text-[#2C1E16] tabular-nums">
                {formatWibDateTime(order.created_at)}
              </dd>

              <dt className="text-[#6E5A4F]">Metode Pembayaran</dt>
              <dd className="text-right font-semibold text-[#2C1E16]">
                {order.payment_method === "QRIS"
                  ? "QRIS"
                  : "CASH (Tunai di Kasir)"}
              </dd>
            </dl>

            <div className="mt-4 border-t border-[#EFE7DA] pt-3">
              <p className="mb-2 text-xs font-semibold text-[#6E5A4F]">
                Rincian Menu
              </p>
              <ul className="space-y-2">
                {order.items?.map((item) => (
                  <li
                    key={`${item.product_id}-${item.product_name}`}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="text-[#2C1E16]">
                      <span className="font-semibold tabular-nums">
                        {item.qty}&times;
                      </span>{" "}
                      {item.product_name}
                    </span>
                    <span className="font-semibold text-[#2C1E16] tabular-nums">
                      {formatRupiah(item.subtotal)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#2C1E16]/15 pt-3">
              <span className="text-sm font-semibold text-[#2C1E16]">
                Total Bayar
              </span>
              <span className="text-lg font-bold text-[#B86B35] tabular-nums">
                {formatRupiah(order.total_amount)}
              </span>
            </div>
          </div>

          <p className="text-center text-xs text-[#6E5A4F]">
            {isPaid
              ? "Pembayaran telah lunas. Anda dapat mengunduh file struk PDF resmi melalui tombol di bawah."
              : isCancelled
              ? "Pesanan dibatalkan tidak memiliki struk pembayaran lunas."
              : "Tombol unduh file struk PDF akan tersedia otomatis setelah pembayaran tunai dikonfirmasi lunas oleh kasir."}
          </p>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            {isPaid && (
              <button
                type="button"
                onClick={() => downloadReceiptPdf(order)}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#B86B35] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#9E5727] cursor-pointer"
              >
                <FileDown className="h-4 w-4" />
                <span>Unduh File Struk (PDF)</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className={`${
                isPaid ? "" : "flex-1 "
              }rounded-full border border-[#DDD2C2] bg-[#FFFDF9] px-5 py-2.5 text-sm font-semibold text-[#2C1E16] transition hover:bg-[#F3EDE3] cursor-pointer`}
            >
              Kembali ke Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
