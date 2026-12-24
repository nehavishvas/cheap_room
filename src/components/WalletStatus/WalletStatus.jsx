import React, { useEffect, useState, useCallback } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import Header from "../Header";
import Footer from "../Footer";
import FooterCopyRight from "../FooterCopyRight";
import { getCookie } from "../../utils/cookieUtils";
import { verifyWalletBmlPayment } from "../../api/walletApi";

export const WALLET_BML_STORAGE_KEY = "wallet_bml_pending_payment";

const getAuthToken = () => {
  const token = getCookie("token") || localStorage.getItem("token");
  return token && token !== "undefined" && token !== "null" ? token : null;
};

const getStoredWalletBmlSession = () => {
  try {
    const raw =
      sessionStorage.getItem(WALLET_BML_STORAGE_KEY) ||
      localStorage.getItem(WALLET_BML_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const clearStoredWalletBmlSession = () => {
  sessionStorage.removeItem(WALLET_BML_STORAGE_KEY);
  localStorage.removeItem(WALLET_BML_STORAGE_KEY);
};

const WalletStatus = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  const stored = getStoredWalletBmlSession();
  const transactionId =
    searchParams.get("transactionId") ||
    searchParams.get("transaction_id") ||
    searchParams.get("id") ||
    stored.transactionId ||
    "";

  const [verifying, setVerifying] = useState(true);
  const [verifyResult, setVerifyResult] = useState(null);
  const [verifyError, setVerifyError] = useState("");

  const token = getAuthToken();

  const runVerification = useCallback(async () => {
    if (!token) {
      setVerifying(false);
      return;
    }

    if (!transactionId) {
      setVerifying(false);
      setVerifyError("No wallet top-up transaction ID found.");
      return;
    }

    try {
      setVerifying(true);
      setVerifyError("");
      const res = await verifyWalletBmlPayment({ transactionId }, token);
      setVerifyResult(res);

      if (res?.success) {
        clearStoredWalletBmlSession();
      } else {
        setVerifyError(res?.message || "Wallet top-up verification failed.");
      }
    } catch (err) {
      setVerifyResult(err.response?.data || null);
      setVerifyError(
        err.response?.data?.message ||
          err.message ||
          "Unable to verify wallet top-up payment."
      );
    } finally {
      setVerifying(false);
    }
  }, [transactionId, token]);

  useEffect(() => {
    runVerification();
  }, [runVerification]);

  const resultData = verifyResult?.data || {};
  const tx = resultData.transaction || {};
  const isSuccess = Boolean(verifyResult?.success);
  const currency = resultData.currency || tx.currency || stored.currency || "MVR";
  const creditedAmount = tx.amount ?? stored.amount;
  const updatedBalance = resultData.balance;

  const formatMoney = (val) => {
    const num = Number(val ?? 0);
    return `${currency} ${num.toLocaleString(undefined, {
      minimumFractionDigits: num % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    })}`;
  };

  return (
    <>
      <Header />

      <section className="breadcrumbs-main-info-area">
        <div className="container">
          <div className="row">
            <div className="col-xl-12 col-lg-12 col-md-12">
              <div className="breadcrumbs-main-content">
                <h2>Wallet Top-Up Status</h2>
                <ul>
                  <li>
                    <Link to="/">Home</Link>
                  </li>
                  <li>
                    <i className="fas fa-angle-right" />
                  </li>
                  <li>
                    <Link to="/wallet">My Wallet</Link>
                  </li>
                  <li>
                    <i className="fas fa-angle-right" />
                  </li>
                  <li>Top-Up Status</li>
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
                          ? "Verifying Wallet Top-Up"
                          : isSuccess
                          ? "Wallet Top-Up Successful"
                          : "Top-Up Not Completed"}
                      </h4>
                      <p>Bank of Maldives (BML) Wallet Top-Up</p>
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
                        Sign In to Verify Wallet Top-Up
                      </h5>
                      <p className="text-muted small mb-4">
                        Please sign in to your customer account to verify your BML payment and credit your wallet balance.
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
                        Please wait while we confirm your wallet top-up with Bank of Maldives.
                      </p>
                    </div>
                  ) : isSuccess ? (
                    <>
                      <div className="checkout-success-badge mb-3">
                        <i className="fa-solid fa-check" />
                      </div>
                      <h4 className="fw-bold mb-2" style={{ color: "#10312F" }}>
                        Wallet Topped Up Successfully!
                      </h4>
                      <p className="text-muted small mb-4">
                        {verifyResult?.message ||
                          "Your BML payment has been verified and credited to your wallet."}
                      </p>

                      <div className="booking-detail-box text-start mb-4">
                        {creditedAmount !== undefined && creditedAmount !== null && (
                          <div className="booking-detail-row">
                            <span className="text-muted">Amount Credited</span>
                            <span className="fw-bold text-success">
                              +{formatMoney(creditedAmount)}
                            </span>
                          </div>
                        )}
                        {updatedBalance !== undefined && updatedBalance !== null && (
                          <div className="booking-detail-row">
                            <span className="text-muted">Updated Balance</span>
                            <span className="fw-bold" style={{ color: "#10312F" }}>
                              {formatMoney(updatedBalance)}
                            </span>
                          </div>
                        )}
                        {(tx.transactionId || transactionId) && (
                          <div className="booking-detail-row">
                            <span className="text-muted">Transaction ID</span>
                            <span className="fw-semibold">
                              {tx.transactionId || transactionId}
                            </span>
                          </div>
                        )}
                        {tx.status && (
                          <div className="booking-detail-row">
                            <span className="text-muted">Status</span>
                            <span className="badge bg-success text-capitalize">
                              {tx.status}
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
                          onClick={() => navigate("/wallet")}
                        >
                          Go to My Wallet{" "}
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
                        Top-Up Failed or Cancelled
                      </h4>
                      <p className="text-danger small mb-4">
                        {verifyError ||
                          verifyResult?.message ||
                          "Wallet top-up payment could not be completed."}
                      </p>

                      {transactionId && (
                        <div className="booking-detail-box text-start mb-4">
                          <div className="booking-detail-row">
                            <span className="text-muted">Transaction ID</span>
                            <span className="fw-semibold">{transactionId}</span>
                          </div>
                        </div>
                      )}

                      <div className="d-flex justify-content-center flex-wrap gap-2">
                        <button
                          type="button"
                          className="booking-modal-cancel-btn"
                          onClick={() => navigate("/wallet")}
                        >
                          Back to My Wallet
                        </button>
                        {transactionId && (
                          <button
                            type="button"
                            className="booking-modal-primary-btn"
                            onClick={runVerification}
                          >
                            <i className="fa-solid fa-rotate-right me-1" /> Check Again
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

export default WalletStatus;
