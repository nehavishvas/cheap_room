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
  LOGIN_PHONE_SEND_OTP: getApiUrl("/api/userAuth/login-phone/send-otp"),
  LOGIN_PHONE_VERIFY_OTP: getApiUrl("/api/userAuth/login-phone/verify-otp"),
  FORGOT_PASSWORD: getApiUrl("/api/userAuth/forgot-password"),
  VERIFY_OTP: getApiUrl("/api/userAuth/verify-otp"),
  RESET_PASSWORD: getApiUrl("/api/userAuth/reset-password"),
  PROFILE: getApiUrl("/api/userAuth/profile"),
  UPDATE_PROFILE: getApiUrl("/api/userAuth/update-profile"),
  CHANGE_PASSWORD: getApiUrl("/api/userAuth/change-password"),
  ADD_REVIEW: getApiUrl("/api/customer/reviews/add"),
  MY_REVIEWS: getApiUrl("/api/customer/reviews/my-reviews"),
  GUESTHOUSE_REVIEWS: getApiUrl("/api/public/reviews/list"),
  TOGGLE_FAVORITE: getApiUrl("/api/customer/favorites/add"),
  FAVORITES_LIST: getApiUrl("/api/customer/favorites/list"),
  BOOKINGS_LIST: getApiUrl("/api/customer/bookings/list"),
  BOOKING_DETAILS: getApiUrl("/api/customer/bookings/details"),
  AVAILABLE_ROOMS: getApiUrl("/api/customer/guesthouses/rooms/list"),
  BOOKING_SUMMARY: getApiUrl("/api/customer/bookings/summary"),
  PAYMENT_METHODS: getApiUrl("/api/customer/paymentsMethod"),
  CREATE_BOOKING: getApiUrl("/api/customer/bookings/create"),
  REPORT_CREATE: getApiUrl("/api/report"),
  REPORT_ISSUE_TYPES: getApiUrl("/api/report/issueTypes"),
  GUESTHOUSE_NAMES: getApiUrl("/api/guesthouse/names"),
  REPORT_LIST: getApiUrl("/api/report/list"),
  PROPERTY_TYPES: getApiUrl("/api/guesthouse/property-types/list"),
  BML_PAYMENT_CREATE: getApiUrl("/api/customer/payments/bml/create"),
  BML_PAYMENT_VERIFY: getApiUrl("/api/customer/payments/bml/verify"),
  CONTACT_US: getApiUrl("/api/public/contact-us"),
  RECOMMENDED_GUESTHOUSES: getApiUrl("/api/public/recommended-guesthouses"),
  FAQS: getApiUrl("/api/public/faqs"),
  PRIVACY_POLICY: getApiUrl("/api/public/privacy-policy"),
  TERMS_CONDITIONS: getApiUrl("/api/public/terms-conditions"),
  ACTIVITY_CATEGORIES: getApiUrl("/api/public/activity-categories"),
  ACTIVITIES: getApiUrl("/api/public/activities"),
  ACTIVITY_BOOKING_SUMMARY: getApiUrl("/api/customer/activities/bookings/summary"),
  ACTIVITY_BOOKING_CREATE: getApiUrl("/api/customer/activities/bookings/create"),
  ACTIVITY_BML_VERIFY: getApiUrl("/api/customer/activities/bookings/verify-bml"),
  ACTIVITY_BOOKINGS_MY_LIST: getApiUrl("/api/customer/activities/bookings/my-list"),
  ACTIVITY_BOOKING_CANCEL: getApiUrl("/api/customer/activities/bookings/cancel"),
  NOTIFICATIONS_LIST: getApiUrl("/api/customer/notifications/list"),
  NOTIFICATION_READ: getApiUrl("/api/customer/notifications/read"),
  NOTIFICATION_DELETE: getApiUrl("/api/customer/notifications/delete"),
  NOTIFICATIONS_DELETE_ALL: getApiUrl("/api/customer/notifications/delete-all"),
  NOTIFICATIONS_NEW_COUNT: getApiUrl("/api/customer/notifications/new-count"),
  COUNTRIES: getApiUrl("/api/public/countries"),
  PUBLIC_PROMOS: getApiUrl("/api/public/promos"),
  CUSTOMER_PROMOS_LIST: getApiUrl("/api/customer/promos/list"),
  CUSTOMER_PROMO_DETAILS: getApiUrl("/api/customer/promos/details"),
  CUSTOMER_PROMO_APPLY: getApiUrl("/api/customer/promos/apply"),
  CUSTOMER_PROMO_REMOVE: getApiUrl("/api/customer/promos/remove"),
  CUSTOMER_PROMO_RECOMMENDED: getApiUrl("/api/customer/promos/recommended"),
};

export default API_ENDPOINTS;
