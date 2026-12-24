import React, { useState, useRef, useEffect } from "react";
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
  const otpRefs = [useRef(null), useRef(null), useRef(null), useRef(null)];

  const togglePasswordVisibility = () => {
    setIsPasswordVisible((prev) => !prev);
  };

  // Backend login APIs from centralized config
  const URL = API_ENDPOINTS.LOGIN;

  const inputType = isPasswordVisible ? "text" : "password";
  const iconClass = isPasswordVisible ? "fa-eye-slash" : "fa-eye";
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = searchParams.get("redirect");

  const [role, setRole] = useState("customer"); // "customer" | "guesthouse"
  const [loginMode, setLoginMode] = useState("password"); // "password" | "otp"

  // Password login state
  const [identifier, setIdentifier] = useState(""); // can be email or phone
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);

  // Phone + 4-digit OTP login state
  const [otpPhone, setOtpPhone] = useState("");
  const [otpDigits, setOtpDigits] = useState(["", "", "", ""]);
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [devOtp, setDevOtp] = useState("");

  useEffect(() => {
    if (resendTimer <= 0) return;
    const interval = setInterval(() => {
      setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendTimer]);

  const resetOtpFlow = () => {
    setOtpSent(false);
    setOtpDigits(["", "", "", ""]);
    setDevOtp("");
    setResendTimer(0);
  };

  const handleRoleChange = (nextRole) => {
    if (nextRole === role) return;
    setRole(nextRole);
    resetOtpFlow();
  };

  const handleLoginModeChange = (nextMode) => {
    if (nextMode === loginMode) return;
    setLoginMode(nextMode);
    if (nextMode === "password") {
      resetOtpFlow();
    }
  };

  const finalizeLoginSuccess = async (data) => {
    const user = data?.user || data?.data;
    const token = data?.token || user?.token;

    if (!data?.success || (!user && !token)) {
      throw new Error(data?.message || "Login failed");
    }

    const userId = data?.userId || user?.id || user?._id || "";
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
    setCookie("role", data?.role || user?.role || role, 7);
    sessionStorage.setItem("profilePhotoChecked", "1");
    window.dispatchEvent(new Event("authChange"));

    Swal.fire({
      icon: "success",
      title: "Success",
      text: data?.message || "Logged in successfully!",
      confirmButtonColor: "#F29E4C",
    });
    navigate(redirectTarget || "/");
  };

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
      await finalizeLoginSuccess(data);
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

  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    const cleanedPhone = String(otpPhone || "").trim();
    if (!cleanedPhone || cleanedPhone.replace(/\D/g, "").length < 6) {
      Swal.fire({
        icon: "warning",
        title: "Invalid Phone Number",
        text: "Please enter your registered phone number.",
        confirmButtonColor: "#F29E4C",
      });
      return;
    }

    try {
      setSendingOtp(true);
      const langCode = lang === "cn" ? 2 : 1;
      const { data } = await axios.post(API_ENDPOINTS.LOGIN_PHONE_SEND_OTP, {
        phone: cleanedPhone,
        role,
        language: langCode,
      });

      if (!data?.success) {
        throw new Error(data?.message || "Failed to send OTP.");
      }

      setOtpSent(true);
      setOtpDigits(["", "", "", ""]);
      setResendTimer(60);
      setDevOtp(data?.otp ? String(data.otp) : "");
      setTimeout(() => otpRefs[0].current?.focus(), 120);

      Swal.fire({
        icon: "success",
        title: "OTP Sent",
        text:
          data?.message ||
          "A 4-digit OTP has been sent to your registered phone number.",
        timer: 2200,
        showConfirmButton: false,
      });
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        "Unable to send login OTP.";
      Swal.fire({
        icon: "error",
        title: "OTP Error",
        text: msg,
        confirmButtonColor: "#F29E4C",
      });
    } finally {
      setSendingOtp(false);
    }
  };

  const handleOtpDigitChange = (index, value) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    const updated = [...otpDigits];
    updated[index] = digit;
    setOtpDigits(updated);

    if (digit && index < 3) {
      otpRefs[index + 1].current?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpRefs[index - 1].current?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 4);
    if (!pasted) return;
    e.preventDefault();
    const next = ["", "", "", ""];
    for (let i = 0; i < pasted.length; i += 1) {
      next[i] = pasted[i];
    }
    setOtpDigits(next);
    const focusIndex = Math.min(pasted.length, 3);
    otpRefs[focusIndex].current?.focus();
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const otpCode = otpDigits.join("");
    if (otpCode.length !== 4) {
      Swal.fire({
        icon: "warning",
        title: "Enter 4-Digit OTP",
        text: "Please enter the complete 4-digit OTP sent to your phone.",
        confirmButtonColor: "#F29E4C",
      });
      return;
    }

    try {
      setVerifyingOtp(true);
      const langCode = lang === "cn" ? 2 : 1;
      const { data } = await axios.post(API_ENDPOINTS.LOGIN_PHONE_VERIFY_OTP, {
        phone: String(otpPhone || "").trim(),
        otp: otpCode,
        role,
        language: langCode,
      });

      await finalizeLoginSuccess(data);
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        "Invalid or expired OTP. Please try again.";
      Swal.fire({
        icon: "error",
        title: "Verification Failed",
        text: msg,
        confirmButtonColor: "#F29E4C",
      });
    } finally {
      setVerifyingOtp(false);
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

                  {/* Role Tabs (Customer / Service Provider) */}
                  <div
                    className="d-flex p-1 rounded-3 mb-3"
                    style={{
                      backgroundColor: "#f1f5f9",
                      border: "1px solid #e2e8f0",
                      gap: "6px",
                    }}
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
                      onClick={() => handleRoleChange("customer")}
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
                      onClick={() => handleRoleChange("guesthouse")}
                    >
                      <i className="fa-solid fa-building" />
                      <span>{t("serviceProviderTab", "Service Provider")}</span>
                    </button>
                  </div>

                  {/* Login Method Switch (Email/Password vs Phone OTP) */}
                  <div className="d-flex gap-2 mb-4">
                    <button
                      type="button"
                      className="btn btn-sm flex-fill rounded-pill py-2 fw-semibold"
                      style={{
                        border:
                          loginMode === "password"
                            ? "1.5px solid #10312F"
                            : "1px solid #cbd5e1",
                        backgroundColor:
                          loginMode === "password" ? "#10312F" : "#ffffff",
                        color: loginMode === "password" ? "#ffffff" : "#475569",
                        transition: "all 0.2s ease",
                      }}
                      onClick={() => handleLoginModeChange("password")}
                    >
                      <i className="fa-regular fa-envelope me-1" />{" "}
                      {lang === "cn" ? "邮箱 / 密码登录" : "Email & Password"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm flex-fill rounded-pill py-2 fw-semibold"
                      style={{
                        border:
                          loginMode === "otp"
                            ? "1.5px solid #10312F"
                            : "1px solid #cbd5e1",
                        backgroundColor:
                          loginMode === "otp" ? "#10312F" : "#ffffff",
                        color: loginMode === "otp" ? "#ffffff" : "#475569",
                        transition: "all 0.2s ease",
                      }}
                      onClick={() => handleLoginModeChange("otp")}
                    >
                      <i className="fa-solid fa-mobile-screen-button me-1" />{" "}
                      {lang === "cn" ? "手机验证码登录" : "Phone OTP"}
                    </button>
                  </div>

                  {loginMode === "password" ? (
                    <form onSubmit={handleLogin}>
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
                    </form>
                  ) : !otpSent ? (
                    <form onSubmit={handleSendOtp}>
                      <div className="auth-field-group">
                        <label className="auth-field-label" htmlFor="otpPhone">
                          {lang === "cn" ? "注册手机号" : "Registered Phone Number"}
                        </label>
                        <div className="auth-input-wrapper">
                          <i className="fa-solid fa-phone input-leading-icon" />
                          <input
                            type="tel"
                            id="otpPhone"
                            value={otpPhone}
                            onChange={(e) => setOtpPhone(e.target.value)}
                            className="auth-input-control"
                            placeholder={
                              lang === "cn"
                                ? "请输入注册手机号"
                                : "Enter registered phone number"
                            }
                            required
                          />
                        </div>
                        <small className="text-muted d-block mt-2" style={{ fontSize: "12px" }}>
                          <i className="fa-solid fa-shield-halved me-1" style={{ color: "#10312F" }} />
                          {lang === "cn"
                            ? "我们将发送 4 位验证码至您的手机（10 分钟内有效）。"
                            : "We will send a 4-digit OTP valid for 10 minutes."}
                        </small>
                      </div>

                      <button type="submit" className="auth-submit-btn mt-2" disabled={sendingOtp}>
                        {sendingOtp ? (
                          <>
                            <i className="fa-solid fa-spinner fa-spin" />{" "}
                            {lang === "cn" ? "发送中..." : "Sending OTP..."}
                          </>
                        ) : (
                          <>
                            <i className="fa-solid fa-paper-plane" />{" "}
                            {lang === "cn" ? "发送验证码" : "Send OTP"}
                          </>
                        )}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifyOtp}>
                      <div
                        className="rounded-3 px-3 py-2 mb-3 d-flex justify-content-between align-items-center"
                        style={{
                          background: "#F6F1E8",
                          border: "1px solid #eadfcd",
                          fontSize: "13px",
                        }}
                      >
                        <span style={{ color: "#10312F" }}>
                          <i className="fa-solid fa-mobile-screen-button me-1 text-warning" />
                          OTP sent to <strong>{otpPhone}</strong>
                        </span>
                        <button
                          type="button"
                          className="btn btn-link btn-sm p-0 fw-semibold text-decoration-none"
                          style={{ color: "#ea580c", fontSize: "12px" }}
                          onClick={resetOtpFlow}
                        >
                          {lang === "cn" ? "更换号码" : "Change"}
                        </button>
                      </div>

                      {devOtp && (
                        <div
                          className="rounded-3 px-3 py-2 mb-3 text-center small fw-semibold"
                          style={{
                            background: "#ecfdf5",
                            border: "1px dashed #34d399",
                            color: "#047857",
                          }}
                        >
                          <i className="fa-solid fa-flask me-1" />
                          Test OTP: <span className="fs-6 ms-1">{devOtp}</span>
                        </div>
                      )}

                      <div className="auth-field-group">
                        <label className="auth-field-label text-center d-block mb-2">
                          {lang === "cn" ? "输入 4 位验证码" : "Enter 4-Digit OTP"}
                        </label>
                        <div
                          className="d-flex justify-content-center gap-3 my-2"
                          onPaste={handleOtpPaste}
                        >
                          {otpDigits.map((digit, index) => (
                            <input
                              key={index}
                              ref={otpRefs[index]}
                              type="text"
                              inputMode="numeric"
                              maxLength={1}
                              value={digit}
                              onChange={(e) => handleOtpDigitChange(index, e.target.value)}
                              onKeyDown={(e) => handleOtpKeyDown(index, e)}
                              aria-label={`OTP digit ${index + 1}`}
                              className="form-control text-center fw-bold"
                              style={{
                                width: "58px",
                                height: "58px",
                                fontSize: "22px",
                                borderRadius: "14px",
                                border: digit
                                  ? "2px solid #F29E4C"
                                  : "1.5px solid #cbd5e1",
                                background: digit ? "#fffaf4" : "#f8fafc",
                                color: "#10312F",
                                boxShadow: digit
                                  ? "0 4px 12px rgba(242, 158, 76, 0.18)"
                                  : "none",
                              }}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="text-center mb-3" style={{ fontSize: "13px" }}>
                        {resendTimer > 0 ? (
                          <span className="text-muted">
                            {lang === "cn" ? "重新发送倒计时：" : "Resend OTP in "}
                            <strong style={{ color: "#10312F" }}>{resendTimer}s</strong>
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-link btn-sm p-0 fw-semibold text-decoration-none"
                            style={{ color: "#F29E4C" }}
                            onClick={handleSendOtp}
                            disabled={sendingOtp}
                          >
                            <i className="fa-solid fa-rotate-right me-1" />
                            {sendingOtp
                              ? lang === "cn"
                                ? "发送中..."
                                : "Sending..."
                              : lang === "cn"
                              ? "重新发送验证码"
                              : "Resend OTP"}
                          </button>
                        )}
                      </div>

                      <button type="submit" className="auth-submit-btn" disabled={verifyingOtp}>
                        {verifyingOtp ? (
                          <>
                            <i className="fa-solid fa-spinner fa-spin" />{" "}
                            {lang === "cn" ? "验证中..." : "Verifying..."}
                          </>
                        ) : (
                          <>
                            <i className="fa-solid fa-circle-check" />{" "}
                            {lang === "cn" ? "验证并登录" : "Verify & Sign In"}
                          </>
                        )}
                      </button>
                    </form>
                  )}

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
