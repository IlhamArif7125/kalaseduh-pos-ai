const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

function formatValidationEntry(entry) {
  if (typeof entry === "string") return entry;
  if (!entry || typeof entry !== "object") return String(entry || "");
  const locList = Array.isArray(entry.loc)
    ? entry.loc.filter((part) => part !== "body")
    : [];
  const fieldName = locList.length > 0 ? locList.join(".") : "";
  const msg = entry.msg || entry.message || JSON.stringify(entry);
  return fieldName ? `${fieldName}: ${msg}` : msg;
}

function extractApiErrorMessage(body, status) {
  if (!body) return `Permintaan gagal dengan status ${status}.`;
  if (typeof body === "string") return body;

  const detail = body.detail ?? body.error ?? body.message;
  if (typeof detail === "string" && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail)) {
    const messages = detail.map(formatValidationEntry).filter(Boolean);
    if (messages.length > 0) return messages.join("; ");
  }
  if (detail && typeof detail === "object") {
    if (typeof detail.message === "string" && detail.message.trim()) {
      return detail.message;
    }
    if (typeof detail.msg === "string" && detail.msg.trim()) {
      return detail.msg;
    }
    try {
      return JSON.stringify(detail);
    } catch {
      return `Permintaan gagal dengan status ${status}.`;
    }
  }
  return `Permintaan gagal dengan status ${status}.`;
}

async function requestJson(path, options = {}) {
  const { headers: customHeaders = {}, ...restOptions } = options;
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...restOptions,
    headers: {
      "Content-Type": "application/json",
      ...customHeaders,
    },
  });

  const contentType = response.headers.get("content-type") || "";
  const body = contentType.includes("application/json")
    ? await response.json()
    : await response.text().catch(() => null);

  if (!response.ok) {
    throw new Error(extractApiErrorMessage(body, response.status));
  }

  return body;
}

export function fetchRecommendations(timeSlot = null, dayType = null) {
  const params = new URLSearchParams();
  if (timeSlot) params.set("time_slot", timeSlot);
  if (dayType) params.set("day_type", dayType);
  const query = params.toString();
  return requestJson(`/api/recommendations${query ? `?${query}` : ""}`);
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

export function cancelStaffOrder(pin, orderId) {
  return requestJson(`/api/staff/orders/${orderId}/cancel`, {
    method: "PATCH",
    headers: {
      "X-Staff-Pin": pin,
    },
  });
}

export function createAdminProduct(pin, payload) {
  return requestJson("/api/admin/products", {
    method: "POST",
    headers: {
      "X-Staff-Pin": pin,
    },
    body: JSON.stringify(payload),
  });
}

export function getAdminProducts(adminPin) {
  return requestJson("/api/admin/products", {
    headers: {
      "X-Staff-Pin": adminPin,
    },
  });
}

export function updateAdminProduct(productId, payload, adminPin) {
  return requestJson(`/api/admin/products/${productId}`, {
    method: "PATCH",
    headers: {
      "X-Staff-Pin": adminPin,
    },
    body: JSON.stringify(payload),
  });
}

export function deleteAdminProduct(productId, adminPin) {
  return requestJson(`/api/admin/products/${productId}`, {
    method: "DELETE",
    headers: {
      "X-Staff-Pin": adminPin,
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
