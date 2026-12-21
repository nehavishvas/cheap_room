import axios from "axios";
import { API_BASE_URL } from "./apiConfig";

export { API_BASE_URL };

// In-flight request deduplication & short-lived cache for shared public metadata APIs
const CACHE_TTL_MS = 60 * 1000;
const responseCache = new Map();
const inFlightRequests = new Map();

const cachedGet = (cacheKey, fetcher) => {
  const cached = responseCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return Promise.resolve(cached.data);
  }
  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey);
  }
  const promise = fetcher()
    .then((data) => {
      if (data?.success) {
        responseCache.set(cacheKey, { data, timestamp: Date.now() });
      }
      return data;
    })
    .finally(() => {
      inFlightRequests.delete(cacheKey);
    });
  inFlightRequests.set(cacheKey, promise);
  return promise;
};

/**
 * Fetch public guesthouses list with search, filter, sort, pagination & language params
 */
export const getGuestHouses = async (params = {}) => {
  const queryParams = {
    lang: params.lang || "en",
    page: params.page || 1,
    limit: params.limit || 10,
  };

  if (params.destination && params.destination.trim()) {
    queryParams.destination = params.destination.trim();
  }
  if (params.atollId) {
    queryParams.atollId = params.atollId;
  }
  if (params.islandId) {
    queryParams.islandId = params.islandId;
  }
  if (params.facilities) {
    queryParams.facilities = params.facilities;
  }
  if (params.bedType) {
    queryParams.bedType = params.bedType;
  }
  if (params.bedTypeId) {
    queryParams.bedTypeId = params.bedTypeId;
  }
  if (params.checkIn) {
    queryParams.checkIn = params.checkIn;
  }
  if (params.checkOut) {
    queryParams.checkOut = params.checkOut;
  }
  if (params.rooms) {
    queryParams.rooms = params.rooms;
  }
  if (params.adults !== undefined && params.adults !== null) {
    queryParams.adults = params.adults;
  }
  if (params.children !== undefined && params.children !== null) {
    queryParams.children = params.children;
  }
  if (params.guests) {
    queryParams.guests = params.guests;
  }
  if (params.minPrice !== undefined && params.minPrice !== null && params.minPrice > 0) {
    queryParams.minPrice = params.minPrice;
  }
  if (params.maxPrice !== undefined && params.maxPrice !== null) {
    queryParams.maxPrice = params.maxPrice;
  }
  if (params.sort) {
    queryParams.sort = params.sort;
  }
  if (params.propertyType) {
    queryParams.propertyType = params.propertyType;
  }

  const response = await axios.get(`${API_BASE_URL}/api/public/guesthouses`, {
    params: queryParams,
  });

  return response.data;
};

/**
 * Fetch single guesthouse details by ID with language query param
 */
export const getGuestHouseDetails = async (id, lang = "en") => {
  const response = await axios.get(`${API_BASE_URL}/api/public/guesthouses/${id}`, {
    params: { lang },
  });

  return response.data;
};

/**
 * Fetch filter options (atolls) with language query param
 */
export const getFilterOptions = async (lang = "en") => {
  return cachedGet(`filter-options:${lang}`, async () => {
    const response = await axios.get(`${API_BASE_URL}/api/public/filter-options`, {
      params: { lang },
    });
    return response.data;
  });
};

/**
 * Fetch islands for a selected atoll by atollId and language query param
 */
export const getIslandsByAtoll = async (atollId, lang = "en") => {
  return cachedGet(`islands:${atollId}:${lang}`, async () => {
    const response = await axios.get(`${API_BASE_URL}/api/public/islands`, {
      params: { lang, atollId },
    });
    return response.data;
  });
};

/**
 * Toggle (add or remove) a guesthouse in logged-in customer's favorites
 */
export const toggleFavoriteGuestHouse = async (guesthouseId, token) => {
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/favorites/add`,
    { guesthouseId },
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
 * Fetch public reviews, averageRating & ratingDistribution for a specific guesthouse (no token required)
 */
export const getGuestHouseReviews = async (guestHouseId, lang = "en") => {
  const response = await axios.get(
    `${API_BASE_URL}/api/public/reviews/list`,
    {
      params: {
        guestHouseId,
        lang,
      },
    }
  );

  return response.data;
};

/**
 * Fetch logged-in customer's favorite guesthouses list
 */
export const getFavoritesList = async (token) => {
  const response = await axios.post(
    `${API_BASE_URL}/api/customer/favorites/list`,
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
 * Fetch active property types for Header navigation tabs
 */
export const getPropertyTypes = async (lang = "en") => {
  return cachedGet(`property-types:${lang}`, async () => {
    const response = await axios.get(
      `${API_BASE_URL}/api/guesthouse/property-types/list`,
      {
        params: { lang },
      }
    );
    return response.data;
  });
};

/**
 * 29. Fetch top recommended guesthouses (sorted by rating & reviews, optional atollId)
 */
export const getRecommendedGuestHouses = async (params = {}) => {
  const queryParams = {
    lang: params.lang || "en",
    limit: params.limit || 6,
  };
  if (params.atollId) {
    queryParams.atollId = params.atollId;
  }

  const response = await axios.get(
    `${API_BASE_URL}/api/public/recommended-guesthouses`,
    { params: queryParams }
  );

  return response.data;
};

/**
 * Fetch public top destinations (active atolls sorted by accommodation count)
 */
export const getTopDestinations = async (params = {}) => {
  const lang = params.lang || "en";
  const limit = params.limit || 10;

  return cachedGet(`top-destinations:${lang}:${limit}`, async () => {
    const response = await axios.get(
      `${API_BASE_URL}/api/public/top-destinations`,
      {
        params: { lang, limit },
      }
    );
    return response.data;
  });
};
