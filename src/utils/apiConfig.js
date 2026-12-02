import { API_BASE_URL } from "../api/apiConfig";

export { API_BASE_URL };

/**
 * Builds the full endpoint URL for a given path.
 * Ensures consistent handling of trailing/leading slashes.
 */
export const getApiUrl = (endpoint) => {
  const cleanEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  const cleanBase = API_BASE_URL.replace(/\/$/, "");
  return `${cleanBase}${cleanEndpoint}`;
};

export const API_ENDPOINTS = {
  REGISTER: getApiUrl("/api/userAuth/register"),
  LOGIN: getApiUrl("/api/userAuth/login"),
  FORGOT_PASSWORD: getApiUrl("/api/userAuth/forgot-password"),
  VERIFY_OTP: getApiUrl("/api/userAuth/verify-otp"),
  RESET_PASSWORD: getApiUrl("/api/userAuth/reset-password"),
  PROFILE: getApiUrl("/api/userAuth/profile"),
  UPDATE_PROFILE: getApiUrl("/api/userAuth/update-profile"),
  CHANGE_PASSWORD: getApiUrl("/api/userAuth/change-password"),
  ADD_REVIEW: getApiUrl("/api/customer/reviews/add"),
  MY_REVIEWS: getApiUrl("/api/customer/reviews/my-reviews"),
  GUESTHOUSE_REVIEWS: getApiUrl("/api/customer/reviews/list"),
  TOGGLE_FAVORITE: getApiUrl("/api/customer/favorites/add"),
  FAVORITES_LIST: getApiUrl("/api/customer/favorites/list"),
  BOOKINGS_LIST: getApiUrl("/api/customer/bookings/list"),
  BOOKING_DETAILS: getApiUrl("/api/customer/bookings/details"),
};

export default API_ENDPOINTS;
