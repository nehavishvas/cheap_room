import React, { useState, useEffect, useCallback, useRef } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import Header from "../Header";
import Footer from "../Footer";
import FooterCopyRight from "../FooterCopyRight";
import { useLanguage } from "../../context/LanguageContext";
import { useCurrency } from "../../context/CurrencyContext";
import { getCookie } from "../../utils/cookieUtils";
import {
  getActivityDetails,
  getActivityBookingSummary,
  createActivityBooking,
} from "../../api/activitiesApi";
import {
  getCustomerPromosList,
  applyPromoCode,
  removePromoCode,
  getRecommendedPromos,
  showCustomerPromoDetails,
} from "../../api/promoApi";
import { API_BASE_URL } from "../../api/apiConfig";

const FALLBACK_ACTIVITY_IMG = "assets/images/aboutsImg/milaidhoo-maldives.jpg";

const resolveActivityImage = (raw) => {
  const value =
    typeof raw === "string"
      ? raw
      : raw && typeof raw === "object"
        ? raw.url || raw.imageUrl || raw.image || raw.src || raw.path
        : null;
  if (!value || typeof value !== "string") return FALLBACK_ACTIVITY_IMG;
  const trimmed = value.trim();
  if (!trimmed) return FALLBACK_ACTIVITY_IMG;
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:")
  ) {
    return trimmed;
  }
  const cleanBase = API_BASE_URL.replace(/\/$/, "");
  const cleanPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `${cleanBase}${cleanPath}`;
};

const BML_STORAGE_KEY = "bml_pending_payment";

const getAuthToken = () => {
  const token = getCookie("token") || localStorage.getItem("token");
  return token && token !== "undefined" && token !== "null" ? token : null;
};

const getSlotRemaining = (slotAvailability, slotLabel) => {
  if (!slotAvailability) return null;

  if (Array.isArray(slotAvailability)) {
    const match = slotAvailability.find(
      (s) => (s.timeSlot || s.time || s.slot) === slotLabel
    );
    if (!match) return null;
    return match.remainingCapacity ?? match.remaining ?? match.available ?? null;
  }

  if (typeof slotAvailability === "object") {
    const entry = slotAvailability[slotLabel];
    if (entry === undefined || entry === null) return null;
    if (typeof entry === "number") return entry;
    if (typeof entry === "object") {
      return entry.remainingCapacity ?? entry.remaining ?? entry.available ?? null;
    }
  }

  return null;
};

const getAvailableDateOptions = (startIso, endIso, todayStr, maxDays = 90) => {
  if (!startIso || !endIso) return [];
  const startRaw = new Date(startIso);
  const endRaw = new Date(endIso);
  if (Number.isNaN(startRaw.getTime()) || Number.isNaN(endRaw.getTime())) return [];

  // Compare by UTC calendar date (YYYY-MM-DD)
  const startDate = new Date(
    Date.UTC(startRaw.getUTCFullYear(), startRaw.getUTCMonth(), startRaw.getUTCDate())
  );
  const endDate = new Date(
    Date.UTC(endRaw.getUTCFullYear(), endRaw.getUTCMonth(), endRaw.getUTCDate())
  );
  const [ty, tm, td] = todayStr.split("-").map(Number);
  const todayUtc = new Date(Date.UTC(ty, tm - 1, td));

  const effectiveStart = startDate > todayUtc ? startDate : todayUtc;
  if (effectiveStart > endDate) return [];

  const result = [];
  const cursor = new Date(effectiveStart);
  let count = 0;
  while (cursor <= endDate && count < maxDays) {
    const y = cursor.getUTCFullYear();
    const m = String(cursor.getUTCMonth() + 1).padStart(2, "0");
    const d = String(cursor.getUTCDate()).padStart(2, "0");
    result.push({
      value: `${y}-${m}-${d}`,
      weekday: cursor.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
      day: d,
      month: cursor.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }),
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    count += 1;
  }
  return result;
};

const formatDateLabel = (isoStr) => {
  if (!isoStr) return "";
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
};

