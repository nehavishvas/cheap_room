import axios from "axios";
import { API_BASE_URL } from "./apiConfig";

let countCache = null;
let countInFlight = null;
const COUNT_CACHE_TTL_MS = 15 * 1000;

export const invalidateNotificationCountCache = () => {
  countCache = null;
  countInFlight = null;
};

/**
 * 81. Fetch paginated notifications for logged-in customer
 */
export const getCustomerNotifications = async (
  { page = 1, limit = 10 } = {},
  token
) => {
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/notifications/list`,
    { page, limit },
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
 * 82. Mark a specific customer notification as read
 */
export const markNotificationAsRead = async (notificationId, token) => {
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/notifications/read`,
    { notificationId },
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );
  invalidateNotificationCountCache();
  return response.data;
};

/**
 * 83. Delete a single customer notification
 */
export const deleteNotification = async (notificationId, token) => {
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/notifications/delete`,
    { notificationId },
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );
  invalidateNotificationCountCache();
  return response.data;
};

/**
 * 84. Delete all notifications for logged-in customer
 */
export const deleteAllNotifications = async (token) => {
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/notifications/delete-all`,
    {},
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );
  invalidateNotificationCountCache();
  return response.data;
};

/**
 * 85. Fetch newCount and unreadCount for badge display (with deduplication)
 */
export const getNotificationNewCount = async (token, force = false) => {
  if (!force && countCache && Date.now() - countCache.ts < COUNT_CACHE_TTL_MS) {
    return countCache.data;
  }
  if (!force && countInFlight) {
    return countInFlight;
  }

  countInFlight = axios
    .post(
      `${API_BASE_URL}/api/customer/notifications/new-count`,
      {},
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      }
    )
    .then((res) => {
      if (res.data?.success) {
        countCache = { data: res.data, ts: Date.now() };
      }
      return res.data;
    })
    .finally(() => {
      countInFlight = null;
    });

  return countInFlight;
};
