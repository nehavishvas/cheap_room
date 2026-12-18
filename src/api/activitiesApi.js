import axios from "axios";
import { API_BASE_URL } from "./apiConfig";

/**
 * 56. Fetch all active activity categories (public)
 */
export const getActivityCategories = async (lang = "en") => {
  const response = await axios.get(`${API_BASE_URL}/api/public/activity-categories`, {
    params: { lang },
  });
  return response.data;
};

/**
 * 57. Fetch public active activities with optional filters, pagination & language
 */
export const getPublicActivities = async (params = {}) => {
  const queryParams = {
    rateType: params.rateType || "tourist",
    page: params.page || 1,
    limit: params.limit || 10,
    lang: params.lang || "en",
  };

  if (params.category) queryParams.category = params.category;
  if (params.atoll) queryParams.atoll = params.atoll;
  if (params.island) queryParams.island = params.island;
  if (params.minPrice !== undefined && params.minPrice !== "") {
    queryParams.minPrice = params.minPrice;
  }
  if (params.maxPrice !== undefined && params.maxPrice !== "") {
    queryParams.maxPrice = params.maxPrice;
  }
  if (params.date) queryParams.date = params.date;
  if (params.startDate) queryParams.startDate = params.startDate;
  if (params.endDate) queryParams.endDate = params.endDate;
  if (params.search && params.search.trim()) {
    queryParams.search = params.search.trim();
  }

  const response = await axios.get(`${API_BASE_URL}/api/public/activities`, {
    params: queryParams,
  });

  return response.data;
};

/**
 * 58. Fetch specific activity details + time slot availability for a date (public)
 */
export const getActivityDetails = async (id, { lang = "en", date = "" } = {}) => {
  const params = { lang };
  if (date) params.date = date;

  const response = await axios.get(`${API_BASE_URL}/api/public/activities/${id}`, {
    params,
  });
  return response.data;
};

/**
 * 59. Calculate Activity Booking Summary (customer auth required)
 */
export const getActivityBookingSummary = async (payload, token) => {
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/activities/bookings/summary`,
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
 * 60. Create Activity Booking with BML Payment (customer auth required)
 */
export const createActivityBooking = async (payload, token) => {
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/activities/bookings/create`,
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
 * 61. Verify Activity BML Payment (customer auth required)
 */
export const verifyActivityBmlPayment = async (payload, token) => {
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/activities/bookings/verify-bml`,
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
 * 62. Fetch logged-in customer's activity bookings list
 */
export const getMyActivityBookings = async (payload = {}, token) => {
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/activities/bookings/my-list`,
    {
      page: payload.page || 1,
      limit: payload.limit || 10,
      status: payload.status || "",
    },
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
 * 63. Cancel a customer's activity booking
 */
export const cancelMyActivityBooking = async (payload, token) => {
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/activities/bookings/cancel`,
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
