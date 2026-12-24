import axios from "axios";
import { API_BASE_URL } from "./apiConfig";

const authHeaders = (token) => ({
  Authorization: `Bearer ${token}`,
  "Content-Type": "application/json",
});

/**
 * 109. Customer - Get My Wallet & Transactions
 * Method: POST /api/customer/wallet
 */
export const getMyWallet = async ({ page, limit } = {}, token) => {
  const payload = {};
  if (page !== undefined && page !== null) payload.page = page;
  if (limit !== undefined && limit !== null) payload.limit = limit;

  const response = await axios.post(
    `${API_BASE_URL}/api/customer/wallet`,
    payload,
    { headers: authHeaders(token) }
  );
  return response.data;
};

/**
 * 110. Customer - Initiate Wallet Top-Up via BML
 * Method: POST /api/customer/wallet/addAmount
 */
export const initiateWalletTopUp = async ({ amount, redirectUrl }, token) => {
  const payload = { amount: Number(amount) };
  if (redirectUrl) payload.redirectUrl = redirectUrl;

  const response = await axios.post(
    `${API_BASE_URL}/api/customer/wallet/addAmount`,
    payload,
    { headers: authHeaders(token) }
  );
  return response.data;
};

/**
 * 111. Customer - Verify Wallet Top-Up BML Payment
 * Method: POST /api/customer/wallet/verify-bml
 */
export const verifyWalletBmlPayment = async ({ transactionId }, token) => {
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/wallet/verify-bml`,
    { transactionId },
    { headers: authHeaders(token) }
  );
  return response.data;
};
