import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import Swal from "sweetalert2";
import Header from "../Header";
import Footer from "../Footer";
import FooterCopyRight from "../FooterCopyRight";
import { setCookie } from "../../utils/cookieUtils";
import { API_ENDPOINTS, getApiUrl } from "../../utils/apiConfig";
import { useLanguage } from "../../context/LanguageContext";
import { saveUserCurrencyInfo } from "../../context/CurrencyContext";

const REGISTER_API_URL = API_ENDPOINTS.REGISTER;

// Country-specific phone digit length rules (by ISO code, with dialing-code fallback)
const PHONE_RULES_BY_ISO = {
  IN: { min: 10, max: 10 },
  MV: { min: 7, max: 7 },
  CN: { min: 11, max: 11 },
  US: { min: 10, max: 10 },
  CA: { min: 10, max: 10 },
  GB: { min: 10, max: 11 },
  AE: { min: 9, max: 9 },
  SA: { min: 9, max: 9 },
  SG: { min: 8, max: 8 },
  MY: { min: 9, max: 10 },
  LK: { min: 9, max: 9 },
  PK: { min: 10, max: 10 },
  BD: { min: 10, max: 10 },
  AU: { min: 9, max: 9 },
  DE: { min: 10, max: 11 },
  FR: { min: 9, max: 9 },
  JP: { min: 10, max: 10 },
  KR: { min: 9, max: 11 },
  TH: { min: 9, max: 9 },
  ID: { min: 9, max: 12 },
  RU: { min: 10, max: 10 },
};

const PHONE_RULES_BY_CODE = {
  "+91": { min: 10, max: 10 },
  "+960": { min: 7, max: 7 },
  "+86": { min: 11, max: 11 },
  "+1": { min: 10, max: 10 },
  "+44": { min: 10, max: 11 },
  "+971": { min: 9, max: 9 },
  "+966": { min: 9, max: 9 },
  "+65": { min: 8, max: 8 },
  "+60": { min: 9, max: 10 },
  "+94": { min: 9, max: 9 },
  "+92": { min: 10, max: 10 },
  "+880": { min: 10, max: 10 },
  "+61": { min: 9, max: 9 },
  "+49": { min: 10, max: 11 },
  "+33": { min: 9, max: 9 },
  "+81": { min: 10, max: 10 },
  "+82": { min: 9, max: 11 },
  "+66": { min: 9, max: 9 },
  "+62": { min: 9, max: 12 },
  "+7": { min: 10, max: 10 },
};

const getPhoneRuleForCountry = (country) => {
  if (!country) return { min: 7, max: 15 };
  const iso = String(country.isoCode || "").toUpperCase();
  const code = String(country.countryCode || "").trim();
  return (
    PHONE_RULES_BY_ISO[iso] ||
    PHONE_RULES_BY_CODE[code] || { min: 7, max: 15 }
  );
};

