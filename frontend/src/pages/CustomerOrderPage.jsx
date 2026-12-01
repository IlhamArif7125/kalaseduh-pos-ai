import { useCallback, useEffect, useMemo, useState } from "react";
import { ShoppingBag } from "lucide-react";
import {
  createOrder,
  fetchProducts,
  fetchRecommendations,
} from "../api/client";
import CartDrawer from "../components/CartDrawer";
import HeaderBar from "../components/HeaderBar";
import MenuCatalog from "../components/MenuCatalog";
import OrderConfirmationModal from "../components/OrderConfirmationModal";
import RecommendationSection from "../components/RecommendationSection";
import {
  formatRupiah,
  getCurrentWibTimeInput,
  mapHourToTimeSlot,
} from "../utils/formatters";

export default function CustomerOrderPage() {
  const [tableInput, setTableInput] = useState("");

  const [recMeta, setRecMeta] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [recLoading, setRecLoading] = useState(true);
  const [recError, setRecError] = useState("");

  const [simMode, setSimMode] = useState(false);
  const [simTime, setSimTime] = useState(() => getCurrentWibTimeInput());
  const [simDayType, setSimDayType] = useState("Weekday");

  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");

  const [selectedCategory, setSelectedCategory] = useState("Semua");
  const [searchQuery, setSearchQuery] = useState("");

  const [cartItems, setCartItems] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [activeOrder, setActiveOrder] = useState(null);

  const loadRecommendations = useCallback(
    async ({ simulated = false, timeStr = null, dayType = null } = {}) => {
      setRecLoading(true);
      try {
        let data;
        if (simulated && timeStr) {
          const [hhStr] = timeStr.split(":");
          const mappedSlot = mapHourToTimeSlot(Number(hhStr));
          data = await fetchRecommendations(mappedSlot, dayType);
          setRecMeta({
            time_slot: data.time_slot,
            day_type: data.day_type,
            current_hour_wib: data.current_hour_wib,
            current_time_wib: data.current_time_wib,
            is_simulated: true,
            simulated_time: timeStr,
          });
        } else {
          data = await fetchRecommendations();
          setRecMeta({
            time_slot: data.time_slot,
            day_type: data.day_type,
            current_hour_wib: data.current_hour_wib,
            current_time_wib: data.current_time_wib,
            is_simulated: false,
            simulated_time: null,
          });
        }
        setRecommendations(data.recommendations || []);
        setRecError("");
      } catch (err) {
        setRecError(err?.message || "Terjadi kesalahan jaringan.");
      } finally {
        setRecLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;

    async function loadInitialData() {
      setRecLoading(true);
      setProductsLoading(true);

      const [recRes, prodRes] = await Promise.allSettled([
        fetchRecommendations(),
        fetchProducts(),
      ]);

      if (!active) return;

      if (recRes.status === "fulfilled") {
        setRecMeta({
          time_slot: recRes.value.time_slot,
          day_type: recRes.value.day_type,
          current_hour_wib: recRes.value.current_hour_wib,
          current_time_wib: recRes.value.current_time_wib,
          is_simulated: false,
          simulated_time: null,
        });
        setSimTime(getCurrentWibTimeInput(recRes.value.current_time_wib));
        setSimDayType(recRes.value.day_type || "Weekday");
        setRecommendations(recRes.value.recommendations || []);
        setRecError("");
      } else {
        setRecError(recRes.reason?.message || "Terjadi kesalahan jaringan.");
      }
      setRecLoading(false);

      if (prodRes.status === "fulfilled") {
        setProducts(prodRes.value || []);
        setProductsError("");
      } else {
        setProductsError(
          prodRes.reason?.message || "Terjadi kesalahan jaringan."
        );
      }
      setProductsLoading(false);
    }

    loadInitialData();
    return () => {
      active = false;
    };
  }, []);

  const handleSwitchToRealTime = useCallback(() => {
    setSimMode(false);
    loadRecommendations({ simulated: false });
  }, [loadRecommendations]);

  const handleSwitchToSimulation = useCallback(() => {
    const initialTime = simTime || getCurrentWibTimeInput();
    const initialDay = simDayType || recMeta?.day_type || "Weekday";
    setSimMode(true);
    setSimTime(initialTime);
    setSimDayType(initialDay);
    loadRecommendations({
      simulated: true,
      timeStr: initialTime,
      dayType: initialDay,
    });
  }, [simTime, simDayType, recMeta, loadRecommendations]);

  const handleChangeSimTime = useCallback(
    (nextTime) => {
      setSimTime(nextTime);
      if (nextTime) {
        loadRecommendations({
          simulated: true,
          timeStr: nextTime,
          dayType: simDayType,
        });
      }
    },
    [simDayType, loadRecommendations]
  );

  const handleChangeSimDayType = useCallback(
    (nextDayType) => {
      setSimDayType(nextDayType);
      loadRecommendations({
        simulated: true,
        timeStr: simTime || getCurrentWibTimeInput(),
        dayType: nextDayType,
      });
    },
    [simTime, loadRecommendations]
  );

  const cartQtyMap = useMemo(() => {
    const map = {};
    cartItems.forEach((item) => {
      map[item.product_id] = item.qty;
    });
    return map;
  }, [cartItems]);

  const totalItems = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.qty, 0),
    [cartItems]
  );

  const totalAmount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.price * item.qty, 0),
    [cartItems]
  );

  const handleAddItem = useCallback((product) => {
    setCartItems((prev) => {
      const existing = prev.find((i) => i.product_id === product.product_id);
      if (existing) {
        return prev.map((i) =>
          i.product_id === product.product_id ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [
        ...prev,
        {
          product_id: product.product_id,
          product_name: product.product_name,
          category: product.category,
          price: product.price,
          qty: 1,
        },
      ];
    });
  }, []);

  const handleUpdateQty = useCallback((productId, nextQty) => {
    if (nextQty <= 0) {
      setCartItems((prev) => prev.filter((i) => i.product_id !== productId));
      return;
    }
    setCartItems((prev) =>
      prev.map((i) =>
        i.product_id === productId ? { ...i, qty: nextQty } : i
      )
    );
  }, []);

  const handleRemoveItem = useCallback((productId) => {
    setCartItems((prev) => prev.filter((i) => i.product_id !== productId));
  }, []);

  const handleSubmitOrder = async (payload) => {
    setSubmitting(true);
    setSubmitError("");
    try {
      const createdOrder = await createOrder(payload);
      setActiveOrder(createdOrder);
      setCartItems([]);
      setIsCartOpen(false);
    } catch (err) {
      setSubmitError(
        err?.message || "Gagal mengirim pesanan. Silakan coba lagi."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF7F2] text-[#2C1E16]">
      <HeaderBar
        recMeta={recMeta}
        totalItems={totalItems}
        totalAmount={totalAmount}
        onOpenCart={() => setIsCartOpen(true)}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 pb-24 sm:px-6">
        <RecommendationSection
          recMeta={recMeta}
          recommendations={recommendations}
          loading={recLoading}
          error={recError}
          cartQtyMap={cartQtyMap}
          onAddItem={handleAddItem}
          onUpdateQty={handleUpdateQty}
          simMode={simMode}
          simTime={simTime}
          simDayType={simDayType}
          onSwitchToRealTime={handleSwitchToRealTime}
          onSwitchToSimulation={handleSwitchToSimulation}
          onChangeSimTime={handleChangeSimTime}
          onChangeSimDayType={handleChangeSimDayType}
        />

        <MenuCatalog
          products={products}
          loading={productsLoading}
          error={productsError}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          cartQtyMap={cartQtyMap}
          onAddItem={handleAddItem}
          onUpdateQty={handleUpdateQty}
        />
      </main>

      <footer className="border-t border-[#E6DDD0] bg-[#F3EDE3]/60">
        <div className="mx-auto flex max-w-6xl items-center justify-center px-4 py-5 text-xs text-[#6E5A4F] sm:px-6">
          <p className="text-center">
            <span className="font-serif font-semibold text-[#2C1E16]">
              Kala Seduh
            </span>{" "}
            &mdash; Artisan Bakery &amp; Coffee Bar
          </p>
        </div>
      </footer>

      {totalItems > 0 && !isCartOpen && (
        <div className="fixed inset-x-0 bottom-4 z-40 mx-auto max-w-md px-4 sm:hidden">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="flex w-full items-center justify-between rounded-full bg-[#2C1E16] px-5 py-3.5 text-sm font-semibold text-[#FAF7F2] shadow-xl cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-[#E6B38A]" />
              <span>{totalItems} Item di Keranjang</span>
            </span>
            <span className="font-bold text-[#E6B38A] tabular-nums">
              {formatRupiah(totalAmount)}
            </span>
          </button>
        </div>
      )}

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cartItems={cartItems}
        tableInput={tableInput}
        onTableChange={setTableInput}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onSubmitOrder={handleSubmitOrder}
        submitting={submitting}
        submitError={submitError}
      />

      <OrderConfirmationModal
        order={activeOrder}
        onOrderUpdated={setActiveOrder}
        onClose={() => setActiveOrder(null)}
      />
    </div>
  );
}