const ActivityDetails = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { lang, t } = useLanguage();
  const { rateType } = useCurrency();
  const activityId = searchParams.get("id") || "";
  const dateTrackRef = useRef(null);

  const scrollDates = (dir) => {
    if (!dateTrackRef.current) return;
    dateTrackRef.current.scrollBy({
      left: dir === "left" ? -240 : 240,
      behavior: "smooth",
    });
  };

  const [activity, setActivity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const thumbStripRef = useRef(null);

  // Booking selections
  const [selectedPackageId, setSelectedPackageId] = useState("");
  const [bookingDate, setBookingDate] = useState("");
  const [selectedTimeSlot, setSelectedTimeSlot] = useState("");
  const [bookingType, setBookingType] = useState("individual"); // "individual" | "group"
  const [numberOfPeople, setNumberOfPeople] = useState(1);
  const [specialRequests, setSpecialRequests] = useState("");

  // API #59 Booking Summary & Promo State
  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [appliedPromoCode, setAppliedPromoCode] = useState("");
  const [availablePromos, setAvailablePromos] = useState([]);
  const [recommendedPromo, setRecommendedPromo] = useState(null);
  const [promoApplying, setPromoApplying] = useState(false);
  const [promoFeedback, setPromoFeedback] = useState("");
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState("");

  // API #60 Create Booking state
  const [submitting, setSubmitting] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("bml");

  const todayStr = new Date().toISOString().split("T")[0];

  // API #58: Fetch Activity Details + Time Slot availability when date changes
  const fetchDetails = useCallback(async () => {
    if (!activityId) {
      setLoading(false);
      setError("No activity ID provided.");
      return;
    }

    try {
      if (activity) {
        setSlotsLoading(true);
      } else {
        setLoading(true);
      }
      setError("");

      const res = await getActivityDetails(activityId, {
        lang,
        date: bookingDate || "",
      });

      if (res?.success && res?.data) {
        const d = res.data;
        setActivity(d);

        const pkgs = Array.isArray(d.packages) ? d.packages : [];
        if (pkgs.length > 0) {
          setSelectedPackageId((prev) => {
            const exists = pkgs.some((p) => String(p._id || p.id) === String(prev));
            return exists ? prev : String(pkgs[0]._id || pkgs[0].id);
          });
        } else {
          setSelectedPackageId(String(d.packageId || d._id || d.id || activityId));
        }
      } else if (!activity) {
        setActivity(null);
        setError(res?.message || "Activity details not found.");
      }
    } catch (err) {
      console.error("Fetch activity details error:", err);
      if (!activity) {
        setActivity(null);
        setError(
          err.response?.data?.message ||
          err.message ||
          "Failed to load activity details."
        );
      }
    } finally {
      setLoading(false);
      setSlotsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activityId, lang, bookingDate]);

  useEffect(() => {
    fetchDetails();
  }, [fetchDetails]);

  const packages = Array.isArray(activity?.packages) ? activity.packages : [];
  const selectedPackage =
    packages.find((p) => String(p._id || p.id) === String(selectedPackageId)) ||
    packages[0] ||
    null;

  const minGroupSize = Number(selectedPackage?.minGroupSize ?? 5);
  const maxGroupSize = Number(selectedPackage?.maxGroupSize ?? 50);

  // API #59: Calculate Booking Summary when all required fields are ready & user is logged in
  useEffect(() => {
    const token = getAuthToken();
    if (
      !token ||
      !selectedPackageId ||
      !bookingDate ||
      !selectedTimeSlot ||
      numberOfPeople < 1
    ) {
      setSummary(null);
      setSummaryError("");
      return;
    }

    if (
      bookingType === "group" &&
      (numberOfPeople < minGroupSize || numberOfPeople > maxGroupSize)
    ) {
      setSummary(null);
      setSummaryError(
        `Group booking requires ${minGroupSize} to ${maxGroupSize} people.`
      );
      return;
    }

    let isCancelled = false;

    const loadSummary = async () => {
      try {
        setSummaryLoading(true);
        setSummaryError("");
        const res = await getActivityBookingSummary(
          {
            packageId: selectedPackageId,
            bookingDate,
            timeSlot: selectedTimeSlot,
            bookingType,
            rateType,
            numberOfPeople: Number(numberOfPeople),
            ...(appliedPromoCode ? { promoCode: appliedPromoCode } : {}),
          },
          token
        );

        if (isCancelled) return;
        if (res?.success && res?.data) {
          setSummary(res.data);
          setSummaryError("");
          setPromoFeedback("");
        } else {
          setSummary(null);
          const errMsg = res?.message || "Unable to calculate booking summary.";
          setSummaryError(errMsg);
          if (appliedPromoCode) {
            setAppliedPromoCode("");
            setPromoFeedback(errMsg);
          }
        }
      } catch (err) {
        if (isCancelled) return;
        setSummary(null);
        const errMsg =
          err.response?.data?.message ||
          err.message ||
          "Unable to calculate booking summary.";
        setSummaryError(errMsg);
        if (appliedPromoCode) {
          setAppliedPromoCode("");
          setPromoFeedback(errMsg);
        }
      } finally {
        if (!isCancelled) setSummaryLoading(false);
      }
    };

    loadSummary();
    return () => {
      isCancelled = true;
    };
  }, [
    selectedPackageId,
    bookingDate,
    selectedTimeSlot,
    bookingType,
    rateType,
    numberOfPeople,
    minGroupSize,
    maxGroupSize,
    appliedPromoCode,
  ]);

  // Fetch active promos for logged-in customer (API #96)
  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setAvailablePromos([]);
      return;
    }
    let isCancelled = false;
    getCustomerPromosList(token)
      .then((res) => {
        if (isCancelled) return;
        const list = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res?.data?.promos)
            ? res.data.promos
            : Array.isArray(res?.promos)
              ? res.promos
              : [];
        setAvailablePromos(list);
      })
      .catch(() => {
        if (!isCancelled) setAvailablePromos([]);
      });
    return () => {
      isCancelled = true;
    };
  }, []);

  // Fetch recommended & eligible promos for current subtotal (API #108)
  const summarySubtotal = Number(
    summary?.subtotal ?? summary?.subTotal ?? summary?.amount ?? summary?.basePrice ?? 0
  );
  useEffect(() => {
    const token = getAuthToken();
    if (!token || summarySubtotal <= 0) {
      setRecommendedPromo(summary?.recommendedPromo || null);
      return;
    }
    let isCancelled = false;
    getRecommendedPromos({ subtotal: summarySubtotal }, token)
      .then((res) => {
        if (isCancelled) return;
        const rec = res?.data?.recommendedPromo || summary?.recommendedPromo || null;
        setRecommendedPromo(rec);
        const eligible = Array.isArray(res?.data?.eligiblePromos)
          ? res.data.eligiblePromos
          : null;
        if (eligible && eligible.length > 0) {
          setAvailablePromos((prev) => {
            const byCode = new Map(
              prev.map((p) => [String(p.code || "").toUpperCase(), p])
            );
            eligible.forEach((ep) => {
              const key = String(ep.code || "").toUpperCase();
              byCode.set(key, { ...(byCode.get(key) || {}), ...ep });
            });
            return Array.from(byCode.values());
          });
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setRecommendedPromo(summary?.recommendedPromo || null);
        }
      });
    return () => {
      isCancelled = true;
    };
  }, [summarySubtotal, summary?.recommendedPromo]);

  const handleApplyPromoCode = async (overrideCode) => {
    const token = getAuthToken();
    if (!token) {
      navigate(
        `/login?redirect=${encodeURIComponent(`/activity-details?id=${activityId}`)}`
      );
      return;
    }

    const trimmed = String(overrideCode ?? promoCodeInput).trim().toUpperCase();
    if (!trimmed) {
      setAppliedPromoCode("");
      setPromoFeedback("");
      return;
    }

    try {
      setPromoApplying(true);
      setPromoFeedback("");
      const baseAmt = Number(
        summary?.subtotal ??
        summary?.subTotal ??
        summary?.amount ??
        summary?.basePrice ??
        0
      );
      const taxPct = Number(summary?.taxPercent ?? activity?.taxPercent ?? 0);
      const cleanFee = Number(summary?.cleaningFee ?? 0);
      const res = await applyPromoCode(
        {
          promoCode: trimmed,
          subtotal: baseAmt,
          taxPercent: taxPct,
          cleaningFee: cleanFee,
        },
        token
      );
      if (res?.success) {
        setPromoCodeInput(trimmed);
        setAppliedPromoCode(trimmed);
        if (res?.data) {
          setSummary((prev) => ({ ...(prev || {}), ...res.data }));
        }
      } else {
        setAppliedPromoCode("");
        setPromoFeedback(res?.message || "Invalid promo code.");
      }
    } catch (err) {
      setAppliedPromoCode("");
      const status = err.response?.status;
      setPromoFeedback(
        err.response?.data?.message ||
        (status === 403
          ? "This promo code is not assigned to your account."
          : err.message || "Invalid promo code.")
      );
    } finally {
      setPromoApplying(false);
    }
  };

  const handleRemovePromoCode = async () => {
    const token = getAuthToken();
    const baseAmt = Number(
      summary?.subtotal ??
      summary?.subTotal ??
      summary?.amount ??
      summary?.basePrice ??
      0
    );
    const taxPct = Number(summary?.taxPercent ?? activity?.taxPercent ?? 0);
    const cleanFee = Number(summary?.cleaningFee ?? 0);

    setPromoCodeInput("");
    setAppliedPromoCode("");
    setPromoFeedback("");

    if (token && baseAmt > 0) {
      try {
        setPromoApplying(true);
        const res = await removePromoCode(
          { subtotal: baseAmt, taxPercent: taxPct, cleaningFee: cleanFee },
          token
        );
        if (res?.success && res?.data) {
          setSummary((prev) => ({ ...(prev || {}), ...res.data }));
        }
      } catch {
        // Summary effect will also refresh without promoCode
      } finally {
        setPromoApplying(false);
      }
    }
  };

  const handleSelectPackage = (pkgId) => {
    setSelectedPackageId(pkgId);
    setSelectedTimeSlot("");
  };

  const handleBookingTypeChange = (nextType) => {
    setBookingType(nextType);
    if (nextType === "group" && numberOfPeople < minGroupSize) {
      setNumberOfPeople(minGroupSize);
    } else if (nextType === "individual" && numberOfPeople < 1) {
      setNumberOfPeople(1);
    }
  };

  // API #60: Create Activity Booking with BML Payment
  const handleBookNow = async (e) => {
    e.preventDefault();
    const token = getAuthToken();
    if (!token) {
      navigate(
        `/login?redirect=${encodeURIComponent(`/activity-details?id=${activityId}`)}`
      );
      return;
    }

    if (!bookingDate || !selectedTimeSlot || !selectedPackageId) {
      Swal.fire({
        icon: "warning",
        title: "Missing Details",
        text: "Please select a package, date, and time slot.",
        confirmButtonColor: "#F29E4C",
      });
      return;
    }

    if (
      bookingType === "group" &&
      (numberOfPeople < minGroupSize || numberOfPeople > maxGroupSize)
    ) {
      Swal.fire({
        icon: "warning",
        title: "Invalid Group Size",
        text: `Group booking requires between ${minGroupSize} and ${maxGroupSize} people.`,
        confirmButtonColor: "#F29E4C",
      });
      return;
    }

    try {
      setSubmitting(true);
      const res = await createActivityBooking(
        {
          packageId: selectedPackageId,
          bookingDate,
          timeSlot: selectedTimeSlot,
          bookingType,
          rateType,
          numberOfPeople: Number(numberOfPeople),
          paymentMethod,
          ...(appliedPromoCode ? { promoCode: appliedPromoCode } : {}),
          ...(specialRequests.trim()
            ? { specialRequests: specialRequests.trim() }
            : {}),
        },
        token
      );

      const paymentUrl =
        res?.data?.payment?.paymentUrl ||
        res?.payment?.paymentUrl ||
        res?.data?.paymentUrl ||
        res?.data?.booking?.bmlPaymentUrl ||
        "";

      if (res?.success && paymentUrl) {
        const sessionData = {
          type: "activity",
          bookingId:
            res?.data?.booking?._id ||
            res?.data?.booking?.id ||
            res?.data?.bookingId ||
            res?.data?._id ||
            res?.data?.id ||
            "",
          transactionId:
            res?.data?.payment?.transactionId ||
            res?.data?.payment?.bmlTransactionId ||
            res?.payment?.transactionId ||
            res?.data?.transactionId ||
            res?.data?.booking?.bmlTransactionId ||
            "",
          activityId,
        };
        localStorage.setItem(BML_STORAGE_KEY, JSON.stringify(sessionData));
        sessionStorage.setItem(BML_STORAGE_KEY, JSON.stringify(sessionData));
        window.location.href = paymentUrl;
        return;
      }

      if (res?.success) {
        Swal.fire({
          icon: "success",
          title: "Booking Created",
          text: res.message || "Your activity booking has been created successfully!",
          confirmButtonColor: "#F29E4C",
        }).then(() => {
          navigate("/activity-bookings");
        });
      } else {
        Swal.fire({
          icon: "error",
          title: "Booking Failed",
          text: res?.message || "Unable to create activity booking.",
          confirmButtonColor: "#F29E4C",
        });
      }
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Booking Failed",
        text:
          err.response?.data?.message ||
          err.message ||
          "Unable to create activity booking.",
        confirmButtonColor: "#F29E4C",
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Helpers
  const imagesList = (() => {
    if (!activity) return [];
    const raw = [
      ...(activity.primaryImage ? [activity.primaryImage] : []),
      ...(activity.image ? [activity.image] : []),
      ...(Array.isArray(activity.images) ? activity.images : []),
      ...(Array.isArray(selectedPackage?.photos) ? selectedPackage.photos : []),
    ].filter(Boolean);
    const resolved = raw.map(resolveActivityImage).filter(Boolean);
    return Array.from(new Set(resolved));
  })();

  const safeImageIdx =
    imagesList.length > 0 ? Math.min(activeImageIdx, imagesList.length - 1) : 0;
  const currentMainImage = imagesList[safeImageIdx] || FALLBACK_ACTIVITY_IMG;

  const goToImage = useCallback(
    (idx) => {
      if (imagesList.length === 0) return;
      const nextIdx = (idx + imagesList.length) % imagesList.length;
      setActiveImageIdx(nextIdx);
      const strip = thumbStripRef.current;
      const targetThumb = strip?.children?.[nextIdx];
      if (targetThumb && typeof targetThumb.scrollIntoView === "function") {
        targetThumb.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
          inline: "center",
        });
      }
    },
    [imagesList.length]
  );

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setLightboxOpen(false);
      else if (e.key === "ArrowLeft") goToImage(safeImageIdx - 1);
      else if (e.key === "ArrowRight") goToImage(safeImageIdx + 1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxOpen, safeImageIdx, goToImage]);

  const packageTimeSlots = Array.isArray(selectedPackage?.timeSlots)
    ? selectedPackage.timeSlots
    : Array.isArray(activity?.timeSlots)
      ? activity.timeSlots
      : [];

  const locationText = (() => {
    if (!activity) return "Maldives";
    const island =
      typeof activity.island === "object"
        ? activity.island?.name
        : activity.islandName;
    const atoll =
      typeof activity.atoll === "object"
        ? activity.atoll?.name
        : activity.atollName;
    if (island && atoll) return `${island}, ${atoll}`;
    return island || atoll || activity.address || "Maldives";
  })();

  const categoryName =
    typeof activity?.category === "object"
      ? activity.category?.name
      : activity?.categoryName || "";

  const isLoggedIn = Boolean(getAuthToken());

  const getPackageDisplayPrice = (pkg) => {
    if (!pkg) return 0;
    if (rateType === "local") {
      return bookingType === "group"
        ? pkg.localGroupPrice ?? pkg.localIndividualPrice ?? 0
        : pkg.localIndividualPrice ?? 0;
    }
    return bookingType === "group"
      ? pkg.touristGroupPrice ?? pkg.touristIndividualPrice ?? 0
      : pkg.touristIndividualPrice ?? 0;
  };

  return (
    <>
      <Header />

      {/* Breadcrumbs Banner */}
      <section className="breadcrumbs-main-info-area">
        <div className="container">
          <div className="row">
            <div className="col-xl-12 col-lg-12 col-md-12">
              <div className="breadcrumbs-main-content">
                <h2>{activity?.name || activity?.title || "Activity Details"}</h2>
                <ul>
                  <li>
                    <Link to="/">{t("navHome", "Home")}</Link>
                  </li>
                  <li>
                    <i className="fas fa-angle-right" />
                  </li>
                  <li>
                    <Link to="/activities">{t("navActivities", "Activities")}</Link>
                  </li>
                  <li>
                    <i className="fas fa-angle-right" />
                  </li>
                  <li>{activity?.name || activity?.title || "Details"}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-5" style={{ backgroundColor: "#f8fafc", minHeight: "65vh" }}>
        <div className="container">
          {loading && !activity ? (
            <div className="bg-white rounded-4 border p-5 text-center shadow-sm">
              <div
                className="spinner-border"
                style={{ color: "#F29E4C", width: "2.5rem", height: "2.5rem" }}
                role="status"
              />
              <p className="text-muted mt-3 mb-0">Loading activity details...</p>
            </div>
          ) : error && !activity ? (
            <div className="bg-white rounded-4 border p-5 text-center shadow-sm">
              <i
                className="fa-solid fa-circle-exclamation mb-3"
                style={{ fontSize: "2.2rem", color: "#ef4444" }}
              />
              <h5 className="fw-bold" style={{ color: "#1e293b" }}>
                {error}
              </h5>
              <Link
                to="/activities"
                className="btn text-white rounded-pill px-4 mt-3"
                style={{ backgroundColor: "#F29E4C" }}
              >
                {t("backToActivities")}
              </Link>
            </div>
          ) : (
            <div className="row g-4">
              {/* LEFT: Gallery, Overview, Packages & Rules */}
              <div className="col-lg-8">
                {/* Main Image Slider + Thumbnails */}
                <div className="bg-white rounded-4 border shadow-sm p-3 mb-4">
                  <div
                    className="position-relative overflow-hidden"
                    style={{
                      height: "clamp(260px, 40vw, 400px)",
                      borderRadius: "14px",
                      backgroundColor: "#f1f5f9",
                    }}
                  >
                    {/* Main slider image filling the card cleanly */}
                    <img
                      src={currentMainImage}
                      alt={activity?.name || activity?.title || "Activity"}
                      onClick={() => setLightboxOpen(true)}
                      className="w-100 h-100"
                      style={{
                        objectFit: "cover",
                        objectPosition: "center",
                        cursor: "zoom-in",
                        display: "block",
                      }}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = FALLBACK_ACTIVITY_IMG;
                      }}
                    />

                    {/* Subtle bottom gradient for dot & counter legibility */}
                    {imagesList.length > 1 && (
                      <div
                        className="position-absolute bottom-0 start-0 end-0"
                        style={{
                          height: "68px",
                          background:
                            "linear-gradient(to top, rgba(15, 23, 42, 0.55) 0%, rgba(15, 23, 42, 0) 100%)",
                          pointerEvents: "none",
                          zIndex: 1,
                        }}
                      />
                    )}

                    {/* Top-right expand button */}
                    <button
                      type="button"
                      onClick={() => setLightboxOpen(true)}
                      title="View full size"
                      aria-label="View full size image"
                      className="btn btn-sm position-absolute top-0 end-0 m-3 rounded-circle d-flex align-items-center justify-content-center border-0"
                      style={{
                        width: "34px",
                        height: "34px",
                        backgroundColor: "rgba(15, 23, 42, 0.65)",
                        color: "#fff",
                        backdropFilter: "blur(6px)",
                        zIndex: 2,
                      }}
                    >
                      <i className="fa-solid fa-expand" style={{ fontSize: "13px" }} />
                    </button>

                    {/* Prev / Next slider arrows */}
                    {imagesList.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            goToImage(safeImageIdx - 1);
                          }}
                          aria-label="Previous image"
                          className="btn position-absolute top-50 start-0 translate-middle-y ms-3 rounded-circle d-flex align-items-center justify-content-center border-0 shadow-sm"
                          style={{
                            width: "38px",
                            height: "38px",
                            backgroundColor: "rgba(15, 23, 42, 0.68)",
                            color: "#fff",
                            zIndex: 2,
                            backdropFilter: "blur(6px)",
                          }}
                        >
                          <i className="fa-solid fa-chevron-left" style={{ fontSize: "13px" }} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            goToImage(safeImageIdx + 1);
                          }}
                          aria-label="Next image"
                          className="btn position-absolute top-50 end-0 translate-middle-y me-3 rounded-circle d-flex align-items-center justify-content-center border-0 shadow-sm"
                          style={{
                            width: "38px",
                            height: "38px",
                            backgroundColor: "rgba(15, 23, 42, 0.68)",
                            color: "#fff",
                            zIndex: 2,
                            backdropFilter: "blur(6px)",
                          }}
                        >
                          <i className="fa-solid fa-chevron-right" style={{ fontSize: "13px" }} />
                        </button>
                      </>
                    )}

                    {/* Bottom-left dot indicators + Bottom-right counter pill */}
                    {imagesList.length > 1 && (
                      <div
                        className="position-absolute bottom-0 start-0 end-0 px-3 pb-3 d-flex align-items-center justify-content-between gap-3"
                        style={{ zIndex: 2 }}
                      >
                        <div className="d-flex align-items-center gap-1 flex-wrap">
                          {imagesList.map((_, idx) => {
                            const isActive = safeImageIdx === idx;
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  goToImage(idx);
                                }}
                                aria-label={`Go to image ${idx + 1}`}
                                className="border-0 p-0"
                                style={{
                                  width: isActive ? "22px" : "6px",
                                  height: "6px",
                                  borderRadius: "999px",
                                  backgroundColor: isActive
                                    ? "#F29E4C"
                                    : "rgba(255, 255, 255, 0.65)",
                                  cursor: "pointer",
                                  transition: "all 0.2s ease",
                                }}
                              />
                            );
                          })}
                        </div>

                        <span
                          className="badge rounded-pill px-2 py-1"
                          style={{
                            backgroundColor: "rgba(15, 23, 42, 0.78)",
                            color: "#fff",
                            fontSize: "12px",
                            fontWeight: 600,
                            backdropFilter: "blur(6px)",
                          }}
                        >
                          {safeImageIdx + 1}/{imagesList.length}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Thumbnail strip */}
                  {imagesList.length > 1 && (
                    <div
                      ref={thumbStripRef}
                      className="d-flex align-items-center gap-2 pt-3 pb-1 overflow-auto"
                      style={{ scrollbarWidth: "thin" }}
                    >
                      {imagesList.map((imgUrl, idx) => {
                        const isActive = safeImageIdx === idx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => goToImage(idx)}
                            aria-label={`View image ${idx + 1}`}
                            className="p-0 bg-transparent flex-shrink-0"
                            style={{
                              width: "86px",
                              height: "56px",
                              borderRadius: "8px",
                              overflow: "hidden",
                              cursor: "pointer",
                              border: isActive
                                ? "2px solid #F29E4C"
                                : "1px solid #cbd5e1",
                              boxShadow: isActive
                                ? "0 0 0 2px rgba(242, 158, 76, 0.22)"
                                : "none",
                              transition: "border-color 0.18s ease, box-shadow 0.18s ease",
                              backgroundColor: "#f1f5f9",
                            }}
                          >
                            <img
                              src={imgUrl}
                              alt={`Thumbnail ${idx + 1}`}
                              className="w-100 h-100"
                              style={{ objectFit: "cover", display: "block" }}
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = FALLBACK_ACTIVITY_IMG;
                              }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Fullscreen Lightbox Modal */}
                {lightboxOpen && (
                  <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Activity image gallery"
                    onClick={() => setLightboxOpen(false)}
                    className="position-fixed top-0 start-0 w-100 h-100 d-flex flex-column align-items-center justify-content-center p-3"
                    style={{
                      backgroundColor: "rgba(2, 6, 23, 0.92)",
                      zIndex: 1060,
                      backdropFilter: "blur(6px)",
                    }}
                  >
                    <div
                      className="position-absolute top-0 start-0 end-0 d-flex align-items-center justify-content-between px-4 py-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="text-white-50 small fw-semibold">
                        {imagesList.length > 1
                          ? `Image ${safeImageIdx + 1} of ${imagesList.length}`
                          : activity?.name || activity?.title || "Activity Image"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setLightboxOpen(false)}
                        aria-label="Close gallery"
                        className="btn btn-sm rounded-circle d-flex align-items-center justify-content-center border-0"
                        style={{
                          width: "38px",
                          height: "38px",
                          backgroundColor: "rgba(255, 255, 255, 0.14)",
                          color: "#fff",
                        }}
                      >
                        <i className="fa-solid fa-xmark" />
                      </button>
                    </div>

                    <div
                      className="position-relative d-flex align-items-center justify-content-center w-100"
                      style={{ maxWidth: "1100px", maxHeight: "82vh" }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {imagesList.length > 1 && (
                        <button
                          type="button"
                          onClick={() => goToImage(safeImageIdx - 1)}
                          aria-label="Previous image"
                          className="btn rounded-circle d-flex align-items-center justify-content-center border-0 me-2 me-md-3 flex-shrink-0"
                          style={{
                            width: "44px",
                            height: "44px",
                            backgroundColor: "rgba(255, 255, 255, 0.16)",
                            color: "#fff",
                          }}
                        >
                          <i className="fa-solid fa-chevron-left" />
                        </button>
                      )}

                      <img
                        src={currentMainImage}
                        alt={activity?.name || activity?.title || "Activity"}
                        style={{
                          maxWidth: "100%",
                          maxHeight: "80vh",
                          objectFit: "contain",
                          borderRadius: "12px",
                          boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
                        }}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = FALLBACK_ACTIVITY_IMG;
                        }}
                      />

                      {imagesList.length > 1 && (
                        <button
                          type="button"
                          onClick={() => goToImage(safeImageIdx + 1)}
                          aria-label="Next image"
                          className="btn rounded-circle d-flex align-items-center justify-content-center border-0 ms-2 ms-md-3 flex-shrink-0"
                          style={{
                            width: "44px",
                            height: "44px",
                            backgroundColor: "rgba(255, 255, 255, 0.16)",
                            color: "#fff",
                          }}
                        >
                          <i className="fa-solid fa-chevron-right" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Activity Overview */}
                <div className="bg-white rounded-4 border shadow-sm p-4 mb-4">
                  <div className="d-flex flex-wrap align-items-center gap-3 mb-2">
                    {categoryName && (
                      <span
                        className="badge rounded-pill px-3 py-2"
                        style={{
                          backgroundColor: "#fff7ed",
                          color: "#ea580c",
                          border: "1px solid #fed7aa",
                          fontSize: "12.5px",
                        }}
                      >
                        {categoryName}
                      </span>
                    )}
                    <span className="text-muted small">
                      <i
                        className="fa-solid fa-location-dot me-1"
                        style={{ color: "#F29E4C" }}
                      />
                      {locationText}
                    </span>
                    {activity?.provider?.name && (
                      <span className="text-muted small">
                        <i
                          className="fa-solid fa-user-check me-1"
                          style={{ color: "#F29E4C" }}
                        />
                        Provider: {activity.provider.name}
                      </span>
                    )}
                    {activity?.contactNumber && (
                      <span className="text-muted small">
                        <i
                          className="fa-solid fa-phone me-1"
                          style={{ color: "#F29E4C" }}
                        />
                        {activity.countryCode}{" "}
                        {activity.contactNumber}
                      </span>
                    )}
                  </div>

                  <h2 className="fw-bold mb-2" style={{ color: "#1e293b" }}>
                    {activity?.name || activity?.title}
                  </h2>
                  {activity?.address && (
                    <p className="text-muted small mb-3">{activity.address}</p>
                  )}

                  {activity?.description && (
                    <p className="text-secondary mb-0" style={{ lineHeight: 1.75 }}>
                      {activity.description}
                    </p>
                  )}
                </div>

                {/* Packages Selection */}
                {packages.length > 0 && (
                  <div className="bg-white rounded-4 border shadow-sm p-4 mb-4">
                    <h4 className="fw-bold mb-3" style={{ color: "#1e293b", fontSize: "19px" }}>
                      {t("availablePackages")} ({packages.length})
                    </h4>
                    <div className="d-flex flex-column gap-3">
                      {packages.map((pkg) => {
                        const pkgId = String(pkg._id || pkg.id);
                        const isSelected = String(selectedPackageId) === pkgId;
                        const pkgPhoto =
                          Array.isArray(pkg.photos) && pkg.photos.length > 0
                            ? pkg.photos[0]
                            : "";
                        const displayPrice = getPackageDisplayPrice(pkg);

                        return (
                          <div
                            key={pkgId}
                            className="p-3 rounded-4"
                            style={{
                              cursor: "pointer",
                              border: isSelected
                                ? "2px solid #F29E4C"
                                : "1px solid #e2e8f0",
                              backgroundColor: isSelected ? "#fffaf5" : "#ffffff",
                              transition: "all 0.2s ease",
                            }}
                            onClick={() => handleSelectPackage(pkgId)}
                          >
                            <div className="row g-3 align-items-center">
                              {pkgPhoto && (
                                <div className="col-sm-3">
                                  <img
                                    src={pkgPhoto}
                                    alt={pkg.name}
                                    className="w-100 rounded-3"
                                    style={{ height: "100px", objectFit: "cover" }}
                                  />
                                </div>
                              )}
                              <div className={pkgPhoto ? "col-sm-9" : "col-12"}>
                                <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-1">
                                  <div>
                                    <h5
                                      className="fw-bold mb-1"
                                      style={{ color: "#1e293b", fontSize: "17px" }}
                                    >
                                      {pkg.name}
                                    </h5>
                                    <div className="d-flex flex-wrap gap-3 small text-muted">
                                      {pkg.duration && (
                                        <span>
                                          <i className="fa-regular fa-clock me-1" />
                                          {pkg.duration}
                                        </span>
                                      )}
                                      {pkg.maxCapacityPerSlot && (
                                        <span>
                                          <i className="fa-solid fa-users me-1" />
                                          {t("maxLabel")} {pkg.maxCapacityPerSlot} / {t("perSlot")}
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  <div className="text-end">
                                    <div
                                      className="fw-bold"
                                      style={{ color: "#F29E4C", fontSize: "20px" }}
                                    >
                                      {rateType === "local" ? "MVR " : "$"}
                                      {displayPrice}
                                    </div>
                                    <span className="small text-muted">
                                      {bookingType === "group"
                                        ? t("groupRate")
                                        : t("perPerson")}
                                    </span>
                                  </div>
                                </div>

                                {pkg.description && (
                                  <p className="text-secondary small mt-2 mb-2">
                                    {pkg.description}
                                  </p>
                                )}

                                {Array.isArray(pkg.includedItems) &&
                                  pkg.includedItems.length > 0 && (
                                    <div className="d-flex flex-wrap gap-2 mt-2">
                                      {pkg.includedItems.map((item, i) => (
                                        <span
                                          key={i}
                                          className="badge bg-light text-dark border rounded-pill px-3 py-1 fw-normal"
                                        >
                                          <i
                                            className="fa-solid fa-check me-1"
                                            style={{ color: "#16a34a" }}
                                          />
                                          {item}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Rules & Guidelines */}
                {Array.isArray(activity?.rules) && activity.rules.length > 0 && (
                  <div className="bg-white rounded-4 border shadow-sm p-4">
                    <h4 className="fw-bold mb-3" style={{ color: "#1e293b", fontSize: "19px" }}>
                      {t("importantRules")}
                    </h4>
                    <ul className="list-unstyled mb-0 d-flex flex-column gap-2">
                      {activity.rules.map((rule, idx) => (
                        <li
                          key={idx}
                          className="d-flex align-items-start gap-2 text-secondary"
                        >
                          <i
                            className="fa-solid fa-shield-halved mt-1"
                            style={{ color: "#F29E4C" }}
                          />
                          <span>{rule}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* RIGHT: Booking & BML Checkout Sidebar */}
              <div className="col-lg-4">
                <div
                  className="bg-white rounded-4 border shadow-sm p-4 sticky-top"
                  style={{ top: "95px", zIndex: 10 }}
                >
                  <h5
                    className="fw-bold mb-3 pb-2 border-bottom"
                    style={{ color: "#1e293b" }}
                  >
                    {t("bookThisActivity")}
                  </h5>

                  {selectedPackage && (
                    <div
                      className="p-2 px-3 rounded-3 mb-3 small fw-semibold"
                      style={{
                        backgroundColor: "#fff7ed",
                        color: "#c2410c",
                        border: "1px solid #fed7aa",
                      }}
                    >
                      {t("packageLabel")}: {selectedPackage.name}
                    </div>
                  )}

                  <form onSubmit={handleBookNow}>
                    {/* Date Picker from API startDate / endDate -> triggers API #58 for live slotAvailability */}
                    {(() => {
                      const rawStart = selectedPackage?.startDate || activity?.startDate;
                      const rawEnd = selectedPackage?.endDate || activity?.endDate;
                      const dateOptions = getAvailableDateOptions(rawStart, rawEnd, todayStr);
                      const hasRange = Boolean(rawStart && rawEnd);

                      return (
                        <div className="mb-3">
                          <div className="d-flex justify-content-between align-items-center flex-wrap gap-1 mb-2">
                            <label className="form-label fw-semibold small text-dark mb-0">
                              {t("selectDateLabel")}
                            </label>
                            {hasRange && (
                              <span className="act-date-window-pill">
                                <i className="fa-regular fa-calendar" />
                                {formatDateLabel(rawStart)} – {formatDateLabel(rawEnd)}
                              </span>
                            )}
                          </div>

                          {hasRange ? (
                            dateOptions.length === 0 ? (
                              <div className="small text-muted p-2 px-3 bg-light rounded-3 border">
                                {lang === "cn"
                                  ? "当前日期范围内暂无可预订日期。"
                                  : "No upcoming dates available in this window."}
                              </div>
                            ) : (
                              <>
                                <div className="act-date-strip-wrap">
                                  <button
                                    type="button"
                                    className="act-date-strip-arrow"
                                    onClick={() => scrollDates("left")}
                                    aria-label="Scroll dates left"
                                  >
                                    <i className="fa-solid fa-chevron-left" />
                                  </button>

                                  <div className="act-date-strip-track" ref={dateTrackRef}>
                                    {dateOptions.map((opt) => {
                                      const isSelected = bookingDate === opt.value;
                                      return (
                                        <button
                                          key={opt.value}
                                          type="button"
                                          className={`act-date-day-card ${isSelected ? "active" : ""
                                            }`}
                                          onClick={() => {
                                            setBookingDate(opt.value);
                                            setSelectedTimeSlot("");
                                          }}
                                        >
                                          <span className="day-name">{opt.weekday}</span>
                                          <span className="day-num">{opt.day}</span>
                                          <span className="day-month">{opt.month}</span>
                                        </button>
                                      );
                                    })}
                                  </div>

                                  <button
                                    type="button"
                                    className="act-date-strip-arrow"
                                    onClick={() => scrollDates("right")}
                                    aria-label="Scroll dates right"
                                  >
                                    <i className="fa-solid fa-chevron-right" />
                                  </button>
                                </div>
                                {bookingDate && (
                                  <small className="text-muted d-block mt-1">
                                    {lang === "cn" ? "已选日期：" : "Selected: "}{" "}
                                    <strong style={{ color: "#10312F" }}>
                                      {formatDateLabel(`${bookingDate}T00:00:00.000Z`)}
                                    </strong>
                                  </small>
                                )}
                              </>
                            )
                          ) : (
                            <input
                              type="date"
                              className="form-control"
                              min={todayStr}
                              value={bookingDate}
                              onChange={(e) => {
                                setBookingDate(e.target.value);
                                setSelectedTimeSlot("");
                              }}
                              required
                            />
                          )}
                        </div>
                      );
                    })()}

                    {/* Time Slots (from selectedPackage.timeSlots + slotAvailability) */}
                    <div className="mb-3">
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <label className="form-label fw-semibold small text-dark mb-0">
                          {t("timeSlotLabel")}
                        </label>
                        {slotsLoading && (
                          <span className="small text-muted">{t("checkingSlots")}</span>
                        )}
                      </div>

                      {!bookingDate ? (
                        <div className="small text-muted p-2 px-3 bg-light rounded-3 border">
                          {t("selectDateForSlots")}
                        </div>
                      ) : packageTimeSlots.length === 0 ? (
                        <div className="small text-muted p-2 px-3 bg-light rounded-3 border">
                          {t("noSlotsAvailable")}
                        </div>
                      ) : (
                        <div className="d-flex flex-wrap gap-2">
                          {packageTimeSlots.map((slot, idx) => {
                            const slotLabel =
                              typeof slot === "string"
                                ? slot
                                : slot.time || slot.slot || slot.startTime;
                            const remaining =
                              getSlotRemaining(
                                selectedPackage?.slotAvailability,
                                slotLabel
                              ) ??
                              (typeof slot === "object"
                                ? slot.remainingCapacity ?? slot.available
                                : null);
                            const isSoldOut =
                              remaining !== null && Number(remaining) <= 0;
                            const isActive = selectedTimeSlot === slotLabel;

                            return (
                              <button
                                key={idx}
                                type="button"
                                disabled={isSoldOut}
                                className="btn btn-sm rounded-pill px-3 py-2 fw-medium"
                                style={{
                                  backgroundColor: isActive ? "#F29E4C" : "#f8fafc",
                                  color: isActive ? "#ffffff" : "#334155",
                                  border: isActive
                                    ? "1px solid #F29E4C"
                                    : "1px solid #cbd5e1",
                                  opacity: isSoldOut ? 0.5 : 1,
                                }}
                                onClick={() => setSelectedTimeSlot(slotLabel)}
                              >
                                {slotLabel}
                                {remaining !== null ? ` (${remaining} ${t("leftWord")})` : ""}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Rate Type (Auto-detected from user country) */}
                    {/* <div className="mb-3">
                      <label className="form-label fw-semibold small text-dark mb-1">
                        {t("rateAndCurrency")}
                      </label>
                      <div
                        className="p-2 px-3 rounded-3 small fw-semibold d-flex align-items-center justify-content-between"
                        style={{
                          backgroundColor: "#f8fafc",
                          color: "#334155",
                          border: "1px solid #e2e8f0",
                        }}
                      >
                        <span>
                          {rateType === "local" ? t("localRate") : t("touristRate")}
                        </span>
                        <span style={{ color: "#F29E4C" }}>
                          {rateType === "local" ? "MVR" : "USD ($)"}
                        </span>
                      </div>
                    </div> */}

                    {/* Booking Type */}
                    <div className="mb-3">
                      <label className="form-label fw-semibold small text-dark mb-1">
                        {t("bookingTypeLabel")}
                      </label>
                      <div className="d-flex gap-2">
                        <button
                          type="button"
                          className="btn btn-sm flex-fill rounded-3 py-2 fw-semibold"
                          style={{
                            backgroundColor:
                              bookingType === "individual" ? "#F29E4C" : "#f8fafc",
                            color: bookingType === "individual" ? "#fff" : "#475569",
                            border: "1px solid #e2e8f0",
                          }}
                          onClick={() => handleBookingTypeChange("individual")}
                        >
                          {t("individualLabel")}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm flex-fill rounded-3 py-2 fw-semibold"
                          style={{
                            backgroundColor:
                              bookingType === "group" ? "#F29E4C" : "#f8fafc",
                            color: bookingType === "group" ? "#fff" : "#475569",
                            border: "1px solid #e2e8f0",
                          }}
                          onClick={() => handleBookingTypeChange("group")}
                        >
                          {t("groupLabel")} ({minGroupSize}-{maxGroupSize})
                        </button>
                      </div>
                    </div>

                    {/* Number of People */}
                    <div className="mb-3">
                      <label className="form-label fw-semibold small text-dark mb-1">
                        {t("numberOfPeopleLabel")}
                      </label>
                      <input
                        type="number"
                        className="form-control"
                        min={bookingType === "group" ? minGroupSize : 1}
                        max={bookingType === "group" ? maxGroupSize : 20}
                        value={numberOfPeople}
                        onChange={(e) => setNumberOfPeople(Number(e.target.value) || 1)}
                        required
                      />
                    </div>

                    {/* Special Requests */}
                    <div className="mb-3">
                      <label className="form-label fw-semibold small text-dark mb-1">
                        {t("specialRequestsOptional")}
                      </label>
                      <textarea
                        className="form-control"
                        rows="2"
                        placeholder={t("specialRequestsPlaceholder")}
                        value={specialRequests}
                        onChange={(e) => setSpecialRequests(e.target.value)}
                      />
                    </div>

                    {/* Promo Code */}
                    <div className="mb-3">
                      <label className="form-label fw-semibold small text-dark mb-1">
                        {t("promoCode", "PROMO CODE")}
                      </label>
                      <div className="d-flex gap-2">
                        <input
                          type="text"
                          className="form-control"
                          placeholder={t("enterPromoCode", "Enter promo code")}
                          value={promoCodeInput}
                          onChange={(e) =>
                            setPromoCodeInput(e.target.value.toUpperCase())
                          }
                        />
                        {appliedPromoCode ? (
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm px-3 fw-semibold"
                            onClick={handleRemovePromoCode}
                          >
                            {t("remove", "Remove")}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-sm text-white px-3 fw-semibold"
                            style={{ backgroundColor: "#10312F" }}
                            disabled={summaryLoading || promoApplying || !promoCodeInput.trim()}
                            onClick={() => handleApplyPromoCode()}
                          >
                            {promoApplying ? "..." : t("apply", "Apply")}
                          </button>
                        )}
                      </div>
                      {recommendedPromo &&
                        recommendedPromo.code &&
                        recommendedPromo.isEligibleForSubtotal !== false &&
                        !appliedPromoCode && (
                          <div
                            className="d-flex align-items-center justify-content-between gap-2 rounded-3 px-2 py-2 mt-2"
                            style={{
                              backgroundColor: "#f0fdf4",
                              border: "1px solid #bbf7d0",
                            }}
                          >
                            <div className="small" style={{ color: "#166534", lineHeight: 1.3 }}>
                              <i className="fa-solid fa-sparkles me-1" />
                              <strong>Best offer:</strong> {recommendedPromo.code}
                              {Number(recommendedPromo.estimatedSavings) > 0 && (
                                <span>
                                  {" "}
                                  (Save{" "}
                                  {summary?.currency ||
                                    (rateType === "local" ? "MVR" : "USD")}{" "}
                                  {recommendedPromo.estimatedSavings})
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              disabled={summaryLoading || promoApplying}
                              className="btn btn-sm fw-semibold text-white px-2 py-1 flex-shrink-0"
                              style={{
                                backgroundColor: "#16a34a",
                                fontSize: "11px",
                                borderRadius: "8px",
                              }}
                              onClick={() => {
                                setPromoCodeInput(recommendedPromo.code);
                                handleApplyPromoCode(recommendedPromo.code);
                              }}
                            >
                              Apply
                            </button>
                          </div>
                        )}
                      {availablePromos.length > 0 && !appliedPromoCode && (
                        <div className="d-flex flex-wrap gap-1 mt-2">
                          {availablePromos.slice(0, 4).map((p) => {
                            const isAlreadyUsed = Boolean(
                              p.alreadyUsedByUser ?? p.alreadyUsed
                            );
                            const isExhausted =
                              p.remainingUsage === 0 ||
                              (Number(p.maxUsage) > 0 &&
                                Number(p.usedCount) >= Number(p.maxUsage));
                            const isDisabled = isAlreadyUsed || isExhausted;
                            return (
                              <div
                                key={p.id || p._id || p.code}
                                className="d-inline-flex align-items-center rounded-pill overflow-hidden"
                                style={{
                                  backgroundColor: isDisabled ? "#f1f5f9" : "#fff7ed",
                                  border: `1px dashed ${isDisabled ? "#94a3b8" : "#F29E4C"}`,
                                  opacity: isDisabled ? 0.78 : 1,
                                }}
                              >
                                <button
                                  type="button"
                                  disabled={isDisabled}
                                  className="btn btn-sm px-2 py-0 border-0"
                                  style={{
                                    fontSize: "11px",
                                    color: isDisabled ? "#64748b" : "#ea580c",
                                    backgroundColor: "transparent",
                                    cursor: isDisabled ? "not-allowed" : "pointer",
                                  }}
                                  title={
                                    isAlreadyUsed
                                      ? "Already used by you"
                                      : isExhausted
                                        ? "Usage limit reached"
                                        : "Click to apply promo code"
                                  }
                                  onClick={() => {
                                    setPromoCodeInput(p.code);
                                    handleApplyPromoCode(p.code);
                                  }}
                                >
                                  <i className="fa-solid fa-tag me-1" />
                                  {p.code}
                                  {isAlreadyUsed
                                    ? " (Used)"
                                    : isExhausted
                                      ? " (Full)"
                                      : ""}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm px-1 pe-2 py-0 border-0"
                                  style={{
                                    fontSize: "11px",
                                    color: isDisabled ? "#64748b" : "#9a3412",
                                    backgroundColor: "transparent",
                                  }}
                                  title="View promo details"
                                  onClick={() => {
                                    const token = getAuthToken();
                                    if (token) {
                                      showCustomerPromoDetails(
                                        p.code,
                                        token,
                                        rateType === "local" ? "MVR " : "$"
                                      );
                                    }
                                  }}
                                >
                                  <i className="fa-solid fa-circle-info" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                      {appliedPromoCode && !promoFeedback && (
                        <small className="text-success d-block mt-1 fw-semibold">
                          Promo applied: {appliedPromoCode}
                        </small>
                      )}
                      {promoFeedback && (
                        <small className="text-danger d-block mt-1">
                          {promoFeedback}
                        </small>
                      )}
                    </div>

                    {/* Price Summary Box (from API #59) */}
                    {summaryLoading && (
                      <div className="p-3 rounded-3 bg-light border mb-3 text-center small text-muted">
                        {t("calculatingSummary")}
                      </div>
                    )}
                    {summaryError && (
                      <div className="alert alert-warning py-2 px-3 small mb-3">
                        {summaryError}
                      </div>
                    )}
                    {summary && !summaryLoading && (
                      <div
                        className="p-3 rounded-4 mb-3"
                        style={{
                          backgroundColor: "#fffaf5",
                          border: "1px solid #fed7aa",
                        }}
                      >
                        <div className="d-flex justify-content-between small mb-1">
                          <span className="text-muted">{t("subtotalLabel")}</span>
                          <span className="fw-semibold">
                            {summary.currency || (rateType === "local" ? "MVR" : "USD")}{" "}
                            {summary.subtotal ??
                              summary.subTotal ??
                              summary.amount ??
                              summary.basePrice ??
                              0}
                          </span>
                        </div>
                        <div className="d-flex justify-content-between small mb-2">
                          <span className="text-muted">
                            {t("taxLabel")}
                            {activity?.taxPercent ? ` (${activity.taxPercent}%)` : ""}
                          </span>
                          <span className="fw-semibold">
                            {summary.currency || (rateType === "local" ? "MVR" : "USD")}{" "}
                            {summary.tax ?? summary.taxAmount ?? 0}
                          </span>
                        </div>
                        {Number(summary.discount ?? summary.discountAmount ?? 0) > 0 && (
                          <div className="d-flex justify-content-between small mb-2 text-success fw-semibold">
                            <span>
                              {t("discount", "Promo Discount")}
                              {appliedPromoCode ? ` (${appliedPromoCode})` : ""}
                            </span>
                            <span>
                              -{summary.currency || (rateType === "local" ? "MVR" : "USD")}{" "}
                              {summary.discount ?? summary.discountAmount ?? 0}
                            </span>
                          </div>
                        )}
                        <div className="d-flex justify-content-between pt-2 border-top fw-bold">
                          <span style={{ color: "#1e293b" }}>{t("totalPayableLabel")}</span>
                          <span style={{ color: "#F29E4C", fontSize: "18px" }}>
                            {summary.currency || (rateType === "local" ? "MVR" : "USD")}{" "}
                            {summary.finalAmount ?? summary.totalAmount ?? 0}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Submit / Sign In */}
                    {!isLoggedIn ? (
                      <button
                        type="button"
                        className="btn w-100 text-white rounded-pill py-2 fw-bold"
                        style={{ backgroundColor: "#F29E4C" }}
                        onClick={() =>
                          navigate(
                            `/login?redirect=${encodeURIComponent(
                              `/activity-details?id=${activityId}`
                            )}`
                          )
                        }
                      >
                        {t("signInToBookBml")}
                      </button>
                    ) : (
                      <>
                        <div className="mb-3">
                          <label className="form-label small fw-semibold text-secondary mb-2 d-block">
                            Payment Method
                          </label>
                          <div className="d-flex gap-2">
                            <button
                              type="button"
                              className="btn btn-sm flex-fill rounded-pill py-2 fw-semibold"
                              style={{
                                border:
                                  paymentMethod === "bml"
                                    ? "1.5px solid #F29E4C"
                                    : "1px solid #cbd5e1",
                                backgroundColor:
                                  paymentMethod === "bml" ? "#fff7ed" : "#fff",
                                color:
                                  paymentMethod === "bml" ? "#ea580c" : "#475569",
                              }}
                              onClick={() => setPaymentMethod("bml")}
                            >
                              <i className="fa-solid fa-building-columns me-1" /> BML Pay
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm flex-fill rounded-pill py-2 fw-semibold"
                              style={{
                                border:
                                  paymentMethod === "wallet"
                                    ? "1.5px solid #10312F"
                                    : "1px solid #cbd5e1",
                                backgroundColor:
                                  paymentMethod === "wallet" ? "#ecfdf5" : "#fff",
                                color:
                                  paymentMethod === "wallet" ? "#10312F" : "#475569",
                              }}
                              onClick={() => setPaymentMethod("wallet")}
                            >
                              <i className="fa-solid fa-wallet me-1" /> Wallet
                            </button>
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={
                            submitting ||
                            !bookingDate ||
                            !selectedTimeSlot ||
                            Boolean(summaryError)
                          }
                          className="btn w-100 text-white rounded-pill py-2 fw-bold"
                          style={{
                            backgroundColor:
                              paymentMethod === "wallet" ? "#10312F" : "#F29E4C",
                          }}
                        >
                          {submitting
                            ? paymentMethod === "wallet"
                              ? "Paying via Wallet..."
                              : t("processingBmlPayment")
                            : paymentMethod === "wallet"
                            ? "Pay with Wallet & Book"
                            : t("payWithBmlAndBook")}
                        </button>
                      </>
                    )}
                  </form>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <Footer />
      <FooterCopyRight />
    </>
  );
};

export default ActivityDetails;
