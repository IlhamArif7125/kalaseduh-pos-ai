import { useState } from "react";
import { AlertCircle, ArrowLeft, Eye, EyeOff, LockKeyhole } from "lucide-react";
import { verifyStaffPin } from "../../api/client";

export default function StaffPinGate({ onAuthenticated, onNavigate }) {
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleaned = pin.trim();
    if (!cleaned) {
      setError("Masukkan PIN staf terlebih dahulu.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const result = await verifyStaffPin(cleaned);
      if (result?.valid && result?.role) {
        onAuthenticated({ pin: cleaned, role: result.role });
      } else {
        setError("PIN tidak dikenali.");
      }
    } catch (err) {
      setError(err?.message || "PIN tidak valid atau server tidak merespons.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#FAF7F2] px-4 py-8 text-[#2C1E16]">
      <div className="mx-auto w-full max-w-md">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate("/");
          }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E5A4F] transition hover:text-[#2C1E16]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Menu Pelanggan</span>
        </a>
      </div>

      <div className="mx-auto my-auto w-full max-w-md rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-7 shadow-[0_14px_34px_-18px_rgba(44,30,22,0.25)] sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border border-[#E6DDD0] bg-[#FFFDF9] p-1.5 shadow-sm">
            <img
              src="/logo-kalaseduh.png"
              alt="Logo Kala Seduh"
              className="h-full w-full object-contain"
            />
          </div>
          <h1 className="font-serif text-2xl font-semibold text-[#2C1E16]">
            Portal Operasional Kala Seduh
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[#6E5A4F]">
            Masukkan PIN Kasir atau PIN Admin untuk mengakses antrean transaksi
            dan analitik gerai.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="staff-pin-input"
              className="mb-1.5 block text-xs font-semibold text-[#2C1E16]"
            >
              PIN Staf
            </label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8A776A]" />
              <input
                id="staff-pin-input"
                type={showPin ? "text" : "password"}
                inputMode="numeric"
                autoComplete="off"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Masukkan PIN..."
                className="w-full rounded-xl border border-[#DDD2C2] bg-[#FAF7F2] py-2.5 pr-11 pl-10 text-sm tracking-widest text-[#2C1E16] placeholder:tracking-normal placeholder:text-[#A59486] focus:border-[#B86B35] focus:ring-2 focus:ring-[#B86B35]/20 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPin((prev) => !prev)}
                aria-label={showPin ? "Sembunyikan PIN" : "Tampilkan PIN"}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-[#8A776A] hover:text-[#2C1E16] cursor-pointer"
              >
                {showPin ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-[#D8B6A0] bg-[#FDF4EE] p-3 text-xs text-[#8D3B1D]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#2C1E16] px-5 py-2.5 text-sm font-semibold text-[#FAF7F2] shadow-sm transition hover:bg-[#3F2C21] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            {loading ? "Memverifikasi PIN..." : "Masuk Portal Staf"}
          </button>
        </form>
      </div>

      <p className="text-center text-xs text-[#8A776A]">
        Kala Seduh &mdash; Sistem POS &amp; Analitik Internal
      </p>
    </div>
  );
}