const Registration = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = searchParams.get("redirect");
  const { lang, t } = useLanguage();
  const [formData, setFormData] = useState({
    fullName: "",
    phone: "",
    address: "",
    countryId: "",
    email: "",
    password: "",
    termsAccepted: false,
  });

  const [countries, setCountries] = useState([]);
  const [countriesLoading, setCountriesLoading] = useState(false);
  const [isCountryOpen, setIsCountryOpen] = useState(false);
  const [countrySearchInput, setCountrySearchInput] = useState("");
  const [debouncedCountrySearch, setDebouncedCountrySearch] = useState("");
  const [selectedCountryObj, setSelectedCountryObj] = useState(null);
  const countryDropdownRef = useRef(null);

  const [profileImageFile, setProfileImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [loading, setLoading] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState("customer"); // "customer" | "guesthouse"

  // Close country dropdown on outside click
  useEffect(() => {
    const handleOutside = (e) => {
      if (
        countryDropdownRef.current &&
        !countryDropdownRef.current.contains(e.target)
      ) {
        setIsCountryOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Debounce country search input for /api/public/countries?search=...
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedCountrySearch(countrySearchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [countrySearchInput]);

  // API #90: Fetch active countries list dynamically with lang & search
  useEffect(() => {
    let isCancelled = false;
    setCountriesLoading(true);
    const countriesUrl =
      API_ENDPOINTS.COUNTRIES || getApiUrl("/api/public/countries");
    axios
      .get(countriesUrl, {
        params: {
          lang: lang || "en",
          ...(debouncedCountrySearch ? { search: debouncedCountrySearch } : {}),
        },
      })
      .then((res) => {
        if (isCancelled) return;
        const list = Array.isArray(res.data?.data) ? res.data.data : [];
        setCountries(list);
      })
      .catch(() => {
        if (!isCancelled) setCountries([]);
      })
      .finally(() => {
        if (!isCancelled) setCountriesLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [lang, debouncedCountrySearch]);

  const selectedCountry =
    selectedCountryObj ||
    countries.find((c) => String(c.id || c._id) === String(formData.countryId)) ||
    null;
  const phoneRule = getPhoneRuleForCountry(selectedCountry);

  const handleSelectCountry = (country) => {
    const cId = String(country.id || country._id);
    const nextRule = getPhoneRuleForCountry(country);
    setSelectedCountryObj(country);
    setFormData((prevData) => ({
      ...prevData,
      countryId: cId,
      phone: prevData.phone.replace(/\D/g, "").slice(0, nextRule.max),
    }));
    setIsCountryOpen(false);
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (name === "countryId") {
      const nextCountry = countries.find(
        (c) => String(c.id || c._id) === String(value)
      );
      const nextRule = getPhoneRuleForCountry(nextCountry);
      setFormData((prevData) => ({
        ...prevData,
        countryId: value,
        phone: prevData.phone.replace(/\D/g, "").slice(0, nextRule.max),
      }));
      return;
    }
    if (name === "phone") {
      const digitsOnly = value.replace(/\D/g, "").slice(0, phoneRule.max);
      setFormData((prevData) => ({
        ...prevData,
        phone: digitsOnly,
      }));
      return;
    }
    setFormData((prevData) => ({
      ...prevData,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const validTypes = ["image/jpeg", "image/png", "image/webp"];
      if (!validTypes.includes(file.type)) {
        Swal.fire("Invalid File", "Please upload an image in JPG, PNG, or WEBP format.", "warning");
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        Swal.fire("File Too Large", "Image size must be less than 5MB.", "warning");
        return;
      }
      setProfileImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleRemoveImage = () => {
    setProfileImageFile(null);
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
      setImagePreview(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const name = formData.fullName.trim();
    const email = formData.email.trim();
    // 10-digit phone number check
    const phone = formData.phone.replace(/\D/g, "");
    const password = formData.password;
    const address = formData.address.trim();

    // Validations
    if (!name || name.length < 2) {
      Swal.fire("Validation Error", "Full Name must be at least 2 characters.", "warning");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email)) {
      Swal.fire("Validation Error", "Please provide a valid email address.", "warning");
      return;
    }

    if (!formData.countryId) {
      Swal.fire(
        "Validation Error",
        "Please select your country before entering phone number.",
        "warning"
      );
      return;
    }

    if (phone.length < phoneRule.min || phone.length > phoneRule.max) {
      const ruleText =
        phoneRule.min === phoneRule.max
          ? `exactly ${phoneRule.min} digits`
          : `between ${phoneRule.min} and ${phoneRule.max} digits`;
      const countryName = selectedCountry?.name || "selected country";
      Swal.fire(
        "Validation Error",
        `Phone number for ${countryName} must be ${ruleText}.`,
        "warning"
      );
      return;
    }

    if (!password || password.length < 6 || password.length > 20) {
      Swal.fire("Validation Error", "Password must be between 6 and 20 characters.", "warning");
      return;
    }

    if (!formData.termsAccepted) {
      Swal.fire("Terms Required", "Please accept the Terms & Conditions and Privacy Policy to proceed.", "warning");
      return;
    }

    try {
      setLoading(true);

      const formPayload = new FormData();
      formPayload.append("name", name);
      formPayload.append("email", email);
      formPayload.append("phone", phone);
      formPayload.append("password", password);
      formPayload.append("role", role);
      formPayload.append("language", lang === "cn" ? "2" : "1");
      if (formData.countryId) {
        formPayload.append("countryId", formData.countryId);
      }
      if (address) {
        formPayload.append("address", address);
      }
      if (profileImageFile) {
        formPayload.append("profileImage", profileImageFile);
      }

      const response = await axios.post(REGISTER_API_URL, formPayload, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      if (response.data?.success) {
        const resUser = response.data?.data || {};
        const userId = response.data?.id || resUser.id || resUser._id || "";
        const authToken =
          response.data?.token || response.data?.accessToken || "";
        const profileImg = resUser.profileImage || "";

        // Save token & user details in localStorage and cookies
        if (authToken) {
          localStorage.setItem("token", authToken);
          setCookie("token", authToken, 7);
        }
        if (userId) {
          localStorage.setItem("id", userId);
          setCookie("id", userId, 7);
        }
        localStorage.setItem("name", resUser.name || name);
        setCookie("name", resUser.name || name, 7);
        localStorage.setItem("email", resUser.email || email);
        setCookie("email", resUser.email || email, 7);
        setCookie("phone", resUser.phone || phone, 7);
        const savedRole = resUser.role || role;
        setCookie("role", savedRole, 7);
        if (profileImg) {
          localStorage.setItem("profileImage", profileImg);
          setCookie("profileImage", profileImg, 7);
        }
        saveUserCurrencyInfo(resUser);
        sessionStorage.setItem("profilePhotoChecked", "1");
        setCookie(
          "user",
          {
            id: userId,
            name: resUser.name || name,
            email: resUser.email || email,
            phone: resUser.phone || phone,
            role: savedRole,
            address,
            country: resUser.country || null,
            countryCode: resUser.countryCode || "",
            status: resUser.status || "active",
          },
          7
        );

        // If backend returned a token, log in immediately; otherwise show success and go to login
        if (authToken) {
          window.dispatchEvent(new Event("authChange"));
          navigate(redirectTarget || "/");
        } else {
          Swal.fire({
            icon: "success",
            title: "Registration Successful",
            text:
              response.data?.message ||
              "Your Service Provider account has been created successfully.",
            confirmButtonColor: "#F29E4C",
          }).then(() => {
            navigate(
              redirectTarget
                ? `/login?redirect=${encodeURIComponent(redirectTarget)}`
                : "/login"
            );
          });
        }
      } else {
        throw new Error(response.data?.message || "Registration failed");
      }
    } catch (err) {
      console.error("Registration error:", err);
      const errors = err.response?.data?.errors;
      if (Array.isArray(errors) && errors.length > 0) {
        const errorList = errors.map((item) => `• ${item.message}`).join("\n");
        Swal.fire("Registration Error", errorList, "error");
      } else {
        const msg =
          err.response?.data?.message ||
          err.message ||
          "Failed to create account. Please check your network connection.";
        Swal.fire("Registration Error", msg, "error");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Header />

      {/* Compact Image Breadcrumbs Section */}
      <section className="breadcrumbs-main-info-area">
        <div className="container">
          <div className="row">
            <div className="col-xl-12 col-lg-12 col-md-12">
              <div className="breadcrumbs-main-content">
                <h2>Sign Up</h2>
                <ul>
                  <li>
                    <Link to="/">Home</Link>
                  </li>
                  <li>
                    <i className="fas fa-angle-right" />
                  </li>
                  <li>Sign Up</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Registration Form Section */}
      <section className="login-form-info-main-area">
        <div className="container">
          <div className="auth-split-card-container">
            <div className="row g-0 align-items-stretch">
              {/* Left Column: Hero Branding Pane */}
              <div className="col-lg-5 col-md-12">
                <div className="auth-hero-pane">
                  <div className="auth-hero-overlay" />
                  <div className="auth-hero-content">
                    <div>
                      <div className="auth-logo-badge">
                        <Link to="/">
                          <img src="assets/images/logo/newlogo.png" alt="CheapRoomMV Logo" />
                        </Link>
                      </div>

                      <span className="auth-hero-pill">
                        <i className="fa-solid fa-compass me-1" /> {t("regHeroPill")}
                      </span>

                      <h1 className="auth-hero-title">{t("regHeroTitle")}</h1>
                      <p className="auth-hero-desc">
                        {t("regHeroDesc")}
                      </p>

                      <ul className="auth-hero-perks">
                        <li className="auth-hero-perk-item">
                          <i className="fa-solid fa-circle-check" />
                          <span>{t("regPerk1")}</span>
                        </li>
                        <li className="auth-hero-perk-item">
                          <i className="fa-solid fa-circle-check" />
                          <span>{t("regPerk2")}</span>
                        </li>
                        <li className="auth-hero-perk-item">
                          <i className="fa-solid fa-circle-check" />
                          <span>{t("regPerk3")}</span>
                        </li>
                      </ul>
                    </div>

                    <div className="auth-hero-switch-box">
                      <p className="auth-hero-switch-text">{t("alreadyRegistered")}</p>
                      <Link
                        to={
                          redirectTarget
                            ? `/login?redirect=${encodeURIComponent(redirectTarget)}`
                            : "/login"
                        }
                        className="auth-hero-switch-btn"
                      >
                        <span>{t("signIn")}</span>
                        <i className="fa-solid fa-arrow-right" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Registration Form Pane */}
              <div className="col-lg-7 col-md-12">
                <div className="auth-form-pane">
                  <div className="auth-form-header">
                    <span className="auth-form-badge">{t("signUp")}</span>
                    <h2 className="auth-form-title">{t("createFreeAccount")}</h2>
                    <p className="auth-form-subtitle">
                      {t("regSubtitle")}
                    </p>
                  </div>

                  {/* Role Tabs: Customer | Service Provider (guesthouse) */}
                  <div
                    className="d-flex gap-2 p-1 rounded-4 mb-4"
                    style={{ backgroundColor: "#f1f5f9", border: "1px solid #e2e8f0" }}
                    role="tablist"
                    aria-label="Account Role"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={role === "customer"}
                      className="btn flex-fill rounded-3 py-2 fw-semibold d-flex align-items-center justify-content-center gap-2"
                      style={{
                        backgroundColor: role === "customer" ? "#ffffff" : "transparent",
                        color: role === "customer" ? "#F29E4C" : "#475569",
                        border: "none",
                        boxShadow:
                          role === "customer" ? "0 2px 8px rgba(15, 23, 42, 0.08)" : "none",
                        transition: "all 0.2s ease",
                      }}
                      onClick={() => setRole("customer")}
                    >
                      <i className="fa-solid fa-user" />
                      <span>{t("customerTab", "Customer")}</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={role === "guesthouse"}
                      className="btn flex-fill rounded-3 py-2 fw-semibold d-flex align-items-center justify-content-center gap-2"
                      style={{
                        backgroundColor: role === "guesthouse" ? "#ffffff" : "transparent",
                        color: role === "guesthouse" ? "#F29E4C" : "#475569",
                        border: "none",
                        boxShadow:
                          role === "guesthouse" ? "0 2px 8px rgba(15, 23, 42, 0.08)" : "none",
                        transition: "all 0.2s ease",
                      }}
                      onClick={() => setRole("guesthouse")}
                    >
                      <i className="fa-solid fa-building" />
                      <span>{t("serviceProviderTab", "Service Provider")}</span>
                    </button>
                  </div>

                  <form onSubmit={handleSubmit}>
                    <div className="row g-3">
                      {/* Full Name */}
                      <div className="col-md-6 col-12">
                        <div className="auth-field-group">
                          <label className="auth-field-label" htmlFor="fullName">
                            {t("fullNameLabel")} <small className="text-muted">{t("min2Chars")}</small>
                          </label>
                          <div className="auth-input-wrapper">
                            <i className="fa-regular fa-user input-leading-icon" />
                            <input
                              type="text"
                              id="fullName"
                              name="fullName"
                              className="auth-input-control"
                              placeholder={t("fullNamePlaceholder")}
                              value={formData.fullName}
                              onChange={handleChange}
                              required
                            />
                          </div>
                        </div>
                      </div>

                      {/* Country Selection (Searchable dynamic dropdown via /api/public/countries) */}
                      <div className="col-md-6 col-12">
                        <div className="auth-field-group" ref={countryDropdownRef}>
                          <label className="auth-field-label" htmlFor="countryIdTrigger">
                            {t("countryLabel")}
                          </label>
                          <div className="auth-input-wrapper position-relative">
                            <i className="fa-solid fa-globe input-leading-icon" />
                            <button
                              type="button"
                              id="countryIdTrigger"
                              className="auth-input-control text-start d-flex align-items-center justify-content-between"
                              onClick={() => setIsCountryOpen((prev) => !prev)}
                              aria-expanded={isCountryOpen}
                              style={{ backgroundColor: "#ffffff" }}
                            >
                              <span
                                className={`text-truncate ${
                                  selectedCountry ? "text-dark" : "text-muted"
                                }`}
                              >
                                {selectedCountry
                                  ? `${selectedCountry.name}${
                                      selectedCountry.countryCode
                                        ? ` (${selectedCountry.countryCode})`
                                        : ""
                                    }`
                                  : t("selectCountry")}
                              </span>
                              <i
                                className={`fa-solid fa-chevron-down small text-muted ms-2`}
                                style={{
                                  transition: "transform 0.2s ease",
                                  transform: isCountryOpen
                                    ? "rotate(180deg)"
                                    : "rotate(0deg)",
                                }}
                              />
                            </button>

                            {isCountryOpen && (
                              <div
                                className="position-absolute start-0 end-0 mt-1 bg-white border rounded-3 shadow-lg p-2"
                                style={{ zIndex: 1050 }}
                              >
                                <div className="input-group input-group-sm mb-2">
                                  <span className="input-group-text bg-white border-end-0 text-muted">
                                    <i className="fa-solid fa-magnifying-glass" />
                                  </span>
                                  <input
                                    type="text"
                                    className="form-control border-start-0"
                                    placeholder={
                                      lang === "cn"
                                        ? "搜索国家、区号 (+960) 或代码..."
                                        : "Search country, code (+960), ISO..."
                                    }
                                    value={countrySearchInput}
                                    onChange={(e) =>
                                      setCountrySearchInput(e.target.value)
                                    }
                                    autoFocus
                                  />
                                </div>

                                <div
                                  style={{
                                    maxHeight: "210px",
                                    overflowY: "auto",
                                  }}
                                >
                                  {countriesLoading ? (
                                    <div className="text-center text-muted small py-3">
                                      {t("loadingCountries")}
                                    </div>
                                  ) : countries.length === 0 ? (
                                    <div className="text-center text-muted small py-3">
                                      No countries found
                                    </div>
                                  ) : (
                                    countries.map((c) => {
                                      const cId = String(c.id || c._id);
                                      const isSelected =
                                        String(formData.countryId) === cId;
                                      return (
                                        <button
                                          key={cId}
                                          type="button"
                                          className="btn btn-sm w-100 text-start d-flex align-items-center justify-content-between rounded-2 px-2 py-2"
                                          style={{
                                            backgroundColor: isSelected
                                              ? "#fff7ed"
                                              : "transparent",
                                            color: isSelected
                                              ? "#ea580c"
                                              : "#1e293b",
                                            fontWeight: isSelected ? 600 : 400,
                                            border: "none",
                                          }}
                                          onClick={() => handleSelectCountry(c)}
                                        >
                                          <span className="text-truncate me-2">
                                            {c.name}
                                          </span>
                                          {c.countryCode && (
                                            <span className="small text-muted flex-shrink-0">
                                              {c.countryCode}
                                            </span>
                                          )}
                                        </button>
                                      );
                                    })
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Phone Number (Validated by selected country) */}
                      <div className="col-md-6 col-12">
                        <div className="auth-field-group">
                          <label className="auth-field-label" htmlFor="phone">
                            {t("phoneNumberLabel")}{" "}
                            {selectedCountry && (
                              <small className="text-muted">
                                (
                                {phoneRule.min === phoneRule.max
                                  ? `${phoneRule.min} digits`
                                  : `${phoneRule.min}-${phoneRule.max} digits`}
                                )
                              </small>
                            )}
                          </label>
                          <div className="auth-input-wrapper d-flex align-items-center">
                            {selectedCountry?.countryCode ? (
                              <span
                                className="fw-semibold text-dark px-2 border-end"
                                style={{
                                  position: "absolute",
                                  left: "36px",
                                  fontSize: "13px",
                                  zIndex: 2,
                                }}
                              >
                                {selectedCountry.countryCode}
                              </span>
                            ) : null}
                            <i className="fa-solid fa-phone input-leading-icon" />
                            <input
                              type="tel"
                              id="phone"
                              name="phone"
                              maxLength={phoneRule.max}
                              disabled={!selectedCountry}
                              className="auth-input-control"
                              style={
                                selectedCountry?.countryCode
                                  ? { paddingLeft: "92px" }
                                  : undefined
                              }
                              placeholder={
                                selectedCountry
                                  ? t("phonePlaceholder")
                                  : t("selectCountryFirst")
                              }
                              value={formData.phone}
                              onChange={handleChange}
                              required
                            />
                          </div>
                        </div>
                      </div>

                      {/* Address / Property Location */}
                      <div className="col-md-6 col-12">
                        <div className="auth-field-group">
                          <label className="auth-field-label" htmlFor="address">
                            {t("addressLabel")}
                          </label>
                          <div className="auth-input-wrapper">
                            <i className="fa-solid fa-location-dot input-leading-icon" />
                            <input
                              type="text"
                              id="address"
                              name="address"
                              className="auth-input-control"
                              placeholder={t("addressPlaceholder")}
                              value={formData.address}
                              onChange={handleChange}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Email Address */}
                      <div className="col-md-6 col-12">
                        <div className="auth-field-group">
                          <label className="auth-field-label" htmlFor="email">
                            {t("emailAddressLabel")}
                          </label>
                          <div className="auth-input-wrapper">
                            <i className="fa-regular fa-envelope input-leading-icon" />
                            <input
                              type="email"
                              id="email"
                              name="email"
                              className="auth-input-control"
                              placeholder={t("emailPlaceholder")}
                              value={formData.email}
                              onChange={handleChange}
                              required
                            />
                          </div>
                        </div>
                      </div>

                      {/* Password */}
                      <div className="col-md-6 col-12">
                        <div className="auth-field-group">
                          <label className="auth-field-label" htmlFor="password">
                            {t("passwordLabel")} * <small className="text-muted">{t("password6to20")}</small>
                          </label>
                          <div className="auth-input-wrapper">
                            <i className="fa-solid fa-lock input-leading-icon" />
                            <input
                              type={showPassword ? "text" : "password"}
                              id="password"
                              name="password"
                              minLength={6}
                              maxLength={20}
                              className="auth-input-control"
                              placeholder={t("createPasswordPlaceholder")}
                              value={formData.password}
                              onChange={handleChange}
                              required
                            />
                            <button
                              type="button"
                              className="auth-password-toggle-btn"
                              onClick={() => setShowPassword(!showPassword)}
                              aria-label="Toggle password visibility"
                            >
                              <i className={`fa-solid ${showPassword ? "fa-eye-slash" : "fa-eye"}`} />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Optional Profile Image */}
                      <div className="col-12">
                        <div className="auth-field-group">
                          <label className="auth-field-label" htmlFor="profileImage">
                            {t("profileImageLabel")} <small className="text-muted">{t("profileImageOptional")}</small>
                          </label>
                          <div className="d-flex align-items-center gap-3">
                            <input
                              type="file"
                              id="profileImage"
                              name="profileImage"
                              accept="image/jpeg,image/png,image/webp"
                              onChange={handleFileChange}
                              className="form-control"
                              style={{
                                borderRadius: "10px",
                                borderColor: "#cbd5e1",
                                padding: "8px 12px",
                                fontSize: "13.5px",
                              }}
                            />
                            {imagePreview && (
                              <div className="d-flex align-items-center gap-2">
                                <img
                                  src={imagePreview}
                                  alt="Preview"
                                  style={{
                                    width: "40px",
                                    height: "40px",
                                    borderRadius: "50%",
                                    objectFit: "cover",
                                    border: "2px solid #F29E4C",
                                    flexShrink: 0,
                                  }}
                                />
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger"
                                  onClick={handleRemoveImage}
                                  style={{ borderRadius: "8px", padding: "4px 8px", fontSize: "12px" }}
                                >
                                  Remove
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Terms & Conditions Checkbox */}
                      <div className="col-12">
                        <div className="auth-terms-box">
                          <label className="auth-checkbox-label">
                            <input
                              type="checkbox"
                              name="termsAccepted"
                              checked={formData.termsAccepted}
                              onChange={handleChange}
                              required
                            />
                            <span>
                              {t("acceptTermsPrefix")} <Link to="/termandconditions" target="_blank">{t("termsConditions")}</Link> {t("andText")}{" "}
                              <Link to="/privacy-policy" target="_blank">{t("privacyPolicy")}</Link>
                            </span>
                          </label>
                        </div>
                      </div>

                      {/* Submit Button */}
                      <div className="col-12">
                        <button type="submit" className="auth-submit-btn" disabled={loading}>
                          {loading ? (
                            <>
                              <span
                                className="spinner-border spinner-border-sm me-2"
                                role="status"
                                aria-hidden="true"
                              />
                              <span>{t("creatingAccountBtn")}</span>
                            </>
                          ) : (
                            <>
                              <i className="fa-solid fa-user-plus" />
                              <span>
                                {role === "guesthouse"
                                  ? t("createProviderAccountBtn", "Create Service Provider Account")
                                  : t("createCustomerAccountBtn", "Create Customer Account")}
                              </span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* Social Divider */}
                      <div className="col-12">
                        <div className="auth-social-divider">
                          <span>{t("orSignUpWith")}</span>
                        </div>
                      </div>

                      {/* Social Buttons */}
                      <div className="col-12">
                        <div className="auth-social-grid">
                          <a
                            href="https://accounts.google.com/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="auth-social-btn"
                          >
                            <img
                              src="assets/images/login-registration-img/Google-icon.png"
                              alt="Google"
                            />
                            <span>Google</span>
                          </a>

                          <a
                            href="https://www.facebook.com/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="auth-social-btn"
                          >
                            <img
                              src="assets/images/login-registration-img/facebook-icon.png"
                              alt="Facebook"
                            />
                            <span>Facebook</span>
                          </a>
                        </div>
                      </div>

                      {/* Bottom Prompt */}
                      <div className="col-12">
                        <p className="auth-bottom-prompt">
                          {t("alreadyHaveAccount")}{" "}
                          <Link
                            to={
                              redirectTarget
                                ? `/login?redirect=${encodeURIComponent(redirectTarget)}`
                                : "/login"
                            }
                          >
                            {t("signIn")} <i className="fa-solid fa-arrow-right ms-1" />
                          </Link>
                        </p>
                      </div>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
      <FooterCopyRight />
    </>
  );
};

export default Registration;