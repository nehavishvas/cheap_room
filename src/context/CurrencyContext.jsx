import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { getCookie, setCookie, removeCookie } from "../utils/cookieUtils";

const CurrencyContext = createContext({
  countryCode: "",
  isLocal: false,
  currency: "USD",
  currencySymbol: "$",
  rateType: "tourist",
  formatPrice: (amount) => `$${Number(amount || 0).toLocaleString()}`,
});

const isValidVal = (val) => Boolean(val && val !== "undefined" && val !== "null");

// eslint-disable-next-line react-refresh/only-export-components
export const extractCurrencyFromUser = (userObj = {}) => {
  const countryCode =
    userObj?.countryCode || userObj?.country?.countryCode || "";
  const isLocal =
    typeof userObj?.isLocal === "boolean"
      ? userObj.isLocal
      : countryCode === "+960";
  const currency = userObj?.currency || (isLocal ? "MVR" : "USD");
  return { countryCode, isLocal, currency };
};

// eslint-disable-next-line react-refresh/only-export-components
export const saveUserCurrencyInfo = (userObj = {}) => {
  const { countryCode, isLocal, currency } = extractCurrencyFromUser(userObj);
  if (countryCode) {
    localStorage.setItem("countryCode", countryCode);
    setCookie("countryCode", countryCode, 7);
  }
  localStorage.setItem("isLocal", String(isLocal));
  setCookie("isLocal", String(isLocal), 7);
  localStorage.setItem("currency", currency);
  setCookie("currency", currency, 7);
};

// eslint-disable-next-line react-refresh/only-export-components
export const clearUserCurrencyInfo = () => {
  localStorage.removeItem("countryCode");
  localStorage.removeItem("isLocal");
  localStorage.removeItem("currency");
  removeCookie("countryCode");
  removeCookie("isLocal");
  removeCookie("currency");
};

const getStoredCurrencyState = () => {
  const token = getCookie("token") || localStorage.getItem("token");
  if (!isValidVal(token)) {
    return {
      countryCode: "",
      isLocal: false,
      currency: "USD",
    };
  }

  const storedCode = getCookie("countryCode") || localStorage.getItem("countryCode") || "";
  const storedIsLocal = getCookie("isLocal") ?? localStorage.getItem("isLocal");
  const storedCurrency = getCookie("currency") || localStorage.getItem("currency") || "";

  let isLocal = false;
  if (storedIsLocal === "true" || storedIsLocal === true) {
    isLocal = true;
  } else if (storedIsLocal === "false" || storedIsLocal === false) {
    isLocal = false;
  } else if (storedCode === "+960" || storedCurrency === "MVR") {
    isLocal = true;
  }

  const currency = storedCurrency || (isLocal ? "MVR" : "USD");
  return {
    countryCode: storedCode,
    isLocal,
    currency,
  };
};

export const CurrencyProvider = ({ children }) => {
  const [state, setState] = useState(getStoredCurrencyState);

  useEffect(() => {
    const syncCurrency = () => {
      setState(getStoredCurrencyState());
    };
    window.addEventListener("storage", syncCurrency);
    window.addEventListener("authChange", syncCurrency);
    return () => {
      window.removeEventListener("storage", syncCurrency);
      window.removeEventListener("authChange", syncCurrency);
    };
  }, []);

  const currencySymbol = state.isLocal ? "MVR " : "$";
  const rateType = state.isLocal ? "local" : "tourist";

  const formatPrice = useCallback(
    (amount) => {
      const num = Number(amount || 0);
      return `${currencySymbol}${num.toLocaleString()}`;
    },
    [currencySymbol]
  );

  return (
    <CurrencyContext.Provider
      value={{
        ...state,
        currencySymbol,
        rateType,
        formatPrice,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useCurrency = () => useContext(CurrencyContext);
