import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Pencil,
  PlusCircle,
  Power,
  Save,
  Trash2,
  Utensils,
  X,
} from "lucide-react";
import {
  createAdminProduct,
  deleteAdminProduct,
  getAdminProducts,
  updateAdminProduct,
} from "../../api/client";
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
  const [listError, setListError] = useState("");
  const [listNotice, setListNotice] = useState("");

  // Create / Edit form state
  const [editingProduct, setEditingProduct] = useState(null);
  const [productName, setProductName] = useState("");
  const [category, setCategory] = useState("Kopi");
  const [priceInput, setPriceInput] = useState("");
  const [shortDesc, setShortDesc] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [clearExistingImage, setClearExistingImage] = useState(false);
  const [fileInputKey, setFileInputKey] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  const [togglingId, setTogglingId] = useState(null);
  const [confirmDeleteProduct, setConfirmDeleteProduct] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const loadProducts = useCallback(async () => {
    setLoadingList(true);
    setListError("");
    try {
      const data = await getAdminProducts(staffPin);
      setProducts(Array.isArray(data) ? data : []);
    } catch (err) {
      const msg = err?.message || "Gagal memuat daftar katalog menu.";
      setListError(msg);
      if (msg.toLowerCase().includes("x-staff-pin")) {
        onAuthFailure?.();
      }
    } finally {
      setLoadingList(false);
    }
  }, [staffPin, onAuthFailure]);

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

  const resetFormToCreate = useCallback(() => {
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    setEditingProduct(null);
    setProductName("");
    setCategory("Kopi");
    setPriceInput("");
    setShortDesc("");
    setSelectedFile(null);
    setPreviewUrl("");
    setClearExistingImage(false);
    setFileInputKey((k) => k + 1);
  }, [previewUrl]);

  const handleStartEdit = (prod) => {
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    setFormError("");
    setFormSuccess("");
    setEditingProduct(prod);
    setProductName(prod.product_name || "");
    setCategory(prod.category || "Kopi");
    setPriceInput(String(prod.price ?? ""));
    setShortDesc(prod.short_desc || "");
    setSelectedFile(null);
    setClearExistingImage(false);
    setPreviewUrl(
      prod.image_url
        ? prod.image_url
        : getMenuImageUrl(prod.product_name, prod.category, null)
    );
    setFileInputKey((k) => k + 1);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    setFormError("");
    setFormSuccess("");

    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }

    if (!file) {
      setSelectedFile(null);
      setPreviewUrl(
        editingProduct && !clearExistingImage
          ? getMenuImageUrl(
            editingProduct.product_name,
            editingProduct.category,
            editingProduct.image_url
          )
          : ""
      );
      return;
    }

    if (!file.type?.startsWith("image/")) {
      setFormError("Mohon pilih file gambar (JPG, PNG, atau WebP).");
      setSelectedFile(null);
      setPreviewUrl("");
      return;
    }

    setSelectedFile(file);
    setClearExistingImage(false);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleClearImage = () => {
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl("");
    if (editingProduct) {
      setClearExistingImage(true);
    }
    setFileInputKey((k) => k + 1);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");
    setListNotice("");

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
        compressedDataUrl = await compressImageToDataUrl(selectedFile, 480, 0.75);
      }

      if (editingProduct) {
        const payload = {
          product_name: trimmedName,
          category,
          price: Math.round(parsedPrice),
          short_desc: trimmedDesc,
        };
        if (compressedDataUrl) {
          payload.image_url = compressedDataUrl;
        } else if (clearExistingImage) {
          payload.image_url = null;
        }

        const updated = await updateAdminProduct(
          editingProduct.product_id,
          payload,
          staffPin
        );

        setProducts((prev) =>
          prev.map((p) => (p.product_id === updated.product_id ? updated : p))
        );
        resetFormToCreate();
        setFormSuccess(`Menu "${updated.product_name}" berhasil diperbarui.`);
        onProductCreated?.(updated);
      } else {
        const created = await createAdminProduct(staffPin, {
          product_name: trimmedName,
          category,
          price: Math.round(parsedPrice),
          short_desc: trimmedDesc,
          image_url: compressedDataUrl,
        });

        setProducts((prev) => [...prev, created]);
        resetFormToCreate();
        setFormSuccess(`Menu "${created.product_name}" berhasil ditambahkan.`);
        onProductCreated?.(created);
      }
    } catch (err) {
      const rawMsg = err?.message;
      const msg =
        typeof rawMsg === "string" && rawMsg !== "[object Object]"
          ? rawMsg
          : "Gagal menyimpan data menu.";
      setFormError(msg);
      if (msg.toLowerCase().includes("x-staff-pin")) {
        onAuthFailure?.();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (prod) => {
    setTogglingId(prod.product_id);
    setListError("");
    setListNotice("");
    try {
      const updated = await updateAdminProduct(
        prod.product_id,
        { is_active: !prod.is_active },
        staffPin
      );
      setProducts((prev) =>
        prev.map((p) => (p.product_id === updated.product_id ? updated : p))
      );
      if (editingProduct?.product_id === updated.product_id) {
        setEditingProduct(updated);
      }
      setListNotice(
        `Status menu "${updated.product_name}" diubah menjadi ${updated.is_active ? "Aktif" : "Nonaktif"
        }.`
      );
      onProductCreated?.(updated);
    } catch (err) {
      const msg = err?.message || "Gagal mengubah status menu.";
      setListError(msg);
      if (msg.toLowerCase().includes("x-staff-pin")) {
        onAuthFailure?.();
      }
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteProduct) return;
    const target = confirmDeleteProduct;
    setDeletingId(target.product_id);
    setListError("");
    setListNotice("");
    try {
      const res = await deleteAdminProduct(target.product_id, staffPin);
      if (res.soft_deleted) {
        setProducts((prev) =>
          prev.map((p) =>
            p.product_id === target.product_id ? { ...p, is_active: false } : p
          )
        );
        if (editingProduct?.product_id === target.product_id) {
          setEditingProduct((prev) => (prev ? { ...prev, is_active: false } : null));
        }
      } else if (res.deleted) {
        setProducts((prev) =>
          prev.filter((p) => p.product_id !== target.product_id)
        );
        if (editingProduct?.product_id === target.product_id) {
          resetFormToCreate();
        }
      }
      setListNotice(res.message);
      setConfirmDeleteProduct(null);
      onProductCreated?.();
    } catch (err) {
      const msg = err?.message || "Gagal menghapus menu.";
      setListError(msg);
      if (msg.toLowerCase().includes("x-staff-pin")) {
        onAuthFailure?.();
      }
    } finally {
      setDeletingId(null);
    }
  };

  const activeCount = useMemo(
    () => products.filter((p) => p.is_active !== false).length,
    [products]
  );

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
            Kelola katalog sajian, ubah status aktif/nonaktif, perbarui foto,
            atau hapus menu dengan aman.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form Tambah / Edit Menu */}
        <form onSubmit={handleSubmit} className="space-y-3.5 lg:col-span-5">
          <div className="flex items-center justify-between rounded-xl border border-[#EFE7DA] bg-[#FAF7F2] px-3.5 py-2.5">
            <div>
              <p className="text-xs font-bold text-[#2C1E16]">
                {editingProduct
                  ? `Edit Menu: ${editingProduct.product_name}`
                  : "Tambah Menu Baru"}
              </p>
              <p className="text-[11px] text-[#6E5A4F]">
                {editingProduct
                  ? "Ubah detail atau ganti foto sajian di bawah ini."
                  : "Isi detail sajian baru untuk langsung tampil di katalog."}
              </p>
            </div>
            {editingProduct && (
              <button
                type="button"
                onClick={resetFormToCreate}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#DDD2C2] bg-[#FFFDF9] px-3 py-1 text-[11px] font-semibold text-[#5A473C] transition hover:border-[#B86B35] hover:text-[#2C1E16] cursor-pointer"
              >
                <X className="h-3 w-3" />
                <span>Batal Edit</span>
              </button>
            )}
          </div>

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
              {editingProduct ? "Ganti Foto Menu (Opsional)" : "Upload Foto Menu (Opsional)"}
            </label>
            <label
              htmlFor="new-product-image"
              className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#C9B9A5] bg-[#FAF7F2] px-3 py-3 text-xs font-medium text-[#5A473C] transition hover:border-[#B86B35] hover:text-[#2C1E16] cursor-pointer"
            >
              <ImagePlus className="h-4 w-4 text-[#B86B35]" />
              <span>
                {selectedFile
                  ? selectedFile.name
                  : editingProduct
                    ? "Pilih foto baru untuk mengganti..."
                    : "Pilih foto dari perangkat..."}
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
                  <span>
                    {selectedFile ? "Preview Foto Baru" : "Foto Menu Saat Ini"}
                  </span>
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
                  alt="Preview foto menu"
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

          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#2C1E16] px-4 py-2.5 text-xs font-semibold text-[#FAF7F2] shadow-sm transition hover:bg-[#3F2C21] disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm cursor-pointer"
            >
              {editingProduct ? (
                <Save className="h-4 w-4 text-[#E6B38A]" />
              ) : (
                <PlusCircle className="h-4 w-4 text-[#E6B38A]" />
              )}
              <span>
                {submitting
                  ? "Menyimpan..."
                  : editingProduct
                    ? "Simpan Perubahan"
                    : "Simpan Menu Baru"}
              </span>
            </button>

            {editingProduct && (
              <button
                type="button"
                onClick={resetFormToCreate}
                disabled={submitting}
                className="rounded-full border border-[#DDD2C2] bg-[#FAF7F2] px-4 py-2.5 text-xs font-semibold text-[#2C1E16] transition hover:bg-[#EFE7DA] sm:text-sm cursor-pointer"
              >
                Batal Edit
              </button>
            )}
          </div>
        </form>

        {/* Daftar Katalog Menu (Semua: Aktif & Nonaktif) */}
        <div className="lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-base font-semibold text-[#2C1E16]">
                Daftar Katalog Menu ({products.length})
              </h3>
              <p className="text-[11px] text-[#6E5A4F] tabular-nums">
                {activeCount} Aktif &middot; {products.length - activeCount}{" "}
                Nonaktif
              </p>
            </div>
            <span className="text-[11px] text-[#6E5A4F]">
              Menu nonaktif disembunyikan dari halaman pelanggan &amp; POS kasir
            </span>
          </div>

          {listError && (
            <div className="mb-3 flex items-start gap-2 rounded-xl border border-[#D8B6A0] bg-[#FDF4EE] p-2.5 text-xs text-[#8D3B1D]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{listError}</span>
            </div>
          )}

          {listNotice && (
            <div className="mb-3 flex items-start gap-2 rounded-xl border border-[#A9CBB4] bg-[#ECF5EE] p-2.5 text-xs text-[#23663D]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{listNotice}</span>
            </div>
          )}

          {loadingList ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-28 animate-pulse rounded-xl border border-[#EFE7DA] bg-[#F3EDE3]"
                />
              ))}
            </div>
          ) : (
            <div className="grid max-h-[560px] grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
              {products.map((prod) => {
                const isActive = prod.is_active !== false;
                const isEditingThis =
                  editingProduct?.product_id === prod.product_id;

                return (
                  <article
                    key={prod.product_id}
                    className={`flex flex-col justify-between rounded-xl border p-3 transition ${isEditingThis
                      ? "border-[#B86B35] bg-[#FDF8F2] ring-1 ring-[#B86B35]/35"
                      : isActive
                        ? "border-[#E6DDD0] bg-[#FAF7F2]"
                        : "border-[#E0D8CC] bg-[#F3EFE8]/75 opacity-80"
                      }`}
                  >
                    <div className="flex gap-3">
                      <img
                        src={getMenuImageUrl(
                          prod.product_name,
                          prod.category,
                          prod.image_url
                        )}
                        alt={prod.product_name}
                        loading="lazy"
                        onError={(e) => handleMenuImageError(e, prod.category)}
                        className={`h-20 w-20 shrink-0 rounded-lg object-cover bg-[#F3EDE3] ${isActive ? "" : "grayscale-[45%]"
                          }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${isActive
                              ? "bg-[#E2EFE5] text-[#23663D]"
                              : "bg-[#E6DFD5] text-[#6E5A4F]"
                              }`}
                          >
                            {isActive ? "Aktif" : "Nonaktif"}
                          </span>
                          <span className="rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-2 py-0.5 text-[10px] font-medium text-[#6E5A4F]">
                            {prod.category}
                          </span>
                        </div>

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
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 border-t border-[#E6DDD0]/80 pt-2.5">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(prod)}
                        disabled={togglingId === prod.product_id}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 ${isActive
                          ? "border-[#A9CBB4] bg-[#ECF5EE] text-[#23663D] hover:bg-[#DCECE0]"
                          : "border-[#D4C9B8] bg-[#FFFDF9] text-[#5A473C] hover:border-[#B86B35]"
                          }`}
                      >
                        <Power className="h-3 w-3" />
                        <span>
                          {togglingId === prod.product_id
                            ? "Memproses..."
                            : isActive
                              ? "Nonaktifkan"
                              : "Aktifkan"}
                        </span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(prod)}
                          className="inline-flex items-center gap-1 rounded-full border border-[#DDD2C2] bg-[#FFFDF9] px-2.5 py-1 text-[11px] font-semibold text-[#2C1E16] transition hover:border-[#B86B35] cursor-pointer"
                        >
                          <Pencil className="h-3 w-3 text-[#B86B35]" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setConfirmDeleteProduct(prod)}
                          className="inline-flex items-center gap-1 rounded-full border border-[#E0B5AE] bg-[#FDF4F2] px-2.5 py-1 text-[11px] font-semibold text-[#8D2F23] transition hover:bg-[#F7E4E1] cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Dialog Konfirmasi Hapus Menu */}
      {confirmDeleteProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C1E16]/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi Hapus Menu"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E6DDD0] bg-[#FAF7F2] p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F7E4E1] text-[#8D2F23]">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-serif text-lg font-semibold text-[#2C1E16]">
                  Hapus Menu &ldquo;{confirmDeleteProduct.product_name}&rdquo;?
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#6E5A4F]">
                  Jika menu sudah pernah tercatat dalam transaksi pelanggan,
                  menu akan dinonaktifkan secara aman agar riwayat penjualan
                  tetap utuh. Jika belum pernah ada transaksi, menu akan
                  dihapus permanen.
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteProduct(null)}
                disabled={deletingId !== null}
                className="rounded-full border border-[#DDD2C2] bg-[#FFFDF9] px-4 py-2 text-xs font-semibold text-[#2C1E16] transition hover:bg-[#F3EDE3] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deletingId !== null}
                className="rounded-full bg-[#8D2F23] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#72231A] disabled:opacity-60 cursor-pointer"
              >
                {deletingId !== null ? "Menghapus..." : "Ya, Hapus Menu"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
