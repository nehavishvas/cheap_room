import React, { useEffect, useState, useCallback } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import Header from "../Header";
import Footer from "../Footer";
import FooterCopyRight from "../FooterCopyRight";
import { getCookie } from "../../utils/cookieUtils";
import { createBmlPaymentSession, verifyBmlPayment } from "../../api/bookingApi";
import { verifyActivityBmlPayment } from "../../api/activitiesApi";

const BML_STORAGE_KEY = "bml_pending_payment";

const getAuthToken = () => {
  const token = getCookie("token") || localStorage.getItem("token");
  return token && token !== "undefined" && token !== "null" ? token : null;
};

const getStoredBmlSession = () => {
  try {
    const raw =
      sessionStorage.getItem(BML_STORAGE_KEY) ||
      localStorage.getItem(BML_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const clearStoredBmlSession = () => {
  sessionStorage.removeItem(BML_STORAGE_KEY);
  localStorage.removeItem(BML_STORAGE_KEY);
};

const BookingStatus = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  const stored = getStoredBmlSession();
  const bookingId =
    searchParams.get("bookingId") ||
    searchParams.get("booking_id") ||
    stored.bookingId ||
    "";
  const transactionId =
    searchParams.get("transactionId") ||
    searchParams.get("transaction_id") ||
    stored.transactionId ||
    "";
  const guesthouseId = stored.guesthouseId || "";
  const [isActivityPayment] = useState(
    () => searchParams.get("type") === "activity" || stored.type === "activity"
  );

  const [verifying, setVerifying] = useState(true);
  const [verifyResult, setVerifyResult] = useState(null);
  const [verifyError, setVerifyError] = useState("");
  const [retrying, setRetrying] = useState(false);

  const token = getAuthToken();

  const runVerification = useCallback(async () => {
    if (!token) {
      setVerifying(false);
      return;
    }

    if (!bookingId && !transactionId) {
      setVerifying(false);
      setVerifyError("No payment transaction details found.");
      return;
    }

    try {
      setVerifying(true);
      setVerifyError("");
      const payload = {
        ...(bookingId ? { bookingId } : {}),
        ...(transactionId ? { transactionId } : {}),
      };

      const res = isActivityPayment
        ? await verifyActivityBmlPayment(payload, token)
        : await verifyBmlPayment(payload, token);
      setVerifyResult(res);

      if (
        res?.success &&
        (res?.data?.bookingStatus === "confirmed" ||
          res?.data?.paymentStatus === "paid")
      ) {
        clearStoredBmlSession();
      } else if (!res?.success) {
        setVerifyError(res?.message || "Payment verification failed.");
      }
    } catch (err) {
      setVerifyResult(err.response?.data || null);
      setVerifyError(
        err.response?.data?.message ||
          err.message ||
          "Unable to verify payment status."
      );
    } finally {
      setVerifying(false);
    }
  }, [bookingId, transactionId, token, isActivityPayment]);

  useEffect(() => {
    runVerification();
  }, [runVerification]);

  const handleRetryBmlPayment = async () => {
    if (!token || !bookingId || retrying) return;

    try {
      setRetrying(true);
      const res = await createBmlPaymentSession(
        {
          bookingId,
          redirectUrl: `${window.location.origin}/booking-status`,
        },
        token
      );

      if (res?.success && res?.data?.paymentUrl) {
        const updatedSession = {
          ...stored,
          bookingId: res.data.bookingId || bookingId,
          transactionId: res.data.transactionId || transactionId,
        };
        localStorage.setItem(BML_STORAGE_KEY, JSON.stringify(updatedSession));
        sessionStorage.setItem(BML_STORAGE_KEY, JSON.stringify(updatedSession));
        window.location.href = res.data.paymentUrl;
        return;
      }

      setVerifyError(res?.message || "Unable to restart BML payment session.");
    } catch (err) {
      setVerifyError(
        err.response?.data?.message ||
          err.message ||
          "Unable to restart BML payment session."
      );
    } finally {
      setRetrying(false);
    }
  };

  const resultData = verifyResult?.data || {};
  const actualPaymentStatus = String(resultData.paymentStatus || "").toLowerCase();
  const actualBookingStatus = String(
    resultData.bookingStatus || resultData.status || ""
  ).toLowerCase();
  const isConfirmed = Boolean(
    verifyResult?.success &&
      (actualPaymentStatus === "paid" || actualBookingStatus === "confirmed")
  );
  const isAwaitingHostConfirmation = actualBookingStatus === "pending";

  return (
    <>
      <Header />

      <section className="breadcrumbs-main-info-area">
        <div className="container">
          <div className="row">
            <div className="col-xl-12 col-lg-12 col-md-12">
              <div className="breadcrumbs-main-content">
                <h2>Booking Payment Status</h2>
                <ul>
                  <li>
                    <Link to="/">Home</Link>
                  </li>
                  <li>
                    <i className="fas fa-angle-right" />
                  </li>
                  <li>Booking Status</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-5" style={{ background: "#f8fafc", minHeight: "62vh" }}>
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-7 col-md-9">
              <div className="booking-modal-card bg-white">
                <div className="checkout-modal-header">
                  <div className="checkout-header-top">
                    <div>
                      <h4>
                        {!token
                          ? "Login Required"
                          : verifying
                          ? "Verifying BML Payment"
                          : isConfirmed
                          ? "Booking Confirmed"
                          : "Payment Not Completed"}
                      </h4>
                      <p>
                        {stored.guesthouseName || "Bank of Maldives (BML) Connect Checkout"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-4 p-md-5 text-center">
                  {!token ? (
                    <>
                      <div
                        className="checkout-success-badge mb-3"
                        style={{
                          background: "#F6F1E8",
                          border: "1px solid #eadfcd",
                          color: "#F29E4C",
                        }}
                      >
                        <i className="fa-solid fa-user-lock" />
                      </div>
                      <h5 className="fw-bold mb-2" style={{ color: "#10312F" }}>
                        Sign In to Verify Payment
                      </h5>
                      <p className="text-muted small mb-4">
                        Please sign in to your customer account to verify and confirm your BML booking.
                      </p>
                      <button
                        type="button"
                        className="booking-modal-primary-btn"
                        onClick={() =>
                          navigate(
                            `/login?redirect=${encodeURIComponent(
                              `${location.pathname}${location.search}`
                            )}`
                          )
                        }
                      >
                        <i className="fa-solid fa-right-to-bracket me-1" /> Go to Login
                      </button>
                    </>
                  ) : verifying ? (
                    <div className="py-4">
                      <div
                        className="spinner-border text-warning mb-3"
                        style={{ width: "3rem", height: "3rem" }}
                        role="status"
                      />
                      <h5 className="fw-bold mb-2" style={{ color: "#10312F" }}>
                        Verifying Your Payment...
                      </h5>
                      <p className="text-muted small mb-0">
                        Please wait while we confirm your transaction with Bank of Maldives.
                      </p>
                    </div>
                  ) : isConfirmed ? (
                    <>
                      <div className="checkout-success-badge mb-3">
                        <i className="fa-solid fa-check" />
                      </div>
                      <h4 className="fw-bold mb-2" style={{ color: "#10312F" }}>
                        {isAwaitingHostConfirmation
                          ? "Payment Received! Awaiting Host Confirmation"
                          : "Booking Confirmed!"}
                      </h4>
                      <p className="text-muted small mb-4">
                        {verifyResult?.message ||
                          (isAwaitingHostConfirmation
                            ? "Your payment has been received. Your booking is currently awaiting host confirmation."
                            : "Your BML payment has been verified and booking confirmed.")}
                      </p>

                      <div className="booking-detail-box text-start mb-4">
                        {(resultData.bookingId || bookingId) && (
                          <div className="booking-detail-row">
                            <span className="text-muted">Booking ID</span>
                            <span className="fw-semibold">
                              #{resultData.bookingId || bookingId}
                            </span>
                          </div>
                        )}
                        {(resultData.transactionId || transactionId) && (
                          <div className="booking-detail-row">
                            <span className="text-muted">Transaction ID</span>
                            <span className="fw-semibold">
                              {resultData.transactionId || transactionId}
                            </span>
                          </div>
                        )}
                        {resultData.paymentStatus && (
                          <div className="booking-detail-row">
                            <span className="text-muted">Payment Status</span>
                            <span className="badge bg-success text-capitalize">
                              {resultData.paymentStatus}
                            </span>
                          </div>
                        )}
                        {(resultData.bookingStatus || resultData.status) && (
                          <div className="booking-detail-row">
                            <span className="text-muted">Booking Status</span>
                            <span
                              className={`badge ${
                                isAwaitingHostConfirmation
                                  ? "bg-warning text-dark"
                                  : "bg-success"
                              } text-capitalize`}
                            >
                              {resultData.bookingStatus || resultData.status}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="d-flex justify-content-center flex-wrap gap-2">
                        <button
                          type="button"
                          className="booking-modal-cancel-btn"
                          onClick={() => navigate("/")}
                        >
                          Back to Home
                        </button>
                        <button
                          type="button"
                          className="booking-modal-primary-btn"
                          onClick={() =>
                            navigate(
                              isActivityPayment
                                ? "/activity-bookings"
                                : "/booking-history"
                            )
                          }
                        >
                          {isActivityPayment
                            ? "View Activities Booking History"
                            : "View Booking History"}{" "}
                          <i className="fa-solid fa-arrow-right ms-1" />
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div
                        className="checkout-success-badge mb-3"
                        style={{
                          background: "#fee2e2",
                          color: "#dc2626",
                        }}
                      >
                        <i className="fa-solid fa-xmark" />
                      </div>
                      <h4 className="fw-bold mb-2" style={{ color: "#10312F" }}>
                        Payment Failed or Cancelled
                      </h4>
                      <p className="text-danger small mb-4">
                        {verifyError || verifyResult?.message || "Payment could not be completed."}
                      </p>

                      {(resultData.bookingId ||
                        bookingId ||
                        resultData.transactionId ||
                        transactionId ||
                        resultData.gatewayState) && (
                        <div className="booking-detail-box text-start mb-4">
                          {(resultData.bookingId || bookingId) && (
                            <div className="booking-detail-row">
                              <span className="text-muted">Booking ID</span>
                              <span className="fw-semibold">
                                #{resultData.bookingId || bookingId}
                              </span>
                            </div>
                          )}
                          {(resultData.transactionId || transactionId) && (
                            <div className="booking-detail-row">
                              <span className="text-muted">Transaction ID</span>
                              <span className="fw-semibold">
                                {resultData.transactionId || transactionId}
                              </span>
                            </div>
                          )}
                          {resultData.gatewayState && (
                            <div className="booking-detail-row">
                              <span className="text-muted">Gateway State</span>
                              <span className="badge bg-danger-subtle text-danger border border-danger-subtle">
                                {resultData.gatewayState}
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="d-flex justify-content-center flex-wrap gap-2">
                        {guesthouseId ? (
                          <button
                            type="button"
                            className="booking-modal-cancel-btn"
                            onClick={() =>
                              navigate(`/guesthouse-details?id=${guesthouseId}`)
                            }
                          >
                            Back to Guesthouse
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="booking-modal-cancel-btn"
                            onClick={() => navigate("/booking-history")}
                          >
                            Booking History
                          </button>
                        )}
                        {bookingId && (
                          <button
                            type="button"
                            className="booking-modal-primary-btn"
                            onClick={handleRetryBmlPayment}
                            disabled={retrying}
                          >
                            {retrying ? (
                              <>
                                <i className="fa-solid fa-spinner fa-spin me-2" /> Redirecting...
                              </>
                            ) : (
                              <>
                                <i className="fa-solid fa-rotate-right me-1" /> Retry Payment
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </>
                  )}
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

export default BookingStatus;
