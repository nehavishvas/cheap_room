import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { TRANSLATIONS } from "../utils/translations";

const LanguageContext = createContext({
  lang: "en",
  setLanguage: () => {},
  t: (key, fallback) => fallback || key
});

const getStoredLang = () => {
  return localStorage.getItem("appLang") === "cn" ? "cn" : "en";
};

export const LanguageProvider = ({ children }) => {
  const [lang, setLang] = useState(getStoredLang);

  const setLanguage = useCallback((nextLang) => {
    const normalized = nextLang === "cn" ? "cn" : "en";
    localStorage.setItem("appLang", normalized);
    setLang(normalized);
    window.dispatchEvent(new Event("langChange"));
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === "cn" ? "zh-CN" : "en";
  }, [lang]);

  useEffect(() => {
    const syncLang = () => {
      setLang(getStoredLang());
    };
    window.addEventListener("storage", syncLang);
    window.addEventListener("langChange", syncLang);
    return () => {
      window.removeEventListener("storage", syncLang);
      window.removeEventListener("langChange", syncLang);
    };
  }, []);

  const t = useCallback(
    (key, fallback) => {
      return TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.en?.[key] ?? fallback ?? key;
    },
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useLanguage = () => useContext(LanguageContext);
