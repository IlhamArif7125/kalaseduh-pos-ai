const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

async function requestJson(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const contentType = response.headers.get("content-type") || "";
  const body = contentType.includes("application/json")
    ? await response.json()
    : null;

  if (!response.ok) {
    const message =
      body?.detail ||
      `Permintaan gagal dengan status ${response.status}.`;
    throw new Error(message);
  }

  return body;
}

export function fetchRecommendations() {
  return requestJson("/api/recommendations");
}

export function fetchProducts() {
  return requestJson("/api/products");
}

export function createOrder(payload) {
  return requestJson("/api/orders", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchOrderByCode(orderCode) {
  return requestJson(`/api/orders/${encodeURIComponent(orderCode)}`);
}

export function verifyStaffPin(pin) {
  return requestJson("/api/auth/verify-pin", {
    method: "POST",
    body: JSON.stringify({ pin }),
  });
}

export function fetchStaffOrders(pin, limit = 100) {
  return requestJson(`/api/staff/orders?limit=${limit}`, {
    headers: {
      "X-Staff-Pin": pin,
    },
  });
}

export function confirmStaffOrder(pin, orderId) {
  return requestJson(`/api/staff/orders/${orderId}/confirm`, {
    method: "PATCH",
    headers: {
      "X-Staff-Pin": pin,
    },
  });
}

export function fetchAdminAnalytics(pin) {
  return requestJson("/api/admin/analytics", {
    headers: {
      "X-Staff-Pin": pin,
    },
  });
}

export function refreshAdminPipeline(pin) {
  return requestJson("/api/admin/refresh-pipeline", {
    method: "POST",
    headers: {
      "X-Staff-Pin": pin,
    },
  });
}
