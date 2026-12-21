import React, { useState, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import Swal from "sweetalert2";
import Header from "../Header";
import Footer from "../Footer";
import FooterCopyRight from "../FooterCopyRight";
import { API_ENDPOINTS } from "../../utils/apiConfig";
import { setCookie } from "../../utils/cookieUtils";
import { useLanguage } from "../../context/LanguageContext";
import { saveUserCurrencyInfo } from "../../context/CurrencyContext";

const Login = () => {
  const { lang, t } = useLanguage();
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const passwordInputRef = useRef(null);

  const togglePasswordVisibility = () => {
    setIsPasswordVisible((prev) => !prev);
  };

  // Backend login API from centralized config
  const URL = API_ENDPOINTS.LOGIN;

  const inputType = isPasswordVisible ? "text" : "password";
  const iconClass = isPasswordVisible ? "fa-eye-slash" : "fa-eye";
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = searchParams.get("redirect");

  const [identifier, setIdentifier] = useState(""); // can be email or phone
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("customer"); // "customer" | "guesthouse"
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();

    if (!identifier || !password) {
      return Swal.fire("Required Fields", "Please enter your email or phone and password.", "error");
    }

    try {
      setLoading(true);

      // Detect if it's email or phone and send language: 1 (English) or 2 (Chinese) & selected role
      const isEmail = identifier.includes("@");
      const langCode = lang === "cn" ? 2 : 1;
      const loginData = isEmail
        ? { email: identifier, password, language: langCode, role }
        : { phone: identifier, password, language: langCode, role };

      const { data } = await axios.post(URL, loginData);

      const user = data?.user || data?.data;
      const token = data?.token || user?.token;

      if (!data?.success || (!user && !token)) {
        throw new Error(data?.message || "Login failed");
      }

      const userId = user?.id || user?._id || "";
      const userName = user?.name || "";
      const userEmail = user?.email || "";
      let userImage = user?.profileImage || user?.image || user?.avatar || "";
      let profileData = null;

      if ((!userImage || !user?.countryCode) && token) {
        try {
          const profileRes = await axios.post(
            API_ENDPOINTS.PROFILE,
            {},
            {
              params: { lang },
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
            }
          );
          profileData = profileRes.data?.data || null;
          if (!userImage) {
            userImage = profileData?.profileImage || "";
          }
        } catch {
          // Ignore profile fetch error on login
        }
      }

      // Save user details in both localStorage and cookies
      if (userId) {
        localStorage.setItem("id", userId);
        setCookie("id", userId, 7);
      }
      if (token) {
        localStorage.setItem("token", token);
        setCookie("token", token, 7);
      }
      if (userName) {
        localStorage.setItem("name", userName);
        setCookie("name", userName, 7);
      }
      if (userEmail) {
        localStorage.setItem("email", userEmail);
        setCookie("email", userEmail, 7);
      }
      if (userImage) {
        localStorage.setItem("profileImage", userImage);
        setCookie("profileImage", userImage, 7);
      }
      saveUserCurrencyInfo({ ...(user || {}), ...(profileData || {}) });
      setCookie("role", user?.role || role, 7);
      sessionStorage.setItem("profilePhotoChecked", "1");
      window.dispatchEvent(new Event("authChange"));

      Swal.fire("Success", "Logged in successfully!", "success");
      navigate(redirectTarget || "/");
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        "Something went wrong during login.";
      Swal.fire("Login Failed", msg, "error");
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
                <h2>{t("signIn")}</h2>
                <ul>
                  <li>
                    <Link to="/">{t("navHome")}</Link>
                  </li>
                  <li>
                    <i className="fas fa-angle-right" />
                  </li>
                  <li>{t("signIn")}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Slim Trust Highlights Bar */}
      {/* <div className="about-stats-compact-bar">
        <div className="container">
          <div className="row g-2 text-center align-items-center">
            <div className="col-lg-3 col-md-6 col-6">
              <div className="compact-stat-item">
                <span className="compact-stat-num">250+</span>
                <span className="compact-stat-label">Verified Guesthouses</span>
              </div>
            </div>
            <div className="col-lg-3 col-md-6 col-6">
              <div className="compact-stat-item">
                <span className="compact-stat-num">Instant</span>
                <span className="compact-stat-label">Booking Confirmation</span>
              </div>
            </div>
            <div className="col-lg-3 col-md-6 col-6">
              <div className="compact-stat-item">
                <span className="compact-stat-num">Best Rate</span>
                <span className="compact-stat-label">Direct Host Guarantee</span>
              </div>
            </div>
            <div className="col-lg-3 col-md-6 col-6">
              <div className="compact-stat-item">
                <span className="compact-stat-num">4.9 ★</span>
                <span className="compact-stat-label">Member Satisfaction</span>
              </div>
            </div>
          </div>
        </div>
      </div> */}

      {/* Main Login Form Section */}
      <section className="login-form-info-main-area">
        <div className="container">
          <div className="auth-split-card-container">
            <div className="row g-0 align-items-stretch">
              {/* Left Column: Hero Branding Pane */}
              <div className="col-lg-6 col-md-12">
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
                        <i className="fa-solid fa-umbrella-beach me-1" /> {t("loginHeroPill")}
                      </span>

                      <h1 className="auth-hero-title">{t("loginHeroTitle")}</h1>
                      <p className="auth-hero-desc">
                        {t("loginHeroDesc")}
                      </p>

                      <ul className="auth-hero-perks">
                        <li className="auth-hero-perk-item">
                          <i className="fa-solid fa-circle-check" />
                          <span>{t("loginPerk1")}</span>
                        </li>
                        <li className="auth-hero-perk-item">
                          <i className="fa-solid fa-circle-check" />
                          <span>{t("loginPerk2")}</span>
                        </li>
                        <li className="auth-hero-perk-item">
                          <i className="fa-solid fa-circle-check" />
                          <span>{t("loginPerk3")}</span>
                        </li>
                      </ul>
                    </div>

                    <div className="auth-hero-switch-box">
                      <p className="auth-hero-switch-text">{t("newToPlatform")}</p>
                      <Link
                        to={
                          redirectTarget
                            ? `/signup?redirect=${encodeURIComponent(redirectTarget)}`
                            : "/signup"
                        }
                        className="auth-hero-switch-btn"
                      >
                        <span>{t("createAccount")}</span>
                        <i className="fa-solid fa-arrow-right" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Sign In Form Pane */}
              <div className="col-lg-6 col-md-12">
                <div className="auth-form-pane">
                  <div className="auth-form-header">
                    <span className="auth-form-badge">{t("signIn")}</span>
                    <h2 className="auth-form-title">{t("accessYourAccount")}</h2>
                    <p className="auth-form-subtitle">
                      {t("loginSubtitle")}
                    </p>
                  </div>

                  <form onSubmit={handleLogin}>
                    {/* Role Dropdown */}
                    <div className="auth-field-group">
                      <label className="auth-field-label" htmlFor="loginRole">
                        {t("roleLabel", "Role")}
                      </label>
                      <div className="auth-input-wrapper">
                        <i className="fa-solid fa-user-tag input-leading-icon" />
                        <select
                          id="loginRole"
                          value={role}
                          onChange={(e) => setRole(e.target.value)}
                          className="auth-input-control"
                          required
                        >
                          <option value="customer">{t("customerTab", "Customer")}</option>
                          <option value="guesthouse">{t("serviceProviderTab", "Service Provider")}</option>
                        </select>
                      </div>
                    </div>

                    {/* Identifier Input */}
                    <div className="auth-field-group">
                      <label className="auth-field-label" htmlFor="identifier">
                        {t("emailOrPhoneLabel")}
                      </label>
                      <div className="auth-input-wrapper">
                        <i className="fa-regular fa-envelope input-leading-icon" />
                        <input
                          type="text"
                          id="identifier"
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          className="auth-input-control"
                          placeholder={t("emailOrPhonePlaceholder")}
                          required
                        />
                      </div>
                    </div>

                    {/* Password Input */}
                    <div className="auth-field-group">
                      <label className="auth-field-label" htmlFor="password">
                        {t("passwordLabel")}
                      </label>
                      <div className="auth-input-wrapper">
                        <i className="fa-solid fa-lock input-leading-icon" />
                        <input
                          type={inputType}
                          id="password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="auth-input-control"
                          placeholder={t("enterPasswordPlaceholder")}
                          ref={passwordInputRef}
                          required
                        />
                        <button
                          type="button"
                          className="auth-password-toggle-btn"
                          onClick={togglePasswordVisibility}
                          aria-label="Toggle password visibility"
                        >
                          <i className={`fa-solid ${iconClass}`} />
                        </button>
                      </div>
                    </div>

                    {/* Remember Me & Forgot Password */}
                    <div className="auth-options-row">
                      <label className="auth-checkbox-label">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                        />
                        <span>{t("rememberMe")}</span>
                      </label>
                      <Link to="/forgot-password" className="auth-forgot-link">
                        <i className="fa-solid fa-key" /> {t("forgotPasswordLink")}
                      </Link>
                    </div>

                    {/* Submit Button */}
                    <button type="submit" className="auth-submit-btn" disabled={loading}>
                      {loading ? (
                        <>
                          <i className="fa-solid fa-spinner fa-spin" /> {t("signingInBtn")}
                        </>
                      ) : (
                        <>
                          <i className="fa-solid fa-right-to-bracket" /> {t("signIn")}
                        </>
                      )}
                    </button>

                    {/* Social Divider */}
                    <div className="auth-social-divider">
                      <span>{t("orContinueWith")}</span>
                    </div>

                    {/* Social Buttons */}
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

                    {/* Bottom Prompt */}
                    <p className="auth-bottom-prompt">
                      {t("noAccountYet")}{" "}
                      <Link
                        to={
                          redirectTarget
                            ? `/signup?redirect=${encodeURIComponent(redirectTarget)}`
                            : "/signup"
                        }
                      >
                        {t("signUpFree")} <i className="fa-solid fa-arrow-right ms-1" />
                      </Link>
                    </p>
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

export default Login;
