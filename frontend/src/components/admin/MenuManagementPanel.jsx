import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  PlusCircle,
  Trash2,
  Utensils,
} from "lucide-react";
import { createAdminProduct, fetchProducts } from "../../api/client";
import { formatRupiah } from "../../utils/formatters";
import { compressImageToDataUrl } from "../../utils/imageCompress";
import { getMenuImageUrl, handleMenuImageError } from "../../utils/menuImages";

const CATEGORY_OPTIONS = ["Kopi", "Non-Kopi", "Roti", "Pastry", "Camilan"];

export default function MenuManagementPanel({
  staffPin,
  onProductCreated,
  onAuthFailure,
}) {
  const [products, setProducts] = useState([]);
  const [loadingList, setLoadingList] = useState(true);

  const [productName, setProductName] = useState("");
  const [category, setCategory] = useState("Kopi");
  const [priceInput, setPriceInput] = useState("");
  const [shortDesc, setShortDesc] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [fileInputKey, setFileInputKey] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  const loadProducts = useCallback(async () => {
    setLoadingList(true);
    try {
      const data = await fetchProducts();
      setProducts(Array.isArray(data) ? data : []);
    } catch {
      setProducts([]);
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    setFormError("");
    setFormSuccess("");

    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }

    if (!file) {
      setSelectedFile(null);
      setPreviewUrl("");
      return;
    }

    if (!file.type?.startsWith("image/")) {
      setFormError("Mohon pilih file gambar (JPG, PNG, atau WebP).");
      setSelectedFile(null);
      setPreviewUrl("");
      return;
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleClearImage = () => {
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl("");
    setFileInputKey((k) => k + 1);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");

    const trimmedName = productName.trim();
    const trimmedDesc = shortDesc.trim();
    const parsedPrice = Number(priceInput);

    if (!trimmedName) {
      setFormError("Nama menu wajib diisi.");
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || priceInput === "") {
      setFormError("Harga menu harus berupa angka 0 atau lebih.");
      return;
    }
    if (!trimmedDesc) {
      setFormError("Deskripsi singkat wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      let compressedDataUrl = null;
      if (selectedFile) {
        compressedDataUrl = await compressImageToDataUrl(selectedFile, 600, 0.8);
      }

      const created = await createAdminProduct(staffPin, {
        product_name: trimmedName,
        category,
        price: Math.round(parsedPrice),
        short_desc: trimmedDesc,
        image_url: compressedDataUrl,
      });

      setProducts((prev) => [...prev, created]);
      setProductName("");
      setCategory("Kopi");
      setPriceInput("");
      setShortDesc("");
      handleClearImage();
      setFormSuccess(`Menu "${created.product_name}" berhasil ditambahkan.`);
      onProductCreated?.(created);
    } catch (err) {
      const msg = err?.message || "Gagal menyimpan menu baru.";
      setFormError(msg);
      if (msg.toLowerCase().includes("x-staff-pin")) {
        onAuthFailure?.();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-5 shadow-[0_6px_18px_-14px_rgba(44,30,22,0.18)]">
      <div className="mb-5 flex items-start gap-2.5 border-b border-[#EFE7DA] pb-4">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5EAE0] text-[#B86B35]">
          <Utensils className="h-4 w-4" />
        </div>
        <div>
          <h2 className="font-serif text-lg font-semibold text-[#2C1E16]">
            Manajemen Menu &amp; Tambah Sajian Baru
          </h2>
          <p className="text-xs text-[#6E5A4F]">
            Tambahkan menu baru.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form Tambah Menu Baru */}
        <form onSubmit={handleSubmit} className="space-y-3.5 lg:col-span-5">
          <div>
            <label
              htmlFor="new-product-name"
              className="mb-1 block text-xs font-semibold text-[#2C1E16]"
            >
              Nama Menu
            </label>
            <input
              id="new-product-name"
              type="text"
              value={productName}
              onChange={(e) => {
                setProductName(e.target.value);
                if (formError) setFormError("");
              }}
              placeholder="Contoh: Espresso Tonic"
              maxLength={120}
              className="w-full rounded-xl border border-[#DDD2C2] bg-[#FAF7F2] px-3 py-2 text-xs text-[#2C1E16] focus:border-[#B86B35] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="new-product-category"
                className="mb-1 block text-xs font-semibold text-[#2C1E16]"
              >
                Kategori
              </label>
              <select
                id="new-product-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-[#DDD2C2] bg-[#FAF7F2] px-3 py-2 text-xs font-medium text-[#2C1E16] focus:border-[#B86B35] focus:outline-none"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="new-product-price"
                className="mb-1 block text-xs font-semibold text-[#2C1E16]"
              >
                Harga (Rp)
              </label>
              <input
                id="new-product-price"
                type="number"
                min="0"
                step="500"
                value={priceInput}
                onChange={(e) => {
                  setPriceInput(e.target.value);
                  if (formError) setFormError("");
                }}
                placeholder="22000"
                className="w-full rounded-xl border border-[#DDD2C2] bg-[#FAF7F2] px-3 py-2 text-xs text-[#2C1E16] tabular-nums focus:border-[#B86B35] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="new-product-desc"
              className="mb-1 block text-xs font-semibold text-[#2C1E16]"
            >
              Deskripsi Singkat
            </label>
            <textarea
              id="new-product-desc"
              rows={3}
              value={shortDesc}
              onChange={(e) => {
                setShortDesc(e.target.value);
                if (formError) setFormError("");
              }}
              placeholder="Deskripsi rasa, bahan, atau penyajian menu..."
              maxLength={500}
              className="w-full rounded-xl border border-[#DDD2C2] bg-[#FAF7F2] px-3 py-2 text-xs text-[#2C1E16] focus:border-[#B86B35] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="new-product-image"
              className="mb-1 block text-xs font-semibold text-[#2C1E16]"
            >
              Upload Foto Menu (Opsional)
            </label>
            <label
              htmlFor="new-product-image"
              className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#C9B9A5] bg-[#FAF7F2] px-3 py-3 text-xs font-medium text-[#5A473C] transition hover:border-[#B86B35] hover:text-[#2C1E16] cursor-pointer"
            >
              <ImagePlus className="h-4 w-4 text-[#B86B35]" />
              <span>
                {selectedFile ? selectedFile.name : "Pilih foto dari perangkat..."}
              </span>
            </label>
            <input
              key={fileInputKey}
              id="new-product-image"
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="sr-only"
            />

            {previewUrl && (
              <div className="mt-2.5 overflow-hidden rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] p-2">
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-[#6E5A4F]">
                  <span>Preview Foto Menu</span>
                  <button
                    type="button"
                    onClick={handleClearImage}
                    className="inline-flex items-center gap-1 text-[#8D3B1D] hover:underline cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Hapus Foto</span>
                  </button>
                </div>
                <img
                  src={previewUrl}
                  alt="Preview foto menu baru"
                  className="h-40 w-full rounded-lg object-cover"
                />
              </div>
            )}
          </div>

          {formError && (
            <div className="flex items-start gap-2 rounded-xl border border-[#D8B6A0] bg-[#FDF4EE] p-2.5 text-xs text-[#8D3B1D]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {formSuccess && (
            <div className="flex items-start gap-2 rounded-xl border border-[#A9CBB4] bg-[#ECF5EE] p-2.5 text-xs text-[#23663D]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formSuccess}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#2C1E16] px-4 py-2.5 text-xs font-semibold text-[#FAF7F2] shadow-sm transition hover:bg-[#3F2C21] disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm cursor-pointer"
          >
            <PlusCircle className="h-4 w-4 text-[#E6B38A]" />
            <span>{submitting ? "Menyimpan Menu..." : "Simpan Menu Baru"}</span>
          </button>
        </form>

        {/* Daftar Menu Aktif */}
        <div className="lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-serif text-base font-semibold text-[#2C1E16]">
              Katalog Menu Aktif ({products.length})
            </h3>
          </div>

          {loadingList ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-24 animate-pulse rounded-xl border border-[#EFE7DA] bg-[#F3EDE3]"
                />
              ))}
            </div>
          ) : (
            <div className="grid max-h-[460px] grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
              {products.map((prod) => (
                <article
                  key={prod.product_id}
                  className="flex gap-3 rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] p-2.5"
                >
                  <img
                    src={getMenuImageUrl(
                      prod.product_name,
                      prod.category,
                      prod.image_url
                    )}
                    alt={prod.product_name}
                    loading="lazy"
                    onError={(e) => handleMenuImageError(e, prod.category)}
                    className="h-20 w-20 shrink-0 rounded-lg object-cover bg-[#F3EDE3]"
                  />
                  <div className="min-w-0 flex-1">
                    <span className="inline-block rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-2 py-0.5 text-[10px] font-semibold text-[#6E5A4F]">
                      {prod.category}
                    </span>
                    <h4 className="mt-1 truncate font-serif text-sm font-semibold text-[#2C1E16]">
                      {prod.product_name}
                    </h4>
                    <p className="mt-0.5 text-[11px] text-[#6E5A4F] line-clamp-2">
                      {prod.short_desc}
                    </p>
                    <p className="mt-1 text-xs font-bold text-[#B86B35] tabular-nums">
                      {formatRupiah(prod.price)}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
