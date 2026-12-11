import axios from "axios";
import { API_BASE_URL } from "./apiConfig";

const authHeaders = (token) => ({
  Authorization: `Bearer ${token}`,
  "Content-Type": "application/json",
});

/**
 * 17. Get Available Rooms by Guesthouse (grouped by category)
 */
export const getAvailableRooms = async (payload, token) => {
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/guesthouses/rooms/list`,
    payload,
    { headers: authHeaders(token) }
  );
  return response.data;
};

/**
 * 18. Get Booking Summary (Price Calculation & Promo Discount)
 */
export const getBookingSummary = async (payload, token) => {
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/bookings/summary`,
    payload,
    { headers: authHeaders(token) }
  );
  return response.data;
};

/**
 * 19. Get Supported Payment Methods (Card, Paypal, UPI, Wallet)
 */
export const getPaymentMethods = async (token) => {
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/paymentsMethod`,
    {},
    { headers: authHeaders(token) }
  );
  return response.data;
};

/**
 * 20. Create Booking
 */
export const createBooking = async (payload, token) => {
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/bookings/create`,
    payload,
    { headers: authHeaders(token) }
  );
  return response.data;
};

/**
 * 25. BML Payment - Create Checkout Session
 */
export const createBmlPaymentSession = async (payload, token) => {
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/payments/bml/create`,
    payload,
    { headers: authHeaders(token) }
  );
  return response.data;
};

/**
 * 26. BML Payment - Verify Payment & Confirm Booking
 */
export const verifyBmlPayment = async (payload, token) => {
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/payments/bml/verify`,
    payload,
    { headers: authHeaders(token) }
  );
  return response.data;
};
