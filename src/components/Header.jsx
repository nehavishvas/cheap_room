import React, { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import { getCookie, setCookie, removeCookie } from "../utils/cookieUtils";
import { API_ENDPOINTS } from "../utils/apiConfig";
import { useLanguage } from "../context/LanguageContext";
import { clearUserCurrencyInfo, saveUserCurrencyInfo } from "../context/CurrencyContext";
import { getPropertyTypes } from "../api/guesthouseApi";
import {
  getNotificationNewCount,
  invalidateNotificationCountCache,
} from "../api/notificationsApi";

const isValidAuthVal = (val) => Boolean(val && val !== "undefined" && val !== "null");

const getAuthInfo = () => {
  const token = getCookie("token") || localStorage.getItem("token");
  const name = getCookie("name") || localStorage.getItem("name");
  const id = getCookie("id") || localStorage.getItem("id");
  const profileImage = getCookie("profileImage") || localStorage.getItem("profileImage");

  const logged = isValidAuthVal(token) || isValidAuthVal(name) || isValidAuthVal(id);
  const validName = isValidAuthVal(name) ? name : "User";
  return {
    isLoggedIn: logged,
    userName: validName,
    profileImage: isValidAuthVal(profileImage) ? profileImage : "",
  };
};

const Header = () => {
  const location = useLocation();
  const navigate = useNavigate();

  // User state - checks cookies and localStorage for authentication
  const [isLoggedIn, setIsLoggedIn] = useState(() => getAuthInfo().isLoggedIn);
  const [userName, setUserName] = useState(() => getAuthInfo().userName);
  const [userAvatar, setUserAvatar] = useState(() => getAuthInfo().profileImage);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isNavCollapsed, setIsNavCollapsed] = useState(true);
  const profileRef = useRef(null);

  // Global language state (English / Chinese)
  const { lang: selectedLang, setLanguage, t } = useLanguage();
  const [isLangOpen, setIsLangOpen] = useState(false);
  const langRef = useRef(null);
  const [propertyTypes, setPropertyTypes] = useState([]);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);

  // Sync auth state on mount and when storage / authChange fires
  useEffect(() => {
    const updateAuth = () => {
      const auth = getAuthInfo();
      setIsLoggedIn(auth.isLoggedIn);
      setUserName(auth.userName);
      setUserAvatar(auth.profileImage);
    };

    updateAuth();
    window.addEventListener("storage", updateAuth);
    window.addEventListener("authChange", updateAuth);
    return () => {
      window.removeEventListener("storage", updateAuth);
      window.removeEventListener("authChange", updateAuth);
    };
  }, [location.pathname]);

  // Ensure profile photo is synced in Header right after login even if login API omits profileImage
  useEffect(() => {
    if (!isLoggedIn || userAvatar || sessionStorage.getItem("profilePhotoChecked")) return;
    const token = getCookie("token") || localStorage.getItem("token");
    if (!isValidAuthVal(token)) return;

    let isCancelled = false;
    axios
      .post(
        API_ENDPOINTS.PROFILE,
        {},
        {
          params: { lang: selectedLang },
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      )
      .then((res) => {
        if (isCancelled) return;
        sessionStorage.setItem("profilePhotoChecked", "1");
        const profileData = res.data?.data;
        if (profileData) {
          saveUserCurrencyInfo(profileData);
          window.dispatchEvent(new Event("authChange"));
        }
        const img = profileData?.profileImage;
        if (img) {
          localStorage.setItem("profileImage", img);
          setCookie("profileImage", img, 7);
          setUserAvatar(img);
        }
      })
      .catch(() => {});

    return () => {
      isCancelled = true;
    };
  }, [isLoggedIn, userAvatar, selectedLang]);

  // Close dropdowns on click outside
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setIsProfileOpen(false);
      }
      if (langRef.current && !langRef.current.contains(e.target)) {
        setIsLangOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // Fetch dynamic property type tabs for Header navigation
  useEffect(() => {
    let isCancelled = false;
    const loadPropertyTypes = async () => {
      try {
        const res = await getPropertyTypes(selectedLang);
        if (!isCancelled && res?.success && Array.isArray(res.data)) {
          setPropertyTypes(res.data.filter((item) => item.status !== false));
        }
      } catch (err) {
        console.error("Property types fetch error:", err);
      }
    };
    loadPropertyTypes();
    return () => {
      isCancelled = true;
    };
  }, [selectedLang]);

  // Fetch unread notification count for logged-in customer & sync on notificationsChange
  useEffect(() => {
    if (!isLoggedIn) {
      setUnreadNotificationsCount(0);
      return;
    }

    let isCancelled = false;
    const loadUnreadCount = (force = false) => {
      const token = getCookie("token") || localStorage.getItem("token");
      if (!isValidAuthVal(token)) return;
      getNotificationNewCount(token, force)
        .then((res) => {
          if (!isCancelled && res?.success) {
            setUnreadNotificationsCount(Number(res.unreadCount ?? 0));
          }
        })
        .catch(() => {});
    };

    loadUnreadCount(false);
    const handleNotifChange = () => loadUnreadCount(true);
    window.addEventListener("notificationsChange", handleNotifChange);
    return () => {
      isCancelled = true;
      window.removeEventListener("notificationsChange", handleNotifChange);
    };
  }, [isLoggedIn]);

  const handleLanguageChange = (langCode) => {
    setLanguage(langCode);
    setIsLangOpen(false);
  };

  const handleSignOut = () => {
    removeCookie("token");
    removeCookie("name");
    removeCookie("id");
    removeCookie("email");
    removeCookie("role");
    removeCookie("user");
    removeCookie("profileImage");
    localStorage.removeItem("token");
    localStorage.removeItem("name");
    localStorage.removeItem("id");
    localStorage.removeItem("email");
    localStorage.removeItem("profileImage");
    sessionStorage.removeItem("profilePhotoChecked");
    clearUserCurrencyInfo();
    invalidateNotificationCountCache();
    setUnreadNotificationsCount(0);
    setIsLoggedIn(false);
    setUserAvatar("");
    setIsProfileOpen(false);
    window.dispatchEvent(new Event("authChange"));
    navigate("/login");
  };

  const currentPropertyType = new URLSearchParams(location.search).get("propertyType") || "";

  const getPropertyTypeOrder = (pt) => {
    const key = `${pt?.name_en || ""} ${pt?.name || ""} ${pt?.slug || ""}`.toLowerCase();
    if (key.includes("guest")) return 0;
    if (key.includes("island")) return 1;
    if (key.includes("apartment")) return 2;
    if (key.includes("safari")) return 3;
    if (key.includes("resort") && !key.includes("resortss")) return 4;
    return 5;
  };

  const sortedPropertyTypes = [...propertyTypes].sort(
    (a, b) => getPropertyTypeOrder(a) - getPropertyTypeOrder(b)
  );

  const navLinks = [
    { path: "/", label: t("navHome") },
    // { path: "/room-list", label: t("navGuesthouse"), isAllStays: true },
    ...sortedPropertyTypes.map((pt) => {
      const ptId = pt.id || pt._id;
      return {
        path: `/room-list?propertyType=${ptId}`,
        label: pt.name,
        propertyTypeId: ptId,
      };
    }),
    { path: "/activities", label: t("navActivities", "Activities") },
  ];

  return (
    <header className="menu-detail-main-info">
      <nav className="navbar navbar-expand-lg modern-header stkey-menu">
        <div className="container header-container">
          {/* Brand Logo */}
          <Link to="/" className="navbar-brand header-logo-wrap">
            <img src="assets/images/logo/newlogo.png" alt="CheapRoom Logo" className="header-logo" />
          </Link>

          {/* Mobile Toggler */}
          <button
            className="navbar-toggler modern-toggler"
            type="button"
            onClick={() => setIsNavCollapsed(!isNavCollapsed)}
            aria-controls="modernNavbarNav"
            aria-expanded={!isNavCollapsed}
            aria-label="Toggle navigation"
          >
            <span className="navbar-toggler-icon" />
          </button>

          {/* Navigation Links */}
          <div className={`collapse navbar-collapse ${isNavCollapsed ? "" : "show"}`} id="modernNavbarNav">
            <ul className="navbar-nav mx-auto modern-nav">
              {navLinks.map((link) => {
                const isRoomListRoute =
                  location.pathname === "/room-list" ||
                  location.pathname === "/room-list-filter";
                const isActive = link.propertyTypeId
                  ? isRoomListRoute && currentPropertyType === link.propertyTypeId
                  : link.isAllStays
                  ? isRoomListRoute && !currentPropertyType
                  : location.pathname === link.path;
                return (
                  <li className="nav-item" key={link.path}>
                    <Link
                      to={link.path}
                      className={`nav-link modern-nav-link ${isActive ? "active" : ""}`}
                      onClick={() => setIsNavCollapsed(true)}
                    >
                      {link.label}
                    </Link>
                  </li>
                );
              })}
            </ul>

            {/* Right Action: Language Switcher + Auth Buttons (when logged out) OR User Profile Menu (when logged in) */}
            <div className="header-action-area" style={{ gap: "18px" }}>
              {/* Language Dropdown */}
              <div className="header-lang-wrap" ref={langRef}>
                <button
                  type="button"
                  className={`header-lang-trigger ${isLangOpen ? "active" : ""}`}
                  onClick={() => setIsLangOpen(!isLangOpen)}
                  aria-expanded={isLangOpen}
                >
                  <i className="fa-solid fa-globe" />
                  <span>{selectedLang === "cn" ? "中文" : "English"}</span>
                  <i className={`fa-solid fa-chevron-down user-chevron ${isLangOpen ? "rotate" : ""}`} />
                </button>

                {isLangOpen && (
                  <div className="header-lang-dropdown shadow-lg">
                    <button
                      type="button"
                      className={`header-lang-option ${selectedLang === "en" ? "active" : ""}`}
                      onClick={() => handleLanguageChange("en")}
                    >
                      <span>English</span>
                      {selectedLang === "en" && <i className="fa-solid fa-check" />}
                    </button>
                    <button
                      type="button"
                      className={`header-lang-option ${selectedLang === "cn" ? "active" : ""}`}
                      onClick={() => handleLanguageChange("cn")}
                    >
                      <span>中文 (Chinese)</span>
                      {selectedLang === "cn" && <i className="fa-solid fa-check" />}
                    </button>
                  </div>
                )}
              </div>

              {!isLoggedIn ? (
                (() => {
                  const isAuthPage = ["/login", "/signup", "/forgot-password"].includes(
                    location.pathname
                  );
                  const existingRedirect = new URLSearchParams(location.search).get(
                    "redirect"
                  );
                  const targetRedirect = isAuthPage
                    ? existingRedirect
                    : location.pathname !== "/"
                    ? `${location.pathname}${location.search}`
                    : "";
                  const redirectSuffix = targetRedirect
                    ? `?redirect=${encodeURIComponent(targetRedirect)}`
                    : "";
                  return (
                    <div className="header-auth-buttons">
                      <Link to={`/login${redirectSuffix}`} className="btn-header-signin">
                        {t("signIn")}
                      </Link>
                      <Link to={`/signup${redirectSuffix}`} className="btn-header-signup">
                        {t("signUp")}
                      </Link>
                    </div>
                  );
                })()
              ) : (
                <div className="d-flex align-items-center" style={{ gap: "18px" }}>
                  <Link
                    to="/notifications"
                    className="btn position-relative rounded-circle d-flex align-items-center justify-content-center"
                    style={{
                      width: "40px",
                      height: "40px",
                      backgroundColor: "#f8fafc",
                      border: "1px solid #e2e8f0",
                      color: "#334155",
                    }}
                    title={t("notifications", "Notifications")}
                    aria-label={t("notifications", "Notifications")}
                  >
                    <i className="fa-regular fa-bell" style={{ fontSize: "16px" }} />
                    {unreadNotificationsCount > 0 && (
                      <span
                        className="position-absolute top-0 start-100 translate-middle badge rounded-pill"
                        style={{
                          backgroundColor: "#F29E4C",
                          color: "#fff",
                          fontSize: "10.5px",
                          padding: "3px 6px",
                        }}
                      >
                        {unreadNotificationsCount > 99 ? "99+" : unreadNotificationsCount}
                      </span>
                    )}
                  </Link>

                  <div className="header-user-profile-wrap" ref={profileRef}>
                  <button
                    type="button"
                    className={`header-user-trigger ${isProfileOpen ? "active" : ""}`}
                    style={{ padding: "4px 10px 4px 4px", gap: "6px" }}
                    onClick={() => setIsProfileOpen(!isProfileOpen)}
                    aria-expanded={isProfileOpen}
                    title={userName}
                  >
                    <div className="user-avatar-wrap">
                      <img
                        src={
                          userAvatar ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(
                            userName
                          )}&background=20b2aa&color=fff`
                        }
                        alt={userName}
                        className="user-avatar"
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(
                            userName
                          )}&background=20b2aa&color=fff`;
                        }}
                      />
                    </div>
                    <i className={`fa-solid fa-chevron-down user-chevron ${isProfileOpen ? "rotate" : ""}`} />
                  </button>

                  {/* Profile Dropdown Menu Card */}
                  {isProfileOpen && (
                    <div className="header-profile-dropdown shadow-lg animate-dropdown">
                      <div className="dropdown-user-greeting">
                        <small>{t("signedInAs")}</small>
                        <h6>{userName}</h6>
                      </div>
                      <div className="dropdown-menu-list">
                        <Link
                          to="/my-account"
                          className="header-dropdown-item"
                          onClick={() => setIsProfileOpen(false)}
                        >
                          <span className="dropdown-item-icon">
                            <i className="fa-solid fa-user-gear" />
                          </span>
                          <span className="dropdown-item-title">
                            {selectedLang === "cn" ? "管理账户" : "Manage Account"}
                          </span>
                        </Link>

                        <button
                          type="button"
                          className="header-dropdown-item signout-btn"
                          onClick={handleSignOut}
                        >
                          <span className="dropdown-item-icon">
                            <i className="fa-solid fa-power-off" />
                          </span>
                          <span className="dropdown-item-title">{t("signOut")}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>
    </header>
  );
};

export default Header;
