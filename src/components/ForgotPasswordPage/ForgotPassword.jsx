import React, { useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import Swal from "sweetalert2";
import Header from "../Header";
import Footer from "../Footer";
import FooterCopyRight from "../FooterCopyRight";
import { API_ENDPOINTS } from "../../utils/apiConfig";

const ForgotPassword = () => {
  const navigate = useNavigate();

  // Step 1: Email | Step 2: Verify OTP | Step 3: Reset Password
  const [step, setStep] = useState(1);

  const [email, setEmail] = useState("");
  const [verifyToken, setVerifyToken] = useState("");
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const [resetToken, setResetToken] = useState("");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const otpRefs = useRef([]);

  const getLanguageCode = () => {
    return localStorage.getItem("appLang") === "cn" ? 2 : 1;
  };

  // Step 1: Send 6-digit OTP to registered email
  const handleSendOtp = async (e) => {
    e.preventDefault();
    const trimmedEmail = email.trim();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmedEmail || !emailRegex.test(trimmedEmail)) {
      Swal.fire("Invalid Email", "Please enter a valid registered email address.", "warning");
      return;
    }

    try {
      setLoading(true);
      const { data } = await axios.post(
        API_ENDPOINTS.FORGOT_PASSWORD,
        {
          email: trimmedEmail,
          language: getLanguageCode(),
        },
        {
          headers: { "Content-Type": "application/json" },
        }
      );

      const token = data?.token || data?.data?.token;
      if (!data?.success || !token) {
        throw new Error(data?.message || "Failed to send OTP.");
      }

      setVerifyToken(token);
      setOtpDigits(["", "", "", "", "", ""]);
      setStep(2);

      Swal.fire(
        "OTP Sent",
        data?.message || `A 6-digit OTP has been sent to ${trimmedEmail}.`,
        "success"
      );
    } catch (err) {
      const msg =
        err.response?.data?.message || err.message || "Failed to send OTP. Please try again.";
      Swal.fire("Error", msg, "error");
    } finally {
      setLoading(false);
    }
  };

  // Resend OTP using same email
  const handleResendOtp = async () => {
    if (!email.trim() || loading) return;
    try {
      setLoading(true);
      const { data } = await axios.post(
        API_ENDPOINTS.FORGOT_PASSWORD,
        {
          email: email.trim(),
          language: getLanguageCode(),
        },
        {
          headers: { "Content-Type": "application/json" },
        }
      );

      const token = data?.token || data?.data?.token;
      if (!data?.success || !token) {
        throw new Error(data?.message || "Failed to resend OTP.");
      }

      setVerifyToken(token);
      setOtpDigits(["", "", "", "", "", ""]);
      otpRefs.current[0]?.focus();
      Swal.fire("OTP Resent", data?.message || "A new 6-digit OTP has been sent.", "success");
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Unable to resend OTP.";
      Swal.fire("Error", msg, "error");
    } finally {
      setLoading(false);
    }
  };

  // OTP Box Input Handlers
  const handleOtpChange = (index, value) => {
    const cleanDigit = value.replace(/\D/g, "");
    if (!cleanDigit) {
      const updated = [...otpDigits];
      updated[index] = "";
      setOtpDigits(updated);
      return;
    }

    // Support typing or pasting multiple digits
    const chars = cleanDigit.slice(0, 6 - index).split("");
    const updated = [...otpDigits];
    chars.forEach((ch, offset) => {
      updated[index + offset] = ch;
    });
    setOtpDigits(updated);

    const nextIndex = Math.min(5, index + chars.length);
    otpRefs.current[nextIndex]?.focus();
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    const updated = ["", "", "", "", "", ""];
    pasted.split("").forEach((ch, idx) => {
      updated[idx] = ch;
    });
    setOtpDigits(updated);
    const focusIdx = Math.min(5, pasted.length);
    otpRefs.current[focusIdx]?.focus();
  };

  // Step 2: Verify 6-digit OTP with Authorization Bearer token
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const otp = otpDigits.join("");

    if (otp.length !== 6) {
      Swal.fire("Invalid OTP", "Please enter the complete 6-digit OTP sent to your email.", "warning");
      return;
    }

    try {
      setLoading(true);
      const { data } = await axios.post(
        API_ENDPOINTS.VERIFY_OTP,
        {
          otp,
          language: getLanguageCode(),
        },
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${verifyToken}`,
          },
        }
      );

      const token = data?.resetToken || data?.data?.resetToken || data?.token;
      if (!data?.success || !token) {
        throw new Error(data?.message || "OTP verification failed.");
      }

      setResetToken(token);
      setStep(3);

      Swal.fire(
        "OTP Verified",
        data?.message || "OTP verified! Please set your new password.",
        "success"
      );
    } catch (err) {
      const msg =
        err.response?.data?.message || err.message || "Invalid or expired OTP. Please try again.";
      Swal.fire("Verification Failed", msg, "error");
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Reset Password with Authorization Bearer resetToken
  const handleResetPassword = async (e) => {
    e.preventDefault();

    if (!newPassword || newPassword.length < 6) {
      Swal.fire("Invalid Password", "New password must be at least 6 characters long.", "warning");
      return;
    }

    if (newPassword !== confirmPassword) {
      Swal.fire("Password Mismatch", "New Password and Confirm Password do not match.", "warning");
      return;
    }

    try {
      setLoading(true);
      const { data } = await axios.post(
        API_ENDPOINTS.RESET_PASSWORD,
        {
          newPassword,
          confirmPassword,
          language: getLanguageCode(),
        },
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${resetToken}`,
          },
        }
      );

      if (!data?.success) {
        throw new Error(data?.message || "Password reset failed.");
      }

      await Swal.fire(
        "Password Reset Successful",
        data?.message || "Your password has been updated. You can now sign in.",
        "success"
      );
      navigate("/login");
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        "Failed to reset password. Please try again.";
      Swal.fire("Reset Failed", msg, "error");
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
                <h2>Forgot Password</h2>
                <ul>
                  <li>
                    <Link to="/">Home</Link>
                  </li>
                  <li>
                    <i className="fas fa-angle-right" />
                  </li>
                  <li>Forgot Password</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Forgot Password Section */}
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
                        <i className="fa-solid fa-shield-halved me-1" /> ACCOUNT RECOVERY
                      </span>

                      <h1 className="auth-hero-title">
                        It Happens! Reset Your Password Here
                      </h1>
                      <p className="auth-hero-desc">
                        Follow 3 quick verification steps to securely reset your password and
                        regain access to your bookings and Maldives island stays.
                      </p>

                      <ul className="auth-hero-perks">
                        <li className="auth-hero-perk-item">
                          <i className="fa-solid fa-circle-check" />
                          <span>Step 1: Enter your registered email to get a 6-digit OTP</span>
                        </li>
                        <li className="auth-hero-perk-item">
                          <i className="fa-solid fa-circle-check" />
                          <span>Step 2: Verify the 6-digit OTP sent to your inbox</span>
                        </li>
                        <li className="auth-hero-perk-item">
                          <i className="fa-solid fa-circle-check" />
                          <span>Step 3: Create a strong new password &amp; sign in</span>
                        </li>
                      </ul>
                    </div>

                    <div className="auth-hero-switch-box">
                      <p className="auth-hero-switch-text">New to CheapRoomMV?</p>
                      <Link to="/signup" className="auth-hero-switch-btn">
                        <span>Create Account</span>
                        <i className="fa-solid fa-arrow-right" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: 3-Step Form Pane */}
              <div className="col-lg-6 col-md-12">
                <div className="auth-form-pane">
                  {/* Step Progress Bar */}
                  <div className="forgot-stepper">
                    <div className={`forgot-step-item ${step >= 1 ? "active" : ""} ${step > 1 ? "done" : ""}`}>
                      <span className="forgot-step-circle">
                        {step > 1 ? <i className="fa-solid fa-check" /> : "1"}
                      </span>
                      <span className="forgot-step-label">Email</span>
                    </div>
                    <div className={`forgot-step-line ${step > 1 ? "done" : ""}`} />
                    <div className={`forgot-step-item ${step >= 2 ? "active" : ""} ${step > 2 ? "done" : ""}`}>
                      <span className="forgot-step-circle">
                        {step > 2 ? <i className="fa-solid fa-check" /> : "2"}
                      </span>
                      <span className="forgot-step-label">Verify OTP</span>
                    </div>
                    <div className={`forgot-step-line ${step > 2 ? "done" : ""}`} />
                    <div className={`forgot-step-item ${step >= 3 ? "active" : ""}`}>
                      <span className="forgot-step-circle">3</span>
                      <span className="forgot-step-label">Reset</span>
                    </div>
                  </div>

                  {/* STEP 1: ENTER EMAIL */}
                  {step === 1 && (
                    <>
                      <div className="auth-form-header">
                        <span className="auth-form-badge">STEP 1 · FORGOT PASSWORD</span>
                        <h2 className="auth-form-title">Send Verification OTP</h2>
                        <p className="auth-form-subtitle">
                          Enter your registered email address to receive a 6-digit OTP.
                        </p>
                      </div>

                      <form onSubmit={handleSendOtp}>
                        <div className="auth-field-group">
                          <label className="auth-field-label" htmlFor="resetEmail">
                            Registered Email Address
                          </label>
                          <div className="auth-input-wrapper">
                            <i className="fa-regular fa-envelope input-leading-icon" />
                            <input
                              type="email"
                              id="resetEmail"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              className="auth-input-control"
                              placeholder="user@example.com"
                              required
                            />
                          </div>
                        </div>

                        <button type="submit" className="auth-submit-btn mt-2" disabled={loading}>
                          {loading ? (
                            <>
                              <i className="fa-solid fa-spinner fa-spin" /> Sending OTP...
                            </>
                          ) : (
                            <>
                              <i className="fa-solid fa-paper-plane" /> Send 6-Digit OTP
                            </>
                          )}
                        </button>
                      </form>
                    </>
                  )}

                  {/* STEP 2: VERIFY 6-DIGIT OTP */}
                  {step === 2 && (
                    <>
                      <div className="auth-form-header">
                        <span className="auth-form-badge">STEP 2 · VERIFY OTP</span>
                        <h2 className="auth-form-title">Enter 6-Digit OTP</h2>
                        <p className="auth-form-subtitle">
                          We&apos;ve sent a 6-digit verification code to{" "}
                          <strong className="text-dark">{email}</strong>.
                        </p>
                      </div>

                      <form onSubmit={handleVerifyOtp}>
                        <div className="auth-field-group">
                          <label className="auth-field-label">6-Digit OTP Code</label>
                          <div className="otp-boxes-row" onPaste={handleOtpPaste}>
                            {otpDigits.map((digit, idx) => (
                              <input
                                key={idx}
                                ref={(el) => (otpRefs.current[idx] = el)}
                                type="text"
                                inputMode="numeric"
                                maxLength={1}
                                value={digit}
                                onChange={(e) => handleOtpChange(idx, e.target.value)}
                                onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                                className="otp-digit-input"
                                aria-label={`OTP digit ${idx + 1}`}
                              />
                            ))}
                          </div>
                        </div>

                        <div className="auth-options-row mb-3">
                          <button
                            type="button"
                            className="btn btn-link p-0 auth-forgot-link"
                            onClick={() => setStep(1)}
                            disabled={loading}
                          >
                            <i className="fa-solid fa-pen" /> Change Email
                          </button>

                          <button
                            type="button"
                            className="btn btn-link p-0 auth-forgot-link"
                            onClick={handleResendOtp}
                            disabled={loading}
                          >
                            <i className="fa-solid fa-rotate-right" /> Resend OTP
                          </button>
                        </div>

                        <button type="submit" className="auth-submit-btn" disabled={loading}>
                          {loading ? (
                            <>
                              <i className="fa-solid fa-spinner fa-spin" /> Verifying OTP...
                            </>
                          ) : (
                            <>
                              <i className="fa-solid fa-shield-check" /> Verify OTP
                            </>
                          )}
                        </button>
                      </form>
                    </>
                  )}

                  {/* STEP 3: RESET PASSWORD */}
                  {step === 3 && (
                    <>
                      <div className="auth-form-header">
                        <span className="auth-form-badge">STEP 3 · RESET PASSWORD</span>
                        <h2 className="auth-form-title">Create New Password</h2>
                        <p className="auth-form-subtitle">
                          Your new password must be at least 6 characters long.
                        </p>
                      </div>

                      <form onSubmit={handleResetPassword}>
                        <div className="auth-field-group">
                          <label className="auth-field-label" htmlFor="newPassword">
                            New Password <small className="text-muted">(Min. 6 characters)</small>
                          </label>
                          <div className="auth-input-wrapper">
                            <i className="fa-solid fa-lock input-leading-icon" />
                            <input
                              type={showNewPassword ? "text" : "password"}
                              id="newPassword"
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              minLength={6}
                              className="auth-input-control"
                              placeholder="Enter new password"
                              required
                            />
                            <button
                              type="button"
                              className="auth-password-toggle-btn"
                              onClick={() => setShowNewPassword((prev) => !prev)}
                              aria-label="Toggle new password visibility"
                            >
                              <i
                                className={`fa-solid ${
                                  showNewPassword ? "fa-eye-slash" : "fa-eye"
                                }`}
                              />
                            </button>
                          </div>
                        </div>

                        <div className="auth-field-group">
                          <label className="auth-field-label" htmlFor="confirmNewPassword">
                            Confirm Password
                          </label>
                          <div className="auth-input-wrapper">
                            <i className="fa-solid fa-lock input-leading-icon" />
                            <input
                              type={showConfirmPassword ? "text" : "password"}
                              id="confirmNewPassword"
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              minLength={6}
                              className="auth-input-control"
                              placeholder="Confirm new password"
                              required
                            />
                            <button
                              type="button"
                              className="auth-password-toggle-btn"
                              onClick={() => setShowConfirmPassword((prev) => !prev)}
                              aria-label="Toggle confirm password visibility"
                            >
                              <i
                                className={`fa-solid ${
                                  showConfirmPassword ? "fa-eye-slash" : "fa-eye"
                                }`}
                              />
                            </button>
                          </div>
                        </div>

                        <button type="submit" className="auth-submit-btn mt-2" disabled={loading}>
                          {loading ? (
                            <>
                              <i className="fa-solid fa-spinner fa-spin" /> Resetting Password...
                            </>
                          ) : (
                            <>
                              <i className="fa-solid fa-key" /> Reset Password
                            </>
                          )}
                        </button>
                      </form>
                    </>
                  )}

                  {/* Back to Login */}
                  <div className="text-center mt-3">
                    <Link to="/login" className="auth-forgot-link">
                      <i className="fa-solid fa-arrow-left" /> Back to Sign In
                    </Link>
                  </div>

                  {/* Social Divider */}
                  <div className="auth-social-divider">
                    <span>or sign in with</span>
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
                    Don&apos;t have an account yet?
                    <Link to="/signup">
                      Sign Up Free <i className="fa-solid fa-arrow-right ms-1" />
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

export default ForgotPassword;
