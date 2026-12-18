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
 * 97. Customer - Apply / Validate Promo Code
 */
export const applyPromoCode = async ({ promoCode, amount }, token) => {
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/promos/apply`,
    { promoCode, amount },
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
            d.alreadyUsed !== undefined
              ? `<div><strong>Status:</strong> ${d.alreadyUsed ? "Already used by you" : "Available to use"}</div>`
              : ""
          }
        </div>
      `,
      icon: "info",
      confirmButtonText: "Got it",
      confirmButtonColor: "#F29E4C",
    });
  } catch (err) {
    Swal.fire({
      icon: "error",
      title: promoCode,
      text:
        err.response?.data?.message ||
        err.message ||
        "Unable to fetch promo details.",
      confirmButtonColor: "#F29E4C",
    });
  }
};
