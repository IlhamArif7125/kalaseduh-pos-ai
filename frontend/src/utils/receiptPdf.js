import { jsPDF } from "jspdf";
import { formatRupiah, formatWibDateTime } from "./formatters";

export function downloadReceiptPdf(orderData, paymentInfo = null) {
  if (!orderData) return;

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a5",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  let y = 14;

  // Top accent bar
  doc.setFillColor(44, 30, 22);
  doc.rect(0, 0, pageWidth, 4, "F");
  doc.setFillColor(184, 107, 53);
  doc.rect(0, 4, pageWidth, 1.5, "F");

  // Header
  y = 16;
  doc.setTextColor(44, 30, 22);
  doc.setFont("times", "bold");
  doc.setFontSize(18);
  doc.text("Kala Seduh", pageWidth / 2, y, { align: "center" });

  y += 5.5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(110, 90, 79);
  doc.text("Artisan Bakery & Coffee Bar", pageWidth / 2, y, { align: "center" });

  y += 5;
  doc.setDrawColor(217, 206, 190);
  doc.setLineWidth(0.4);
  doc.line(marginX, y, pageWidth - marginX, y);

  // Order metadata
  y += 7;
  doc.setFontSize(9);
  const metaRows = [
    ["Kode Pesanan", orderData.order_code || "-"],
    ["Tanggal & Waktu", formatWibDateTime(orderData.created_at)],
    ["Nama Pemesan", orderData.customer_name || "-"],
    ["Nomor Meja", orderData.table_number || "-"],
  ];

  metaRows.forEach(([label, val]) => {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(110, 90, 79);
    doc.text(label, marginX, y);

    doc.setFont("helvetica", "bold");
    doc.setTextColor(44, 30, 22);
    doc.text(String(val), pageWidth - marginX, y, { align: "right" });
    y += 5.5;
  });

  y += 2;
  doc.setDrawColor(217, 206, 190);
  doc.line(marginX, y, pageWidth - marginX, y);

  // Items table header
  y += 5;
  doc.setFillColor(243, 237, 227);
  doc.rect(marginX, y - 3.8, contentWidth, 6.5, "F");

  const colMenuX = marginX + 2;
  const colQtyX = marginX + 68;
  const colPriceX = marginX + 94;
  const colSubX = pageWidth - marginX - 2;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(44, 30, 22);
  doc.text("Nama Menu", colMenuX, y + 0.5);
  doc.text("Qty", colQtyX, y + 0.5, { align: "right" });
  doc.text("Harga Satuan", colPriceX, y + 0.5, { align: "right" });
  doc.text("Subtotal", colSubX, y + 0.5, { align: "right" });

  y += 6.5;

  // Items rows
  const items = Array.isArray(orderData.items) ? orderData.items : [];
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);

  items.forEach((item) => {
    const nameLines = doc.splitTextToSize(String(item.product_name || "-"), 56);
    const rowHeight = Math.max(nameLines.length * 4.2, 5.5);

    if (y + rowHeight > 175) {
      doc.addPage();
      y = 16;
    }

    doc.setTextColor(44, 30, 22);
    doc.text(nameLines, colMenuX, y);
    doc.text(String(item.qty), colQtyX, y, { align: "right" });
    doc.text(formatRupiah(item.unit_price), colPriceX, y, { align: "right" });
    doc.setFont("helvetica", "bold");
    doc.text(formatRupiah(item.subtotal), colSubX, y, { align: "right" });
    doc.setFont("helvetica", "normal");

    y += rowHeight + 1.5;
    doc.setDrawColor(238, 231, 220);
    doc.line(marginX, y - 1, pageWidth - marginX, y - 1);
  });

  // Total Bayar
  y += 4;
  doc.setDrawColor(44, 30, 22);
  doc.setLineWidth(0.5);
  doc.line(marginX, y - 2, pageWidth - marginX, y - 2);

  y += 3;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(44, 30, 22);
  doc.text("Total Bayar", marginX, y);
  doc.setTextColor(184, 107, 53);
  doc.text(formatRupiah(orderData.total_amount), pageWidth - marginX, y, {
    align: "right",
  });

  // Payment method & cash breakdown if provided
  y += 7.5;
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(110, 90, 79);
  doc.text("Metode Pembayaran", marginX, y);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(44, 30, 22);
  const methodLabel =
    orderData.payment_method === "QRIS"
      ? "QRIS"
      : "CASH (Tunai di Kasir)";
  doc.text(methodLabel, pageWidth - marginX, y, { align: "right" });

  const resolvedCashPaid =
    orderData.amount_paid ?? paymentInfo?.cashPaid ?? null;
  const resolvedChange =
    orderData.change_amount ?? paymentInfo?.changeAmount ?? 0;

  if (
    orderData.payment_method === "CASH" &&
    resolvedCashPaid !== null &&
    resolvedCashPaid !== undefined
  ) {
    y += 5.5;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(110, 90, 79);
    doc.text("Tunai Dibayar", marginX, y);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(44, 30, 22);
    doc.text(formatRupiah(resolvedCashPaid), pageWidth - marginX, y, {
      align: "right",
    });

    y += 5.5;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(110, 90, 79);
    doc.text("Kembalian", marginX, y);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(35, 102, 61);
    doc.text(formatRupiah(Math.max(0, Number(resolvedChange) || 0)), pageWidth - marginX, y, {
      align: "right",
    });
  }

  y += 6.5;
  const isPaid = orderData.status === "PAID";
  const statusText = isPaid ? "LUNAS" : "MENUNGGU PEMBAYARAN DI KASIR";

  doc.setFillColor(isPaid ? 236 : 252, isPaid ? 245 : 241, isPaid ? 238 : 226);
  doc.roundedRect(marginX, y - 4, contentWidth, 10, 2, 2, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(isPaid ? 35 : 154, isPaid ? 102 : 79, isPaid ? 61 : 27);
  doc.text(`STATUS: ${statusText}`, pageWidth / 2, y + 2.2, {
    align: "center",
  });

  y += 11;
  if (isPaid && orderData.paid_at) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(110, 90, 79);
    doc.text(
      `Dikonfirmasi lunas pada ${formatWibDateTime(orderData.paid_at)}`,
      pageWidth / 2,
      y,
      { align: "center" }
    );
    y += 6;
  }

  // Footer
  y += 4;
  doc.setDrawColor(217, 206, 190);
  doc.setLineWidth(0.3);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 6;

  doc.setFont("times", "italic");
  doc.setFontSize(9.5);
  doc.setTextColor(110, 90, 79);
  doc.text(
    "Terima kasih telah menikmati sajian hangat Kala Seduh.",
    pageWidth / 2,
    y,
    { align: "center" }
  );

  doc.save(`Struk-KalaSeduh-${orderData.order_code}.pdf`);
}
