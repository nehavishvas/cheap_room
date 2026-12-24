import axios from "axios";
import Swal from "sweetalert2";
import { API_BASE_URL } from "./apiConfig";

/**
 * 95. Public - Get Active Promos (no auth required)
 */
export const getPublicPromos = async () => {
  const response = await axios.get(`${API_BASE_URL}/api/public/promos`);
  return response.data;
};

/**
 * 96A. Customer - List Active Promos
 */
export const getCustomerPromosList = async (token) => {
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/promos/list`,
    {},
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );
  return response.data;
};

/**
 * 96B. Customer - Get Promo Details by Code
 */
export const getCustomerPromoDetails = async (promoCode, token) => {
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/promos/details`,
    { promoCode },
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );
  return response.data;
};

/**
 * 106. Customer - Apply / Validate Promo Code (UPDATED)
 */
export const applyPromoCode = async (
  { promoCode, subtotal, amount, taxPercent, cleaningFee },
  token
) => {
  const resolvedSubtotal = Number(subtotal ?? amount ?? 0);
  const payload = {
    promoCode,
    subtotal: resolvedSubtotal,
    ...(taxPercent !== undefined ? { taxPercent: Number(taxPercent) } : {}),
    ...(cleaningFee !== undefined ? { cleaningFee: Number(cleaningFee) } : {}),
  };
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/promos/apply`,
    payload,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );
  return response.data;
};

/**
 * 107. Customer - Remove Promo Code (NEW)
 */
export const removePromoCode = async (
  { subtotal, amount, taxPercent, cleaningFee },
  token
) => {
  const resolvedSubtotal = Number(subtotal ?? amount ?? 0);
  const payload = {
    subtotal: resolvedSubtotal,
    ...(taxPercent !== undefined ? { taxPercent: Number(taxPercent) } : {}),
    ...(cleaningFee !== undefined ? { cleaningFee: Number(cleaningFee) } : {}),
  };
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/promos/remove`,
    payload,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );
  return response.data;
};

/**
 * 108. Customer - Recommended & Eligible Promo Codes (NEW)
 */
export const getRecommendedPromos = async ({ subtotal, amount }, token) => {
  const resolvedSubtotal = Number(subtotal ?? amount ?? 0);
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/promos/recommended`,
    { subtotal: resolvedSubtotal },
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );
  return response.data;
};

/**
 * Fetch and display promo details modal via POST /api/customer/promos/details
 */
export const showCustomerPromoDetails = async (
  promoCode,
  token,
  currencySymbol = "$"
) => {
  try {
    const res = await getCustomerPromoDetails(promoCode, token);
    const d = res?.data;
    if (!res?.success || !d) {
      Swal.fire({
        icon: "info",
        title: promoCode,
        text: res?.message || "Promo details unavailable.",
        confirmButtonColor: "#F29E4C",
      });
      return;
    }

    const isPercent =
      String(d.discountType || "").toLowerCase().includes("percent");
    const discountText = isPercent
      ? `${d.discountValue}% OFF`
      : `${currencySymbol}${d.discountValue} OFF`;
    const formatDt = (val) =>
      val
        ? new Date(val).toLocaleDateString(undefined, {
            year: "numeric",
            month: "short",
            day: "numeric",
          })
        : "-";

    const usedFlag =
      d.alreadyUsedByUser !== undefined
        ? Boolean(d.alreadyUsedByUser)
        : d.alreadyUsed !== undefined
        ? Boolean(d.alreadyUsed)
        : undefined;
    const isExhausted =
      d.remainingUsage === 0 ||
      (Number(d.maxUsage) > 0 && Number(d.usedCount) >= Number(d.maxUsage));

    Swal.fire({
      title: `Promo: ${d.code || promoCode}`,
      html: `
        <div style="text-align:left;font-size:14px;line-height:1.8;color:#334155;">
          <div><strong>Offer:</strong> <span style="color:#ea580c;font-weight:700;">${discountText}</span></div>
          <div><strong>Valid From:</strong> ${formatDt(d.startDate)}</div>
          <div><strong>Valid Till:</strong> ${formatDt(d.endDate)}</div>
          ${
            d.maxUsage !== undefined
              ? `<div><strong>Usage:</strong> ${d.usedCount ?? 0} / ${d.maxUsage} (${d.remainingUsage ?? 0} remaining)</div>`
              : ""
          }
          ${
            usedFlag !== undefined
              ? `<div><strong>Your Status:</strong> <span style="color:${
                  usedFlag ? "#dc2626" : isExhausted ? "#d97706" : "#16a34a"
                };font-weight:600;">${
                  usedFlag
                    ? "Already used by you"
                    : isExhausted
                    ? "Usage limit reached"
                    : "Available to use"
                }</span></div>`
              : ""
          }
        </div>
      `,
      icon: "info",
      confirmButtonText: "Got it",
      confirmButtonColor: "#F29E4C",
    });
  } catch (err) {
    const status = err.response?.status;
    Swal.fire({
      icon: status === 403 ? "warning" : "error",
      title: status === 403 ? "Promo Not Eligible" : promoCode,
      text:
        err.response?.data?.message ||
        (status === 403
          ? "This promo code is not assigned to your account."
          : err.message || "Unable to fetch promo details."),
      confirmButtonColor: "#F29E4C",
    });
  }
};
