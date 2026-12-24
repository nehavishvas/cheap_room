import React, { useState, useRef, useEffect, useCallback } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import Header from "../Header";
import Footer from "../Footer";
import FooterCopyRight from "../FooterCopyRight";
import Swal from "sweetalert2";
import { API_ENDPOINTS, API_BASE_URL } from "../../utils/apiConfig";
import { getCookie, setCookie, removeCookie } from "../../utils/cookieUtils";
import { toggleFavoriteGuestHouse } from "../../api/guesthouseApi";
import {
  getMyActivityBookings,
  cancelMyActivityBooking,
} from "../../api/activitiesApi";
import {
  getCustomerNotifications,
  markNotificationAsRead,
  deleteNotification,
  deleteAllNotifications,
  getNotificationNewCount,
} from "../../api/notificationsApi";
import {
  getReportIssueTypes,
  getGuesthouseNames,
  getMyReports,
  submitReport,
} from "../../api/reportApi";
import { getMyWallet, initiateWalletTopUp } from "../../api/walletApi";
import { WALLET_BML_STORAGE_KEY } from "../WalletStatus/WalletStatus";
import { useLanguage } from "../../context/LanguageContext";
import {
  useCurrency,
  saveUserCurrencyInfo,
  clearUserCurrencyInfo,
} from "../../context/CurrencyContext";

const MyAccount = () => {
  const { lang, t } = useLanguage();
  const { currencySymbol } = useCurrency();
  const navigate = useNavigate();
  const location = useLocation();
  const fileInputRef = useRef(null);

  // Active tab in the sidebar
  const [activeTab, setActiveTab] = useState("profile");

  useEffect(() => {
    const tabParam = new URLSearchParams(location.search).get("tab");
    if (location.pathname === "/wallet") {
      setActiveTab("wallet");
    } else if (
      location.pathname === "/activity-bookings" ||
      tabParam === "activity-bookings"
    ) {
      setActiveTab("activity-bookings");
    } else if (location.pathname === "/booking-history") {
      setActiveTab("history");
    } else if (location.pathname === "/reviews") {
      setActiveTab("reviews");
    } else if (location.pathname === "/notifications") {
      setActiveTab("notifications");
    } else {
      setActiveTab("profile");
    }
  }, [location.pathname, location.search]);

  const getToken = () => {
    const token = getCookie("token") || localStorage.getItem("token");
    return token && token !== "undefined" && token !== "null" ? token : "";
  };

  // Profile state (strictly from Get Profile API)
  const [avatar, setAvatar] = useState("");
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    countryCode: "",
    address: "",
    role: "",
    status: ""
  });
  const [profileLoading, setProfileLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [countries, setCountries] = useState([]);
  const [countriesLoading, setCountriesLoading] = useState(false);
  const [isCountryOpen, setIsCountryOpen] = useState(false);
  const [countrySearchInput, setCountrySearchInput] = useState("");
  const [debouncedCountrySearch, setDebouncedCountrySearch] = useState("");
  const countryDropdownRef = useRef(null);

  // Password state for "Change Password" tab
  const [passwords, setPasswords] = useState({
    oldPassword: "",
    newPassword: "",
    confirmPassword: ""
  });
  const [showPasswords, setShowPasswords] = useState({
    old: false,
    new: false,
    confirm: false
  });
  const [savingPassword, setSavingPassword] = useState(false);

  // Rate Us (Booking History Review Modal) state
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [selectedBookingForReview, setSelectedBookingForReview] = useState(null);
  const [ratedBookingIds, setRatedBookingIds] = useState(() => {
    try {
      const saved = localStorage.getItem("rated_booking_ids");
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [myReviews, setMyReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);

  // Wallet state (API #109 & #110)
  const [walletBalance, setWalletBalance] = useState(0);
  const [walletCurrency, setWalletCurrency] = useState("USD");
  const [walletTransactions, setWalletTransactions] = useState([]);
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletError, setWalletError] = useState("");
  const [walletPage, setWalletPage] = useState(1);
  const [walletLimit, setWalletLimit] = useState(10);
  const [walletPagination, setWalletPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
  });
  const [showTopUpBox, setShowTopUpBox] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState("");
  const [topUpLoading, setTopUpLoading] = useState(false);

  const fetchWalletData = useCallback(
    async (page = 1, limit = 10) => {
      const token = getToken();
      if (!token) return;
      try {
        setWalletLoading(true);
        setWalletError("");
        const res = await getMyWallet({ page, limit }, token);
        if (res?.success && res?.data) {
          const d = res.data;
          setWalletBalance(Number(d.balance ?? 0));
          setWalletCurrency(d.currency || (d.isLocal ? "MVR" : "USD"));
          setWalletTransactions(
            Array.isArray(d.transactions) ? d.transactions : []
          );
          const pag = d.pagination || {};
          setWalletPagination({
            currentPage: Number(pag.page ?? page),
            totalPages: Number(pag.totalPages ?? 1),
            totalItems: Number(pag.total ?? (d.transactions?.length || 0)),
          });
        } else {
          setWalletError(res?.message || "Failed to load wallet.");
        }
      } catch (err) {
        setWalletError(
          err.response?.data?.message ||
            err.message ||
            "Unable to load wallet details."
        );
      } finally {
        setWalletLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (activeTab === "wallet") {
      fetchWalletData(walletPage, walletLimit);
    }
  }, [activeTab, walletPage, walletLimit, fetchWalletData]);

  const handleWalletTopUp = async (e) => {
    e.preventDefault();
    const token = getToken();
    if (!token) {
      navigate("/login?redirect=%2Fwallet");
      return;
    }

    const raw = String(topUpAmount || "").trim();
    const num = Number(raw);
    if (!raw || Number.isNaN(num) || num <= 0) {
      Swal.fire({
        icon: "warning",
        title: "Invalid Amount",
        text: "Please enter a valid amount greater than 0.",
        confirmButtonColor: "#F29E4C",
      });
      return;
    }
    if (num > 50000) {
      Swal.fire({
        icon: "warning",
        title: "Amount Limit Exceeded",
        text: "Maximum top-up amount per transaction is 50,000.",
        confirmButtonColor: "#F29E4C",
      });
      return;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
      Swal.fire({
        icon: "warning",
        title: "Invalid Format",
        text: "Amount can have at most 2 decimal places.",
        confirmButtonColor: "#F29E4C",
      });
      return;
    }

    try {
      setTopUpLoading(true);
      const res = await initiateWalletTopUp(
        {
          amount: num,
          redirectUrl: `${window.location.origin}/wallet-status`,
        },
        token
      );
      if (res?.success && res?.data?.paymentUrl) {
        const sessionData = {
          transactionId: res.data.transactionId || "",
          amount: res.data.amount ?? num,
          currency: res.data.currency || walletCurrency,
        };
        localStorage.setItem(
          WALLET_BML_STORAGE_KEY,
          JSON.stringify(sessionData)
        );
        sessionStorage.setItem(
          WALLET_BML_STORAGE_KEY,
          JSON.stringify(sessionData)
        );
        window.location.href = res.data.paymentUrl;
        return;
      }
      Swal.fire({
        icon: "error",
        title: "Top-Up Failed",
        text: res?.message || "Unable to initiate BML payment session.",
        confirmButtonColor: "#F29E4C",
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Top-Up Failed",
        text:
          err.response?.data?.message ||
          err.message ||
          "Unable to initiate wallet top-up.",
        confirmButtonColor: "#F29E4C",
      });
    } finally {
      setTopUpLoading(false);
    }
  };

  // Wishlist (Favorites) state
  const [wishlistItems, setWishlistItems] = useState([]);
  const [wishlistLoading, setWishlistLoading] = useState(false);
  const [togglingWishlistId, setTogglingWishlistId] = useState(null);

  // Booking History state
  const [bookings, setBookings] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingsError, setBookingsError] = useState("");
  const [bookingStatusFilter, setBookingStatusFilter] = useState("all");
  const [bookingPage, setBookingPage] = useState(1);
  const [bookingLimit, setBookingLimit] = useState(4);
  const [bookingPagination, setBookingPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    limit: 4,
  });

  // Activities Booking History state
  const [activityBookings, setActivityBookings] = useState([]);
  const [activityBookingsLoading, setActivityBookingsLoading] = useState(false);
  const [activityBookingsError, setActivityBookingsError] = useState("");
  const [activityStatusFilter, setActivityStatusFilter] = useState("");
  const [activityPage, setActivityPage] = useState(1);
  const [activityLimit, setActivityLimit] = useState(10);
  const [activityPagination, setActivityPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    limit: 10,
  });
  const [cancellingActivityId, setCancellingActivityId] = useState(null);

  // Notifications state (APIs #81 - #85)
  const [notifications, setNotifications] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState("");
  const [notificationPage, setNotificationPage] = useState(1);
  const [notificationLimit, setNotificationLimit] = useState(10);
  const [notificationPagination, setNotificationPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    limit: 10,
  });
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [actionNotificationId, setActionNotificationId] = useState(null);
  const [deletingAllNotifications, setDeletingAllNotifications] = useState(false);

  // Booking Details Modal state
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [bookingDetails, setBookingDetails] = useState(null);
  const [bookingDetailsLoading, setBookingDetailsLoading] = useState(false);
  const [bookingDetailsError, setBookingDetailsError] = useState("");

  // Report a Problem (List, Filters, Pagination & Add Report Modal) state
  const [reports, setReports] = useState([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportsError, setReportsError] = useState("");
  const [reportStatusFilter, setReportStatusFilter] = useState("all");
  const [reportSearchInput, setReportSearchInput] = useState("");
  const [reportSearch, setReportSearch] = useState("");
  const [reportPage, setReportPage] = useState(1);
  const [reportLimit, setReportLimit] = useState(4);
  const [reportPagination, setReportPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    limit: 4,
  });
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [issueTypes, setIssueTypes] = useState([]);
  const [guesthouseNames, setGuesthouseNames] = useState([]);
  const [reportMetaLoading, setReportMetaLoading] = useState(false);
  const [reportGuesthouseId, setReportGuesthouseId] = useState("");
  const [reportIssueType, setReportIssueType] = useState("");
  const [reportDescription, setReportDescription] = useState("");
  const [reportImageFile, setReportImageFile] = useState(null);
  const [reportImagePreview, setReportImagePreview] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportSubmitError, setReportSubmitError] = useState("");

  const syncUserToStorage = (userObj) => {
    if (!userObj) return;
    if (userObj.id) {
      localStorage.setItem("id", userObj.id);
      setCookie("id", userObj.id, 7);
    }
    if (userObj.name) {
      localStorage.setItem("name", userObj.name);
      setCookie("name", userObj.name, 7);
    }
    if (userObj.email) {
      localStorage.setItem("email", userObj.email);
      setCookie("email", userObj.email, 7);
    }
    if (userObj.profileImage) {
      localStorage.setItem("profileImage", userObj.profileImage);
      setCookie("profileImage", userObj.profileImage, 7);
    }
    saveUserCurrencyInfo(userObj);
    window.dispatchEvent(new Event("authChange"));
  };

  // Fetch logged-in user's profile
  const fetchMyProfile = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setProfileLoading(false);
      navigate(
        `/login?redirect=${encodeURIComponent(
          `${location.pathname}${location.search}`
        )}`
      );
      return;
    }

    try {
      setProfileLoading(true);
      const { data } = await axios.post(
        API_ENDPOINTS.PROFILE,
        {},
        {
          params: { lang },
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          }
        }
      );

      if (data?.success && data?.data) {
        const u = data.data;
        setFormData({
          name: u.name || "",
          email: u.email || "",
          phone: u.phone || "",
          countryCode: u.countryCode || u.country?.countryCode || "",
          address: u.address || "",
          role: u.role || "",
          status: u.status || ""
        });
        setAvatar(u.profileImage || "");
        syncUserToStorage(u);
      } else {
        throw new Error(data?.message || "Failed to fetch profile");
      }
    } catch (err) {
      console.error("Get Profile error:", err);
      Swal.fire({
        icon: "error",
        title: "Profile Error",
        text: err.response?.data?.message || err.message || "Unable to load profile details.",
        confirmButtonColor: "#F29E4C"
      });
    } finally {
      setProfileLoading(false);
    }
  }, [navigate, lang, location.pathname, location.search]);

  useEffect(() => {
    fetchMyProfile();
  }, [fetchMyProfile]);

  // Close country code dropdown on outside click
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

  // Fetch active countries list for country code selector
  useEffect(() => {
    let isCancelled = false;
    setCountriesLoading(true);
    axios
      .get(API_ENDPOINTS.COUNTRIES, {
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

  // Fetch logged-in customer's reviews list
  const fetchMyReviews = useCallback(async () => {
    const token = getToken();
    if (!token) return;

    try {
      setReviewsLoading(true);
      const { data } = await axios.post(
        API_ENDPOINTS.MY_REVIEWS,
        {},
        {
          params: { lang },
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          }
        }
      );

      if (data?.success) {
        const list = Array.isArray(data.data)
          ? data.data
          : Array.isArray(data.reviews)
          ? data.reviews
          : [];
        setMyReviews(list);
      } else {
        setMyReviews([]);
      }
    } catch (err) {
      console.error("Get My Reviews error:", err);
      setMyReviews([]);
    } finally {
      setReviewsLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    if (activeTab === "reviews" || activeTab === "history") {
      fetchMyReviews();
    }
  }, [activeTab, fetchMyReviews]);

  // Fetch logged-in customer's favorite guesthouses (Wishlist)
  const fetchWishlist = useCallback(async () => {
    const token = getToken();
    if (!token) return;

    try {
      setWishlistLoading(true);
      const { data } = await axios.post(
        API_ENDPOINTS.FAVORITES_LIST,
        {},
        {
          params: { lang },
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          }
        }
      );

      if (data?.success) {
        setWishlistItems(Array.isArray(data.data) ? data.data : []);
      } else {
        setWishlistItems([]);
      }
    } catch (err) {
      console.error("Get Favorites List error:", err);
      setWishlistItems([]);
    } finally {
      setWishlistLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    if (activeTab === "wishlist") {
      fetchWishlist();
    }
  }, [activeTab, fetchWishlist]);

  // Unheart from My Wishlist cards -> remove immediately from list
  const handleToggleWishlistItem = async (e, itemId) => {
    e.preventDefault();
    e.stopPropagation();

    const token = getToken();
    if (!token || !itemId || togglingWishlistId === itemId) return;

    try {
      setTogglingWishlistId(itemId);
      const res = await toggleFavoriteGuestHouse(itemId, token);
      if (!res?.success) return;

      const msgLower = (res?.message || "").toLowerCase();
      const isNowFav =
        res?.isFavorite ??
        res?.isFavorited ??
        res?.added ??
        res?.data?.isFavorite ??
        (msgLower.includes("removed")
          ? false
          : msgLower.includes("added")
          ? true
          : false);

      if (!isNowFav) {
        setWishlistItems((prev) =>
          prev.filter((item) => String(item.id || item._id) !== String(itemId))
        );
      }
    } catch (err) {
      console.error("Wishlist toggle error:", err);
    } finally {
      setTogglingWishlistId(null);
    }
  };

  // Navigate from a booking card directly to that guesthouse's detail page
  const handleNavigateToBookingGuesthouse = async (booking) => {
    const bookingId = booking.id || booking._id;
    let ghId =
      typeof booking.guesthouse === "string"
        ? booking.guesthouse
        : booking.guestHouseId ||
          booking.guesthouseId ||
          booking.guesthouse_id ||
          booking.guest_house_id ||
          booking.propertyId ||
          booking.guesthouse?._id ||
          booking.guesthouse?.id ||
          booking.guestHouse?._id ||
          booking.guestHouse?.id ||
          "";

    if (!ghId && bookingId) {
      const token = getToken();
      if (token) {
        try {
          const { data } = await axios.post(
            API_ENDPOINTS.BOOKING_DETAILS,
            { bookingId },
            {
              params: { lang },
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
            }
          );
          const d = data?.data;
          if (d) {
            ghId =
              typeof d.guesthouse === "string"
                ? d.guesthouse
                : d.guestHouseId ||
                  d.guesthouseId ||
                  d.guesthouse_id ||
                  d.guest_house_id ||
                  d.propertyId ||
                  d.guesthouse?._id ||
                  d.guesthouse?.id ||
                  d.guestHouse?._id ||
                  d.guestHouse?.id ||
                  "";
          }
        } catch {
          // Ignore and show unavailable alert below
        }
      }
    }

    if (ghId) {
      navigate(`/guesthouse-details?id=${ghId}`);
    } else {
      Swal.fire(
        "Unavailable",
        "Guesthouse information is no longer available for this booking.",
        "info"
      );
    }
  };

  // Fetch logged-in customer's bookings list
  const fetchBookings = useCallback(async (pageNum = 1, statusVal = "all", limitVal = 4) => {
    const token = getToken();
    if (!token) return;

    try {
      setBookingsLoading(true);
      setBookingsError("");
      const { data } = await axios.post(
        API_ENDPOINTS.BOOKINGS_LIST,
        {
          status: statusVal,
          page: pageNum,
          limit: limitVal,
        },
        {
          params: {
            page: pageNum,
            limit: limitVal,
            lang,
          },
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (data?.success) {
        const list = Array.isArray(data.data) ? data.data : [];
        const totalItems = Number(data.pagination?.totalItems ?? data.total ?? list.length);
        const limitNum = Number(data.pagination?.limit ?? data.limit ?? limitVal);
        const totalPages = Number(
          data.pagination?.totalPages ?? data.totalPages ?? (Math.ceil(totalItems / limitNum) || 1)
        );
        const currentPage = Number(data.pagination?.currentPage ?? data.page ?? pageNum);

        setBookings(list);
        setBookingPagination({
          currentPage,
          totalPages: Math.max(1, totalPages),
          totalItems,
          limit: limitNum,
        });
      } else {
        setBookings([]);
        setBookingsError(data?.message || "Failed to load booking history.");
      }
    } catch (err) {
      console.error("Get Customer Bookings error:", err);
      setBookings([]);
      setBookingsError(
        err.response?.data?.message || err.message || "Failed to load booking history."
      );
    } finally {
      setBookingsLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    if (activeTab === "history") {
      fetchBookings(bookingPage, bookingStatusFilter, bookingLimit);
    }
  }, [activeTab, bookingPage, bookingStatusFilter, bookingLimit, fetchBookings]);

  // Fetch logged-in customer's activity bookings list (API #62)
  const fetchActivityBookings = useCallback(
    async (pageNum = 1, statusVal = "", limitVal = 10) => {
      const token = getToken();
      if (!token) return;

      try {
        setActivityBookingsLoading(true);
        setActivityBookingsError("");
        const data = await getMyActivityBookings(
          {
            page: pageNum,
            limit: limitVal,
            status: statusVal,
          },
          token
        );

        if (data?.success) {
          const list = Array.isArray(data.data) ? data.data : [];
          const totalItems = Number(
            data.pagination?.total ?? data.pagination?.totalItems ?? data.total ?? list.length
          );
          const limitNum = Number(data.pagination?.limit ?? data.limit ?? limitVal);
          const totalPages = Number(
            data.pagination?.totalPages ??
              data.totalPages ??
              (Math.ceil(totalItems / limitNum) || 1)
          );
          const currentPage = Number(
            data.pagination?.page ?? data.pagination?.currentPage ?? data.page ?? pageNum
          );

          setActivityBookings(list);
          setActivityPagination({
            currentPage,
            totalPages: Math.max(1, totalPages),
            totalItems,
            limit: limitNum,
          });
        } else {
          setActivityBookings([]);
          setActivityBookingsError(
            data?.message || "Failed to load activity bookings."
          );
        }
      } catch (err) {
        console.error("Get Activity Bookings error:", err);
        setActivityBookings([]);
        setActivityBookingsError(
          err.response?.data?.message ||
            err.message ||
            "Failed to load activity bookings."
        );
      } finally {
        setActivityBookingsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (activeTab === "activity-bookings") {
      fetchActivityBookings(activityPage, activityStatusFilter, activityLimit);
    }
  }, [
    activeTab,
    activityPage,
    activityStatusFilter,
    activityLimit,
    fetchActivityBookings,
  ]);

  const handleCancelActivityBooking = async (e, bookingId) => {
    e.stopPropagation();
    const token = getToken();
    if (!token || !bookingId || cancellingActivityId) return;

    const result = await Swal.fire({
      title: "Cancel Activity Booking?",
      input: "text",
      inputLabel: "Reason for cancellation",
      inputPlaceholder: "e.g., Change of plans",
      inputValue: "Change of plans",
      showCancelButton: true,
      confirmButtonText: "Yes, Cancel Booking",
      confirmButtonColor: "#dc2626",
      cancelButtonText: "Keep Booking",
      inputValidator: (value) => {
        if (!value || !value.trim()) {
          return "Please enter a cancellation reason.";
        }
        return null;
      },
    });

    if (!result.isConfirmed) return;

    try {
      setCancellingActivityId(bookingId);
      const res = await cancelMyActivityBooking(
        { bookingId, reason: result.value.trim() },
        token
      );
      if (res?.success) {
        Swal.fire({
          icon: "success",
          title: "Booking Cancelled",
          text: res.message || "Your activity booking has been cancelled.",
          confirmButtonColor: "#F29E4C",
        });
        fetchActivityBookings(activityPage, activityStatusFilter, activityLimit);
      } else {
        Swal.fire({
          icon: "error",
          title: "Cancellation Failed",
          text: res?.message || "Unable to cancel this booking.",
          confirmButtonColor: "#F29E4C",
        });
      }
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Cancellation Failed",
        text:
          err.response?.data?.message ||
          err.message ||
          "Unable to cancel this booking.",
        confirmButtonColor: "#F29E4C",
      });
    } finally {
      setCancellingActivityId(null);
    }
  };

  const resolveActivityImage = (imgPath) => {
    if (!imgPath) return "assets/images/aboutsImg/milaidhoo-maldives.jpg";
    if (imgPath.startsWith("http://") || imgPath.startsWith("https://")) {
      return imgPath;
    }
    const cleanBase = API_BASE_URL.replace(/\/$/, "");
    const cleanPath = imgPath.startsWith("/") ? imgPath : `/${imgPath}`;
    return `${cleanBase}${cleanPath}`;
  };

  // Fetch unread notification count for sidebar badge (API #85)
  const fetchUnreadNotificationCount = useCallback(async (force = false) => {
    const token = getToken();
    if (!token) return;
    try {
      const res = await getNotificationNewCount(token, force);
      if (res?.success) {
        setUnreadNotificationsCount(Number(res.unreadCount ?? 0));
      }
    } catch {
      // Ignore badge count error
    }
  }, []);

  useEffect(() => {
    fetchUnreadNotificationCount(false);
  }, [fetchUnreadNotificationCount]);

  // Fetch paginated customer notifications (API #81)
  const fetchNotificationsList = useCallback(
    async (pageNum = 1, limitVal = 10) => {
      const token = getToken();
      if (!token) return;

      try {
        setNotificationsLoading(true);
        setNotificationsError("");
        const res = await getCustomerNotifications(
          { page: pageNum, limit: limitVal },
          token
        );

        if (res?.success) {
          const list = Array.isArray(res.data) ? res.data : [];
          const totalItems = Number(res.total ?? res.count ?? list.length);
          const limitNum = Number(res.limit ?? limitVal);
          const totalPages = Number(
            res.totalPages ?? (Math.ceil(totalItems / limitNum) || 1)
          );
          const currentPage = Number(res.page ?? pageNum);

          setNotifications(list);
          if (res.unreadCount !== undefined) {
            setUnreadNotificationsCount(Number(res.unreadCount));
          }
          setNotificationPagination({
            currentPage,
            totalPages: Math.max(1, totalPages),
            totalItems,
            limit: limitNum,
          });
        } else {
          setNotifications([]);
          setNotificationsError(
            res?.message || "Failed to load notifications."
          );
        }
      } catch (err) {
        console.error("Get Notifications error:", err);
        setNotifications([]);
        setNotificationsError(
          err.response?.data?.message ||
            err.message ||
            "Failed to load notifications."
        );
      } finally {
        setNotificationsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (activeTab === "notifications") {
      fetchNotificationsList(notificationPage, notificationLimit);
    }
  }, [activeTab, notificationPage, notificationLimit, fetchNotificationsList]);

  const handleMarkNotificationRead = async (notificationId) => {
    const token = getToken();
    if (!token || !notificationId || actionNotificationId) return;

    try {
      setActionNotificationId(notificationId);
      const res = await markNotificationAsRead(notificationId, token);
      if (res?.success) {
        setNotifications((prev) =>
          prev.map((n) =>
            (n.id || n._id) === notificationId ? { ...n, isRead: true } : n
          )
        );
        setUnreadNotificationsCount((prev) => Math.max(0, prev - 1));
        window.dispatchEvent(new Event("notificationsChange"));
      }
    } catch (err) {
      console.error("Mark notification read error:", err);
    } finally {
      setActionNotificationId(null);
    }
  };

  const handleDeleteSingleNotification = async (e, notificationId) => {
    e.stopPropagation();
    const token = getToken();
    if (!token || !notificationId || actionNotificationId) return;

    try {
      setActionNotificationId(notificationId);
      const res = await deleteNotification(notificationId, token);
      if (res?.success) {
        const target = notifications.find(
          (n) => (n.id || n._id) === notificationId
        );
        if (target && !target.isRead) {
          setUnreadNotificationsCount((prev) => Math.max(0, prev - 1));
        }
        window.dispatchEvent(new Event("notificationsChange"));
        fetchNotificationsList(notificationPage, notificationLimit);
      } else {
        Swal.fire({
          icon: "error",
          title: "Delete Failed",
          text: res?.message || "Unable to delete notification.",
          confirmButtonColor: "#F29E4C",
        });
      }
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Delete Failed",
        text:
          err.response?.data?.message ||
          err.message ||
          "Unable to delete notification.",
        confirmButtonColor: "#F29E4C",
      });
    } finally {
      setActionNotificationId(null);
    }
  };

  const handleDeleteAllNotifications = async () => {
    const token = getToken();
    if (!token || deletingAllNotifications || notifications.length === 0) return;

    const confirmRes = await Swal.fire({
      title: "Clear All Notifications?",
      text: "This will permanently delete all your notifications.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      confirmButtonText: "Yes, Delete All",
      cancelButtonText: "Cancel",
    });

    if (!confirmRes.isConfirmed) return;

    try {
      setDeletingAllNotifications(true);
      const res = await deleteAllNotifications(token);
      if (res?.success) {
        setNotifications([]);
        setUnreadNotificationsCount(0);
        setNotificationPagination({
          currentPage: 1,
          totalPages: 1,
          totalItems: 0,
          limit: notificationLimit,
        });
        setNotificationPage(1);
        window.dispatchEvent(new Event("notificationsChange"));
        Swal.fire({
          icon: "success",
          title: "Cleared",
          text: res.message || "All notifications deleted successfully.",
          confirmButtonColor: "#F29E4C",
        });
      }
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Error",
        text:
          err.response?.data?.message ||
          err.message ||
          "Unable to delete notifications.",
        confirmButtonColor: "#F29E4C",
      });
    } finally {
      setDeletingAllNotifications(false);
    }
  };

  const getNotificationIconClass = (type = "") => {
    const tLower = String(type).toLowerCase();
    if (tLower.includes("booking")) return "fa-calendar-check";
    if (tLower.includes("payment") || tLower.includes("wallet")) return "fa-credit-card";
    if (tLower.includes("promo") || tLower.includes("offer")) return "fa-tag";
    return "fa-bell";
  };

  // Fetch logged-in customer's submitted reports with status filter, search & pagination
  const fetchMyReports = useCallback(
    async (pageNum = 1, statusVal = "all", searchVal = "", limitVal = 4) => {
      const token = getToken();
      if (!token) return;

      try {
        setReportsLoading(true);
        setReportsError("");
        const data = await getMyReports(
          {
            status: statusVal,
            search: searchVal,
            page: pageNum,
            limit: limitVal,
          },
          token
        );

        if (data?.success) {
          const list = Array.isArray(data.data) ? data.data : [];
          const totalItems = Number(data.pagination?.totalItems ?? data.total ?? list.length);
          const limitNum = Number(data.pagination?.limit ?? data.limit ?? limitVal);
          const totalPages = Number(
            data.pagination?.totalPages ?? data.totalPages ?? (Math.ceil(totalItems / limitNum) || 1)
          );
          const currentPage = Number(data.pagination?.currentPage ?? data.page ?? pageNum);

          setReports(list);
          setReportPagination({
            currentPage,
            totalPages: Math.max(1, totalPages),
            totalItems,
            limit: limitNum,
          });
        } else {
          setReports([]);
          setReportsError(data?.message || "");
        }
      } catch (err) {
        console.error("Get Reports List error:", err);
        setReports([]);
        setReportsError(err.response?.data?.message || err.message || "");
      } finally {
        setReportsLoading(false);
      }
    },
    []
  );

  // Debounce report search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setReportSearch((prev) => {
        const trimmed = reportSearchInput.trim();
        if (prev !== trimmed) {
          setReportPage(1);
        }
        return trimmed;
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [reportSearchInput]);

  useEffect(() => {
    if (activeTab === "report") {
      fetchMyReports(reportPage, reportStatusFilter, reportSearch, reportLimit);
    }
  }, [activeTab, reportPage, reportStatusFilter, reportSearch, reportLimit, fetchMyReports]);

  const getReportStatusBadgeClass = (status = "") => {
    const s = status.toLowerCase();
    if (s === "resolved") return "bg-success-subtle text-success border border-success-subtle";
    if (s === "in progress") return "bg-primary-subtle text-primary border border-primary-subtle";
    if (s === "rejected") return "bg-danger-subtle text-danger border border-danger-subtle";
    return "bg-warning-subtle text-warning border border-warning-subtle";
  };

  const handleOpenReportModal = async () => {
    const token = getToken();
    if (!token) return;

    setReportGuesthouseId("");
    setReportIssueType("");
    setReportDescription("");
    setReportImageFile(null);
    setReportImagePreview("");
    setReportSubmitError("");
    setIsReportModalOpen(true);

    if (issueTypes.length === 0 || guesthouseNames.length === 0) {
      try {
        setReportMetaLoading(true);
        const [typesRes, namesRes] = await Promise.all([
          issueTypes.length === 0 ? getReportIssueTypes(token) : Promise.resolve(null),
          guesthouseNames.length === 0 ? getGuesthouseNames(token) : Promise.resolve(null),
        ]);

        if (typesRes?.success && Array.isArray(typesRes.data)) {
          setIssueTypes(typesRes.data);
        }
        if (namesRes?.success && Array.isArray(namesRes.data)) {
          setGuesthouseNames(namesRes.data);
        }
      } catch (err) {
        setReportSubmitError(err.response?.data?.message || err.message || "");
      } finally {
        setReportMetaLoading(false);
      }
    }
  };

  const handleReportImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReportImageFile(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setReportImagePreview(typeof reader.result === "string" ? reader.result : "");
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    const token = getToken();
    if (!token) return;

    try {
      setReportSubmitting(true);
      setReportSubmitError("");
      const formData = new FormData();
      formData.append("guesthouse", reportGuesthouseId);
      formData.append("issueType", reportIssueType);
      formData.append("description", reportDescription.trim());
      if (reportImageFile) {
        formData.append("issueImage", reportImageFile);
      }

      const res = await submitReport(formData, token);
      if (res?.success) {
        setIsReportModalOpen(false);
        setReportImageFile(null);
        setReportImagePreview("");
        Swal.fire({
          icon: "success",
          title: "Report Submitted",
          text: res?.message || "",
          confirmButtonColor: "#F29E4C",
        });
        setReportPage(1);
        fetchMyReports(1, reportStatusFilter, reportSearch, reportLimit);
      } else {
        setReportSubmitError(res?.message || "");
      }
    } catch (err) {
      setReportSubmitError(err.response?.data?.message || err.message || "");
    } finally {
      setReportSubmitting(false);
    }
  };

  // Fetch full details for a single booking when eye icon is clicked
  const handleViewBookingDetails = async (bookingId) => {
    if (!bookingId) return;
    const token = getToken();
    if (!token) return;

    setIsBookingModalOpen(true);
    setBookingDetails(null);
    setBookingDetailsError("");
    setBookingDetailsLoading(true);

    try {
      const { data } = await axios.post(
        API_ENDPOINTS.BOOKING_DETAILS,
        { bookingId },
        {
          params: { lang },
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (data?.success && data?.data) {
        setBookingDetails(data.data);
      } else {
        setBookingDetailsError(data?.message || "Booking details not found.");
      }
    } catch (err) {
      console.error("Get Booking Details error:", err);
      setBookingDetailsError(
        err.response?.data?.message || err.message || "Failed to fetch booking details."
      );
    } finally {
      setBookingDetailsLoading(false);
    }
  };

  const getBookingBadgeClass = (statusText = "") => {
    const val = String(statusText).toLowerCase();
    if (val === "confirmed" || val === "completed" || val === "paid") return "bg-success";
    if (val === "pending") return "bg-warning text-dark";
    if (val === "cancelled") return "bg-danger";
    if (val === "refunded") return "bg-info text-dark";
    return "bg-secondary";
  };

  const getVisiblePageNumbers = (current, total) => {
    if (total <= 5) {
      return Array.from({ length: total }, (_, idx) => idx + 1);
    }
    const pages = new Set([1, total, current, current - 1, current + 1]);
    return Array.from(pages)
      .filter((p) => p >= 1 && p <= total)
      .sort((a, b) => a - b);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswords((prev) => ({ ...prev, [name]: value }));
  };

  // Upload new profile image immediately and sync header
  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ["image/jpeg", "image/png", "image/webp", "image/jpg"];
    if (!validTypes.includes(file.type)) {
      Swal.fire("Invalid File", "Please upload a JPG, PNG, or WEBP image.", "warning");
      return;
    }

    const token = getToken();
    if (!token) {
      navigate("/login");
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setAvatar(previewUrl);

    try {
      setUploadingImage(true);
      const formPayload = new FormData();
      formPayload.append("profileImage", file);

      const { data } = await axios.post(API_ENDPOINTS.UPDATE_PROFILE, formPayload, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data"
        }
      });

      if (!data?.success) {
        throw new Error(data?.message || "Failed to update profile picture");
      }

      const updatedUser = data?.data || data?.user;
      const newImageUrl = updatedUser?.profileImage || previewUrl;
      setAvatar(newImageUrl);
      syncUserToStorage({
        ...(updatedUser || {}),
        name: updatedUser?.name || formData.name,
        profileImage: newImageUrl
      });

      Swal.fire({
        icon: "success",
        title: "Photo Updated",
        text: data?.message || "Your profile picture has been updated!",
        timer: 2000,
        showConfirmButton: false
      });
    } catch (err) {
      console.error("Image update error:", err);
      Swal.fire({
        icon: "error",
        title: "Upload Failed",
        text: err.response?.data?.message || err.message || "Could not update profile photo.",
        confirmButtonColor: "#F29E4C"
      });
      fetchMyProfile();
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  // Update profile details and sync header
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const trimmedName = formData.name.trim();
    const trimmedEmail = formData.email.trim();
    const cleanPhone = formData.phone.replace(/\D/g, "");
    const trimmedAddress = formData.address.trim();

    if (!/^[A-Za-z\s]{4,}$/.test(trimmedName)) {
      Swal.fire(
        "Validation Error",
        "Name must be at least 4 characters and contain alphabets and spaces only.",
        "warning"
      );
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      Swal.fire("Validation Error", "Please enter a valid email address.", "warning");
      return;
    }

    if (cleanPhone.length < 7 || cleanPhone.length > 15) {
      Swal.fire("Validation Error", "Please enter a valid phone number.", "warning");
      return;
    }

    const token = getToken();
    if (!token) {
      navigate("/login");
      return;
    }

    try {
      setSavingProfile(true);
      const formPayload = new FormData();
      formPayload.append("name", trimmedName);
      formPayload.append("email", trimmedEmail);
      formPayload.append("phone", cleanPhone);
      if (formData.countryCode) {
        formPayload.append("countryCode", formData.countryCode);
      }
      formPayload.append("address", trimmedAddress);

      const { data } = await axios.post(API_ENDPOINTS.UPDATE_PROFILE, formPayload, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data"
        }
      });

      if (!data?.success) {
        throw new Error(data?.message || "Failed to update profile");
      }

      const updated = data?.data || data?.user || {};
      const nextName = updated.name || trimmedName;
      const nextEmail = updated.email || trimmedEmail;
      const nextPhone = updated.phone || cleanPhone;
      const nextCountryCode = updated.countryCode ?? formData.countryCode;
      const nextAddress = updated.address ?? trimmedAddress;
      const nextImage = updated.profileImage || avatar;

      setFormData((prev) => ({
        ...prev,
        name: nextName,
        email: nextEmail,
        phone: nextPhone,
        countryCode: nextCountryCode,
        address: nextAddress
      }));
      if (nextImage) setAvatar(nextImage);

      syncUserToStorage({
        id: updated.id,
        name: nextName,
        email: nextEmail,
        countryCode: nextCountryCode,
        isLocal: updated.isLocal,
        currency: updated.currency,
        profileImage: nextImage
      });

      Swal.fire({
        icon: "success",
        title: "Profile Updated",
        text: data?.message || "Your personal details have been updated!",
        confirmButtonColor: "#F29E4C"
      });
    } catch (err) {
      console.error("Update Profile error:", err);
      Swal.fire({
        icon: "error",
        title: "Update Failed",
        text: err.response?.data?.message || err.message || "Unable to update profile.",
        confirmButtonColor: "#F29E4C"
      });
    } finally {
      setSavingProfile(false);
    }
  };

  // Change password API
  const handleSavePassword = async (e) => {
    e.preventDefault();

    if (!passwords.oldPassword) {
      Swal.fire("Required", "Please enter your current password.", "warning");
      return;
    }

    if (!passwords.newPassword || passwords.newPassword.length < 6) {
      Swal.fire("Validation Error", "New Password must be at least 6 characters.", "warning");
      return;
    }

    if (passwords.newPassword !== passwords.confirmPassword) {
      Swal.fire({
        icon: "error",
        title: "Password Mismatch",
        text: "New Password and Confirm Password do not match.",
        confirmButtonColor: "#F29E4C"
      });
      return;
    }

    const token = getToken();
    if (!token) {
      navigate("/login");
      return;
    }

    try {
      setSavingPassword(true);
      const { data } = await axios.post(
        API_ENDPOINTS.CHANGE_PASSWORD,
        {
          oldPassword: passwords.oldPassword,
          newPassword: passwords.newPassword,
          confirmPassword: passwords.confirmPassword
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          }
        }
      );

      if (!data?.success) {
        throw new Error(data?.message || "Password change failed");
      }

      Swal.fire({
        icon: "success",
        title: "Password Changed",
        text: data?.message || "Your password has been successfully updated!",
        confirmButtonColor: "#F29E4C"
      });
      setPasswords({ oldPassword: "", newPassword: "", confirmPassword: "" });
    } catch (err) {
      console.error("Change Password error:", err);
      Swal.fire({
        icon: "error",
        title: "Update Failed",
        text: err.response?.data?.message || err.message || "Unable to change password.",
        confirmButtonColor: "#F29E4C"
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSignOut = () => {
    Swal.fire({
      title: "Sign Out",
      text: "Are you sure you want to sign out?",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#F29E4C",
      cancelButtonColor: "#94a3b8",
      confirmButtonText: "Yes, Sign Out"
    }).then((result) => {
      if (result.isConfirmed) {
        removeCookie("token");
        removeCookie("name");
        removeCookie("id");
        removeCookie("email");
        removeCookie("role");
        removeCookie("user");
        removeCookie("profileImage");
        clearUserCurrencyInfo();
        localStorage.removeItem("token");
        localStorage.removeItem("name");
        localStorage.removeItem("id");
        localStorage.removeItem("email");
        localStorage.removeItem("profileImage");
        window.dispatchEvent(new Event("authChange"));
        navigate("/login");
      }
    });
  };

  // Open Rate Us Modal for a specific booking (resolves guesthouseId from booking details if omitted in list)
  const handleOpenBookingRateModal = async (booking, isAlreadyRated = false) => {
    if (isAlreadyRated) return;
    const bookingId = booking.id || booking._id;
    let guesthouseId =
      typeof booking.guesthouse === "string"
        ? booking.guesthouse
        : booking.guestHouseId ||
          booking.guesthouseId ||
          booking.guesthouse_id ||
          booking.guest_house_id ||
          booking.propertyId ||
          booking.guesthouse?._id ||
          booking.guesthouse?.id ||
          booking.guestHouse?._id ||
          booking.guestHouse?.id ||
          "";
    let ghName = booking.guestHouseName || booking.guesthouse?.name || "Guesthouse";
    let ghImg = booking.guestHouseImg || "";

    if (!guesthouseId && bookingId) {
      const token = getToken();
      if (token) {
        try {
          const { data } = await axios.post(
            API_ENDPOINTS.BOOKING_DETAILS,
            { bookingId },
            {
              params: { lang },
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
            }
          );
          const d = data?.data;
          if (d) {
            guesthouseId =
              typeof d.guesthouse === "string"
                ? d.guesthouse
                : d.guestHouseId ||
                  d.guesthouseId ||
                  d.guesthouse_id ||
                  d.guest_house_id ||
                  d.propertyId ||
                  d.guesthouse?._id ||
                  d.guesthouse?.id ||
                  d.guestHouse?._id ||
                  d.guestHouse?.id ||
                  "";
            ghName = d.guestHouseName || d.guesthouse?.name || ghName;
            ghImg = d.guestHouseImg || ghImg;
          }
        } catch {
          // Fall through to unavailable alert below
        }
      }
    }

    if (!guesthouseId) {
      Swal.fire(
        "Unavailable",
        "Guesthouse information is no longer available for this booking.",
        "info"
      );
      return;
    }

    setSelectedBookingForReview({
      bookingId,
      guesthouseId,
      name: ghName,
      image: ghImg,
      checkIn: booking.checkIn || "",
      checkOut: booking.checkOut || "",
    });
    setReviewRating(5);
    setReviewComment("");
    setIsReviewModalOpen(true);
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();

    if (!selectedBookingForReview?.guesthouseId) {
      Swal.fire("Error", "Guesthouse information is missing for this booking.", "error");
      return;
    }

    if (!reviewRating || reviewRating < 1 || reviewRating > 5) {
      Swal.fire("Select Rating", "Please choose a star rating between 1 and 5.", "warning");
      return;
    }

    if (!reviewComment.trim()) {
      Swal.fire("Write Review", "Please enter your review comment.", "warning");
      return;
    }

    const token = getToken();
    if (!token) {
      navigate("/login");
      return;
    }

    try {
      setSubmittingReview(true);
      const { data } = await axios.post(
        API_ENDPOINTS.ADD_REVIEW,
        {
          guestHouseId: selectedBookingForReview.guesthouseId,
          rating: Number(reviewRating),
          comment: reviewComment.trim(),
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (!data?.success) {
        throw new Error(data?.message || "Failed to submit review");
      }

      if (selectedBookingForReview.bookingId) {
        setRatedBookingIds((prev) => {
          const next = { ...prev, [selectedBookingForReview.bookingId]: true };
          localStorage.setItem("rated_booking_ids", JSON.stringify(next));
          return next;
        });
      }
      setIsReviewModalOpen(false);
      await fetchMyReviews();
      fetchBookings(bookingPage, bookingStatusFilter, bookingLimit);
      Swal.fire({
        icon: "success",
        title: "Review Submitted",
        text: data?.message || "Thank you for sharing your review!",
        confirmButtonColor: "#F29E4C",
      });
    } catch (err) {
      console.error("Add Review error:", err);
      const errMsg = err.response?.data?.message || err.message || "Could not submit your review.";
      if (errMsg.toLowerCase().includes("already") && selectedBookingForReview?.bookingId) {
        setRatedBookingIds((prev) => {
          const next = { ...prev, [selectedBookingForReview.bookingId]: true };
          localStorage.setItem("rated_booking_ids", JSON.stringify(next));
          return next;
        });
        setIsReviewModalOpen(false);
      }
      Swal.fire({
        icon: "error",
        title: "Review Failed",
        text: errMsg,
        confirmButtonColor: "#F29E4C",
      });
    } finally {
      setSubmittingReview(false);
    }
  };

  const fallbackAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(
    formData.name || "User"
  )}&background=20b2aa&color=fff`;

  return (
    <>
      <Header />

      {/* Breadcrumbs Section */}
      <section className="breadcrumbs-main-info-area">
        <div className="container">
          <div className="row">
            <div className="col-xl-12 col-lg-12 col-md-12">
              <div className="breadcrumbs-main-content">
                <h2>{t("myAccount")}</h2>
                <ul>
                  <li>
                    <Link to="/">{t("navHome")}</Link>
                  </li>
                  <li>
                    <i className="fas fa-angle-right" />
                  </li>
                  <li>{t("myAccount")}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Account Page Content */}
      <section className="my-account-section">
        <div className="container">
          <div className="row">
            {/* Left Column: Profile Summary & Sidebar Navigation */}
            <div className="col-xl-3 col-lg-4 col-md-12 mb-4">
              <div className="profile-sidebar-card">
                {/* Profile Overview */}
                <div className="profile-user-header">
                  <div className="profile-avatar-container">
                    <img
                      src={avatar || fallbackAvatar}
                      alt={formData.name || "User"}
                      className="profile-avatar-img"
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = fallbackAvatar;
                      }}
                    />
                    <label
                      htmlFor="profile-photo-input"
                      className="profile-avatar-add-btn"
                      title="Upload new photo"
                    >
                      <i className={`fa-solid ${uploadingImage ? "fa-spinner fa-spin" : "fa-camera"}`} />{" "}
                      {uploadingImage ? "..." : t("addPhoto")}
                    </label>
                    <input
                      type="file"
                      id="profile-photo-input"
                      ref={fileInputRef}
                      style={{ display: "none" }}
                      accept="image/jpeg,image/png,image/webp,image/jpg"
                      onChange={handleImageChange}
                      disabled={uploadingImage}
                    />
                  </div>
                  <h4 className="profile-user-name">{formData.name || "User"}</h4>
                </div>

                {/* Sidebar Navigation */}
                <ul className="profile-nav-menu">
                  <li className="profile-nav-item">
                    <button
                      type="button"
                      className={`profile-nav-btn ${activeTab === "profile" ? "active" : ""}`}
                      onClick={() => setActiveTab("profile")}
                    >
                      <span className="profile-nav-icon">
                        <i className="fa-solid fa-user" />
                      </span>
                      {t("myProfile")}
                    </button>
                  </li>

                  <li className="profile-nav-item">
                    <button
                      type="button"
                      className={`profile-nav-btn ${activeTab === "wishlist" ? "active" : ""}`}
                      onClick={() => setActiveTab("wishlist")}
                    >
                      <span className="profile-nav-icon">
                        <i className="fa-solid fa-heart" />
                      </span>
                      {t("wishlist")}
                    </button>
                  </li>

                  <li className="profile-nav-item">
                    <button
                      type="button"
                      className={`profile-nav-btn ${activeTab === "wallet" ? "active" : ""}`}
                      onClick={() => setActiveTab("wallet")}
                    >
                      <span className="profile-nav-icon">
                        <i className="fa-solid fa-wallet" />
                      </span>
                      {t("wallet")}
                    </button>
                  </li>

                  <li className="profile-nav-item">
                    <button
                      type="button"
                      className={`profile-nav-btn ${activeTab === "reviews" ? "active" : ""}`}
                      onClick={() => setActiveTab("reviews")}
                    >
                      <span className="profile-nav-icon">
                        <i className="fa-solid fa-comments" />
                      </span>
                      {t("reviews")}
                    </button>
                  </li>

                  <li className="profile-nav-item">
                    <button
                      type="button"
                      className={`profile-nav-btn d-flex align-items-center justify-content-between ${
                        activeTab === "notifications" ? "active" : ""
                      }`}
                      onClick={() => setActiveTab("notifications")}
                    >
                      <span className="d-flex align-items-center">
                        <span className="profile-nav-icon">
                          <i className="fa-solid fa-bell" />
                        </span>
                        {t("notification")}
                      </span>
                      {unreadNotificationsCount > 0 && (
                        <span
                          className="badge rounded-pill ms-2"
                          style={{
                            backgroundColor: "#F29E4C",
                            color: "#fff",
                            fontSize: "11px",
                            padding: "4px 8px",
                          }}
                        >
                          {unreadNotificationsCount > 99
                            ? "99+"
                            : unreadNotificationsCount}
                        </span>
                      )}
                    </button>
                  </li>

                  <li className="profile-nav-item">
                    <button
                      type="button"
                      className={`profile-nav-btn ${activeTab === "history" ? "active" : ""}`}
                      onClick={() => setActiveTab("history")}
                    >
                      <span className="profile-nav-icon">
                        <i className="fa-solid fa-briefcase" />
                      </span>
                      {t("bookingHistory")}
                    </button>
                  </li>

                  <li className="profile-nav-item">
                    <button
                      type="button"
                      className={`profile-nav-btn ${
                        activeTab === "activity-bookings" ? "active" : ""
                      }`}
                      onClick={() => setActiveTab("activity-bookings")}
                    >
                      <span className="profile-nav-icon">
                        <i className="fa-solid fa-compass" />
                      </span>
                      {t("activityBookingsTitle")}
                    </button>
                  </li>

                  <li className="profile-nav-item">
                    <button
                      type="button"
                      className={`profile-nav-btn ${activeTab === "password" ? "active" : ""}`}
                      onClick={() => setActiveTab("password")}
                    >
                      <span className="profile-nav-icon">
                        <i className="fa-solid fa-lock" />
                      </span>
                      {t("changePassword")}
                    </button>
                  </li>

                  <li className="profile-nav-item">
                    <button
                      type="button"
                      className={`profile-nav-btn ${activeTab === "report" ? "active" : ""}`}
                      onClick={() => setActiveTab("report")}
                    >
                      <span className="profile-nav-icon">
                        <i className="fa-solid fa-shield-halved" />
                      </span>
                      {t("reportProblem")}
                    </button>
                  </li>

                  <li className="profile-nav-item">
                    <button
                      type="button"
                      className="profile-nav-btn signout-nav-btn"
                      onClick={handleSignOut}
                    >
                      <span className="profile-nav-icon">
                        <i className="fa-solid fa-power-off" />
                      </span>
                      {t("signOut")}
                    </button>
                  </li>
                </ul>
              </div>
            </div>

            {/* Right Column: Dynamic Tab Content */}
            <div className="col-xl-9 col-lg-8 col-md-12">
              <div className="profile-content-card">
                {/* TAB 1: Personal Details (API Fields Only) */}
                {activeTab === "profile" && (
                  <>
                    <div className="profile-details-header-row">
                      <h3 className="profile-card-title mb-0 border-0 pb-0">{t("personalDetails")}</h3>
                      {(formData.role || formData.status) && (
                        <div className="profile-meta-chips">
                          {formData.role && (
                            <span className="profile-meta-chip role">
                              <i className="fa-solid fa-user-shield" />
                              <span className="text-capitalize">{formData.role}</span>
                            </span>
                          )}
                          {formData.status && (
                            <span
                              className={`profile-meta-chip ${
                                formData.status.toLowerCase() === "active"
                                  ? "status-active"
                                  : "status-inactive"
                              }`}
                            >
                              <span className="chip-status-dot" />
                              <span className="text-capitalize">{formData.status}</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    {profileLoading ? (
                      <div className="text-center py-5">
                        <div className="spinner-border text-warning mb-2" role="status">
                          <span className="visually-hidden">Loading...</span>
                        </div>
                        <p className="text-muted mb-0">Loading profile details...</p>
                      </div>
                    ) : (
                      <form onSubmit={handleSaveProfile}>
                        <div className="row">
                          <div className="col-md-6 profile-form-group">
                            <label className="profile-form-label">{t("fullName")}</label>
                            <input
                              type="text"
                              name="name"
                              className="profile-form-control"
                              placeholder="Enter full name (min 4 letters)"
                              value={formData.name}
                              onChange={handleChange}
                              required
                            />
                          </div>

                          <div className="col-md-6 profile-form-group">
                            <label className="profile-form-label">{t("emailAddress")}</label>
                            <input
                              type="email"
                              name="email"
                              className="profile-form-control"
                              placeholder="Email Address"
                              value={formData.email}
                              onChange={handleChange}
                              required
                            />
                          </div>
                        </div>

                        <div className="row">
                          <div className="col-md-6 profile-form-group">
                            <label className="profile-form-label">{t("phoneNumber")}</label>
                            <div className="d-flex align-items-center gap-2">
                              <div
                                className="position-relative flex-shrink-0"
                                ref={countryDropdownRef}
                              >
                                <button
                                  type="button"
                                  aria-label="Select country code"
                                  aria-expanded={isCountryOpen}
                                  className="profile-form-control d-flex align-items-center justify-content-between gap-2"
                                  style={{
                                    width: "145px",
                                    backgroundColor: "#f8fafc",
                                    color: formData.countryCode ? "#1e293b" : "#64748b",
                                    fontWeight: 600,
                                    cursor: "pointer",
                                  }}
                                  onClick={() => setIsCountryOpen((prev) => !prev)}
                                >
                                  <span className="text-truncate">
                                    {formData.countryCode || "Country Code"}
                                  </span>
                                  <i
                                    className="fa-solid fa-chevron-down small text-muted"
                                    style={{
                                      fontSize: "11px",
                                      transition: "transform 0.2s ease",
                                      transform: isCountryOpen
                                        ? "rotate(180deg)"
                                        : "rotate(0deg)",
                                    }}
                                  />
                                </button>

                                {isCountryOpen && (
                                  <div
                                    className="position-absolute start-0 mt-1 bg-white border rounded-3 shadow-lg p-2"
                                    style={{ zIndex: 1050, width: "290px" }}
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
                                      ) : countries.filter((c) => c.countryCode).length ===
                                        0 ? (
                                        <div className="text-center text-muted small py-3">
                                          No countries found
                                        </div>
                                      ) : (
                                        countries
                                          .filter((c) => c.countryCode)
                                          .map((c) => {
                                            const cId =
                                              c.id ||
                                              c._id ||
                                              `${c.name}-${c.countryCode}`;
                                            const isSelected =
                                              formData.countryCode === c.countryCode;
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
                                                onClick={() => {
                                                  setFormData((prev) => ({
                                                    ...prev,
                                                    countryCode: c.countryCode,
                                                  }));
                                                  setIsCountryOpen(false);
                                                  setCountrySearchInput("");
                                                }}
                                              >
                                                <span className="text-truncate me-2">
                                                  {c.name}
                                                </span>
                                                <span className="small text-muted flex-shrink-0">
                                                  {c.countryCode}
                                                </span>
                                              </button>
                                            );
                                          })
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>

                              <input
                                type="tel"
                                name="phone"
                                maxLength={15}
                                className="profile-form-control"
                                placeholder="Phone number"
                                value={formData.phone}
                                onChange={handleChange}
                                required
                              />
                            </div>
                          </div>

                          <div className="col-md-6 profile-form-group">
                            <label className="profile-form-label">{t("cityAddress")}</label>
                            <input
                              type="text"
                              name="address"
                              className="profile-form-control"
                              placeholder="Add your address"
                              value={formData.address}
                              onChange={handleChange}
                            />
                          </div>
                        </div>

                        <div className="profile-save-btn-wrapper">
                          <button
                            type="submit"
                            className="btn-profile-save"
                            disabled={savingProfile}
                          >
                            {savingProfile ? t("saving") : t("save")}
                          </button>
                        </div>
                      </form>
                    )}
                  </>
                )}

                {/* TAB 2: Wallet (Dynamic - API #109 & #110) */}
                {activeTab === "wallet" && (
                  <>
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
                      <h3 className="profile-card-title mb-0">
                        {t("wallet", "My Wallet")}
                      </h3>
                      <button
                        type="button"
                        className="btn rounded-pill px-4 py-2 fw-semibold text-white"
                        style={{
                          background: showTopUpBox ? "#475569" : "#F29E4C",
                          fontSize: "14px",
                        }}
                        onClick={() => setShowTopUpBox((prev) => !prev)}
                      >
                        <i
                          className={`fa-solid ${
                            showTopUpBox ? "fa-xmark" : "fa-plus"
                          } me-2`}
                        />
                        {showTopUpBox ? "Close Top-Up" : "Add Money"}
                      </button>
                    </div>

                    {/* Wallet Balance Hero Card */}
                    <div
                      className="rounded-4 p-4 p-md-4 mb-4 position-relative overflow-hidden"
                      style={{
                        background:
                          "linear-gradient(135deg, #10312F 0%, #164743 58%, #1e5d56 100%)",
                        boxShadow: "0 14px 32px rgba(16, 49, 47, 0.22)",
                        border: "1px solid rgba(242, 158, 76, 0.25)",
                      }}
                    >
                      {/* Subtle decorative glow accents */}
                      <div
                        style={{
                          position: "absolute",
                          top: "-45px",
                          right: "-35px",
                          width: "160px",
                          height: "160px",
                          borderRadius: "50%",
                          background: "rgba(242, 158, 76, 0.16)",
                          pointerEvents: "none",
                        }}
                      />
                      <div
                        style={{
                          position: "absolute",
                          bottom: "-55px",
                          left: "32%",
                          width: "140px",
                          height: "140px",
                          borderRadius: "50%",
                          background: "rgba(255, 255, 255, 0.05)",
                          pointerEvents: "none",
                        }}
                      />

                      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 position-relative">
                        <div>
                          <div className="d-flex align-items-center gap-2 mb-2">
                            <span
                              className="d-inline-flex align-items-center justify-content-center rounded-circle"
                              style={{
                                width: "30px",
                                height: "30px",
                                background: "rgba(242, 158, 76, 0.22)",
                                color: "#F29E4C",
                                fontSize: "13px",
                              }}
                            >
                              <i className="fa-solid fa-wallet" />
                            </span>
                            <span
                              className="text-uppercase fw-semibold"
                              style={{
                                color: "rgba(255, 255, 255, 0.82)",
                                fontSize: "12px",
                                letterSpacing: "0.09em",
                              }}
                            >
                              Available Balance
                            </span>
                          </div>

                          {walletLoading && walletTransactions.length === 0 ? (
                            <div className="py-2">
                              <span className="spinner-border spinner-border-sm text-warning me-2" />
                              <span style={{ color: "rgba(255, 255, 255, 0.9)" }}>
                                Loading balance...
                              </span>
                            </div>
                          ) : (
                            <h2
                              className="fw-bold mb-2"
                              style={{
                                fontSize: "2.35rem",
                                lineHeight: 1.15,
                                color: "#FFFFFF",
                                letterSpacing: "-0.01em",
                              }}
                            >
                              <span
                                style={{
                                  color: "#F29E4C",
                                  fontSize: "1.45rem",
                                  fontWeight: 700,
                                  marginRight: "8px",
                                }}
                              >
                                {walletCurrency}
                              </span>
                              {walletBalance.toLocaleString(undefined, {
                                minimumFractionDigits: walletBalance % 1 === 0 ? 0 : 2,
                                maximumFractionDigits: 2,
                              })}
                            </h2>
                          )}

                          <div
                            className="small"
                            style={{ color: "rgba(255, 255, 255, 0.78)" }}
                          >
                            Use your wallet balance for instant Guesthouse &amp; Activity bookings.
                          </div>
                        </div>

                        <div
                          className="rounded-3 px-4 py-2 text-center"
                          style={{
                            background: "rgba(255, 255, 255, 0.1)",
                            border: "1px solid rgba(255, 255, 255, 0.2)",
                            backdropFilter: "blur(6px)",
                            minWidth: "96px",
                          }}
                        >
                          <div
                            style={{
                              fontSize: "11px",
                              color: "rgba(255, 255, 255, 0.72)",
                              textTransform: "uppercase",
                              letterSpacing: "0.06em",
                            }}
                          >
                            Currency
                          </div>
                          <div
                            className="fw-bold"
                            style={{ color: "#FFFFFF", fontSize: "16px" }}
                          >
                            {walletCurrency}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Top-Up via BML Panel */}
                    {showTopUpBox && (
                      <form
                        onSubmit={handleWalletTopUp}
                        className="border rounded-4 p-4 mb-4"
                        style={{
                          background: "#fffaf4",
                          borderColor: "#fed7aa",
                        }}
                      >
                        <div className="d-flex align-items-center gap-2 mb-3">
                          <div
                            className="d-flex align-items-center justify-content-center rounded-circle"
                            style={{
                              width: "34px",
                              height: "34px",
                              background: "#F29E4C",
                              color: "#fff",
                            }}
                          >
                            <i className="fa-solid fa-building-columns" />
                          </div>
                          <div>
                            <h6 className="mb-0 fw-bold" style={{ color: "#10312F" }}>
                              Add Money via BML Connect
                            </h6>
                            <small className="text-muted">
                              Balance updates automatically after BML payment verification.
                            </small>
                          </div>
                        </div>

                        <div className="d-flex flex-wrap gap-2 mb-3">
                          {[500, 1000, 2000, 5000].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              className="btn btn-sm rounded-pill px-3"
                              style={{
                                border:
                                  Number(topUpAmount) === preset
                                    ? "1px solid #F29E4C"
                                    : "1px solid #e2e8f0",
                                background:
                                  Number(topUpAmount) === preset
                                    ? "#F29E4C"
                                    : "#fff",
                                color:
                                  Number(topUpAmount) === preset
                                    ? "#fff"
                                    : "#334155",
                                fontWeight: 600,
                              }}
                              onClick={() => setTopUpAmount(String(preset))}
                            >
                              +{walletCurrency} {preset.toLocaleString()}
                            </button>
                          ))}
                        </div>

                        <div className="row g-2 align-items-end">
                          <div className="col-md-7 col-12">
                            <label
                              htmlFor="wallet-topup-amount"
                              className="form-label small fw-semibold text-secondary mb-1"
                            >
                              Enter Amount ({walletCurrency}) — Max 50,000
                            </label>
                            <input
                              id="wallet-topup-amount"
                              type="number"
                              step="0.01"
                              min="1"
                              max="50000"
                              className="form-control"
                              placeholder="e.g. 1500"
                              value={topUpAmount}
                              onChange={(e) => setTopUpAmount(e.target.value)}
                              required
                            />
                          </div>
                          <div className="col-md-5 col-12">
                            <button
                              type="submit"
                              className="btn w-100 text-white fw-semibold py-2"
                              style={{ background: "#F29E4C" }}
                              disabled={topUpLoading}
                            >
                              {topUpLoading ? (
                                <>
                                  <span
                                    className="spinner-border spinner-border-sm me-2"
                                    role="status"
                                  />
                                  Redirecting...
                                </>
                              ) : (
                                <>
                                  <i className="fa-solid fa-lock me-2" />
                                  Pay with BML
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </form>
                    )}

                    {/* Error Banner */}
                    {walletError && (
                      <div className="alert alert-danger d-flex justify-content-between align-items-center mb-4">
                        <span>{walletError}</span>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => fetchWalletData(walletPage, walletLimit)}
                        >
                          Retry
                        </button>
                      </div>
                    )}

                    {/* Recent Transactions */}
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <h5 className="mb-0 fw-semibold text-secondary">
                        Recent Transactions
                      </h5>
                      <button
                        type="button"
                        className="btn btn-sm btn-light border rounded-pill px-3"
                        onClick={() => fetchWalletData(walletPage, walletLimit)}
                        disabled={walletLoading}
                      >
                        <i
                          className={`fa-solid fa-rotate ${
                            walletLoading ? "fa-spin" : ""
                          } me-1`}
                        />
                        Refresh
                      </button>
                    </div>

                    {walletLoading ? (
                      <div className="text-center py-5">
                        <div className="spinner-border text-warning mb-2" role="status">
                          <span className="visually-hidden">Loading...</span>
                        </div>
                        <p className="text-muted small mb-0">
                          Loading wallet transactions...
                        </p>
                      </div>
                    ) : walletTransactions.length === 0 ? (
                      <div className="text-center p-5 bg-light rounded-4 border">
                        <i className="fa-solid fa-receipt fs-2 text-muted mb-2 d-block" />
                        <h6 className="fw-bold mb-1" style={{ color: "#10312F" }}>
                          No Transactions Yet
                        </h6>
                        <p className="text-muted small mb-0">
                          Your wallet top-ups, booking payments, and refunds will appear here.
                        </p>
                      </div>
                    ) : (
                      <>
                        <div
                          className="table-responsive rounded-4 border bg-white"
                          style={{
                            borderColor: "#e2e8f0",
                            boxShadow: "0 4px 16px rgba(15, 23, 42, 0.04)",
                          }}
                        >
                          <table className="table table-hover align-middle mb-0">
                            <thead style={{ background: "#F6F1E8" }}>
                              <tr style={{ color: "#10312F", fontSize: "13px" }}>
                                <th className="py-3 px-3 fw-bold border-0">Transaction ID</th>
                                <th className="py-3 px-3 fw-bold border-0">Date</th>
                                <th className="py-3 px-3 fw-bold border-0">Description</th>
                                <th className="py-3 px-3 fw-bold border-0 text-end">Amount</th>
                                <th className="py-3 px-3 fw-bold border-0 text-center">Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {walletTransactions.map((tx, idx) => {
                                const txId = tx.transactionId || tx.id || tx._id || `tx-${idx}`;
                                const isCredit =
                                  String(tx.rawType || tx.type || "").toLowerCase() ===
                                  "credit";
                                const txCurrency = tx.currency || walletCurrency;
                                const txAmount = Number(tx.amount ?? 0);
                                const statusLabel = tx.status || "Completed";
                                const statusLower = String(statusLabel).toLowerCase();
                                const badgeStyle =
                                  statusLower === "completed" || statusLower === "paid"
                                    ? {
                                        background: "#ecfdf5",
                                        color: "#047857",
                                        border: "1px solid #a7f3d0",
                                      }
                                    : statusLower === "pending"
                                    ? {
                                        background: "#fffbeb",
                                        color: "#b45309",
                                        border: "1px solid #fde68a",
                                      }
                                    : {
                                        background: "#fef2f2",
                                        color: "#b91c1c",
                                        border: "1px solid #fecaca",
                                      };

                                return (
                                  <tr key={txId} style={{ borderColor: "#f1f5f9" }}>
                                    <td
                                      className="py-3 px-3 fw-semibold small text-nowrap"
                                      style={{ color: "#1e293b" }}
                                    >
                                      #{txId}
                                    </td>
                                    <td className="py-3 px-3 small text-muted text-nowrap">
                                      {tx.displayDate || tx.date || "-"}
                                    </td>
                                    <td className="py-3 px-3 small" style={{ color: "#334155" }}>
                                      <span
                                        className="d-inline-flex align-items-center justify-content-center rounded-circle me-2"
                                        style={{
                                          width: "24px",
                                          height: "24px",
                                          fontSize: "10px",
                                          background: isCredit ? "#ecfdf5" : "#fef2f2",
                                          color: isCredit ? "#059669" : "#dc2626",
                                        }}
                                      >
                                        <i
                                          className={`fa-solid ${
                                            isCredit ? "fa-arrow-down" : "fa-arrow-up"
                                          }`}
                                        />
                                      </span>
                                      {tx.description ||
                                        (isCredit ? "Wallet Credit" : "Wallet Debit")}
                                    </td>
                                    <td
                                      className="py-3 px-3 text-end fw-bold text-nowrap"
                                      style={{
                                        color: isCredit ? "#059669" : "#dc2626",
                                        fontSize: "14px",
                                      }}
                                    >
                                      {isCredit ? "+" : "-"}
                                      {txCurrency}{" "}
                                      {txAmount.toLocaleString(undefined, {
                                        minimumFractionDigits: txAmount % 1 === 0 ? 0 : 2,
                                        maximumFractionDigits: 2,
                                      })}
                                    </td>
                                    <td className="py-3 px-3 text-center">
                                      <span
                                        className="badge rounded-pill px-3 py-1 fw-semibold text-capitalize"
                                        style={{
                                          ...badgeStyle,
                                          fontSize: "11.5px",
                                        }}
                                      >
                                        {statusLabel}
                                      </span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        {/* Wallet Pagination */}
                        <div className="booking-pagination-bar mt-3">
                          <div className="booking-pagination-meta">
                            <span className="booking-pagination-info">
                              {t("showingPage")} {walletPagination.currentPage}{" "}
                              {t("of")} {walletPagination.totalPages} (
                              {walletPagination.totalItems} {t("total")})
                            </span>
                            <div className="pagination-limit-wrap">
                              <label
                                htmlFor="wallet-limit-select"
                                className="pagination-limit-label"
                              >
                                {t("perPage")}
                              </label>
                              <select
                                id="wallet-limit-select"
                                className="pagination-limit-select"
                                value={walletLimit}
                                onChange={(e) => {
                                  setWalletLimit(Number(e.target.value));
                                  setWalletPage(1);
                                }}
                              >
                                {[4, 6, 10, 20].map((num) => (
                                  <option key={num} value={num}>
                                    {num}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          {walletPagination.totalPages > 1 && (
                            <div className="booking-page-controls">
                              <button
                                type="button"
                                className="booking-page-btn"
                                disabled={
                                  walletPagination.currentPage <= 1 || walletLoading
                                }
                                onClick={() =>
                                  setWalletPage((prev) => Math.max(1, prev - 1))
                                }
                              >
                                <i className="fa-solid fa-chevron-left" />
                              </button>
                              {getVisiblePageNumbers(
                                walletPagination.currentPage,
                                walletPagination.totalPages
                              ).map((pageNum, idx, arr) => {
                                const prevNum = arr[idx - 1];
                                const showGap = prevNum && pageNum - prevNum > 1;
                                return (
                                  <React.Fragment key={pageNum}>
                                    {showGap && (
                                      <span className="px-1 text-muted">...</span>
                                    )}
                                    <button
                                      type="button"
                                      className={`booking-page-btn ${
                                        walletPagination.currentPage === pageNum
                                          ? "active"
                                          : ""
                                      }`}
                                      onClick={() => setWalletPage(pageNum)}
                                      disabled={walletLoading}
                                    >
                                      {pageNum}
                                    </button>
                                  </React.Fragment>
                                );
                              })}
                              <button
                                type="button"
                                className="booking-page-btn"
                                disabled={
                                  walletPagination.currentPage >=
                                    walletPagination.totalPages || walletLoading
                                }
                                onClick={() =>
                                  setWalletPage((prev) =>
                                    Math.min(walletPagination.totalPages, prev + 1)
                                  )
                                }
                              >
                                <i className="fa-solid fa-chevron-right" />
                              </button>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </>
                )}

                {/* TAB 3: Reviews (Read-only list; reviews are added from Booking History) */}
                {activeTab === "reviews" && (
                  <>
                    <h3 className="profile-card-title">{t("myReviews")}</h3>

                    {reviewsLoading ? (
                      <div className="text-center py-5">
                        <div className="spinner-border text-warning mb-2" role="status">
                          <span className="visually-hidden">Loading...</span>
                        </div>
                        <p className="text-muted mb-0">{t("loadingYourReviews")}</p>
                      </div>
                    ) : myReviews.length === 0 ? (
                      <div className="text-center p-4 bg-light rounded-3">
                        <i className="fa-regular fa-star fs-2 text-muted mb-2 d-block" />
                        <h6 className="fw-bold mb-1">{t("noReviewsYet")}</h6>
                        <p className="text-muted small mb-0">
                          {t("noReviewsYetSub")}
                        </p>
                      </div>
                    ) : (
                      <div
                        style={
                          myReviews.length > 5
                            ? { maxHeight: "515px", overflowY: "auto", paddingRight: "8px" }
                            : undefined
                        }
                      >
                        {myReviews.map((rev) => {
                          const revId = rev.reviewId || rev.id || rev._id;
                          const ghName = rev.guesthouse?.name || "Guesthouse";
                          const ratingNum = Number(rev.rating || 0);
                          const commentText = rev.comment || "";

                          return (
                            <div className="card border p-3 mb-3" key={revId}>
                              <div className="d-flex justify-content-between align-items-center mb-2">
                                <h6 className="mb-0 fw-bold">{ghName}</h6>
                                <div className="d-flex align-items-center gap-2">
                                  <span className="text-warning">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                      <i
                                        key={star}
                                        className={`fa-${star <= ratingNum ? "solid" : "regular"} fa-star`}
                                      />
                                    ))}
                                  </span>
                                  <span className="badge bg-light text-dark border">
                                    {ratingNum} / 5
                                  </span>
                                </div>
                              </div>
                              {commentText && (
                                <p className="text-muted small mb-0">&quot;{commentText}&quot;</p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}

                {/* TAB: Wishlist */}
                {activeTab === "wishlist" && (
                  <>
                    <h3 className="profile-card-title">{t("myWishlist")}</h3>
                    {wishlistLoading ? (
                      <div className="text-center py-5">
                        <div className="spinner-border text-warning mb-2" role="status">
                          <span className="visually-hidden">Loading...</span>
                        </div>
                        <p className="text-muted mb-0">{t("loadingWishlist")}</p>
                      </div>
                    ) : wishlistItems.length === 0 ? (
                      <div className="text-center p-4 bg-light rounded-3">
                        <i className="fa-regular fa-heart fs-2 text-muted mb-2 d-block" />
                        <h6 className="fw-bold mb-1">{t("emptyWishlist")}</h6>
                        <p className="text-muted small mb-0">
                          {t("emptyWishlistSub")}
                        </p>
                      </div>
                    ) : (
                      <div className="row g-3">
                        {wishlistItems.map((item) => {
                          const itemId = item.id || item._id;
                          return (
                            <div className="col-md-6 col-12" key={itemId}>
                              <Link
                                to={`/guesthouse-details?id=${itemId}`}
                                className="wishlist-profile-card"
                              >
                                <div className="wishlist-profile-img-wrap">
                                  <img
                                    src={item.guestHouseImage || "assets/images/room-img/room-1.jpg"}
                                    alt={item.name || "Guesthouse"}
                                    onError={(e) => {
                                      e.target.onerror = null;
                                      e.target.src = "assets/images/room-img/room-1.jpg";
                                    }}
                                  />
                                </div>
                                <div className="wishlist-profile-info">
                                  <h6 className="wishlist-profile-name">{item.name}</h6>
                                  <div className="wishlist-profile-price">
                                    {currencySymbol}{Number(item.price || 0).toLocaleString()}
                                    <span> {t("perNight")}</span>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  className="wishlist-heart-toggle-btn active"
                                  onClick={(e) => handleToggleWishlistItem(e, itemId)}
                                  disabled={togglingWishlistId === itemId}
                                  aria-label={t("removeFromFavorites")}
                                  title={t("removeFromFavorites")}
                                >
                                  <i className="fa-solid fa-heart" />
                                </button>
                              </Link>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}

                {/* TAB 4: Notifications */}
                {activeTab === "notifications" && (
                  <>
                    <div className="profile-details-header-row">
                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        <h3 className="profile-card-title mb-0 border-0 pb-0">
                          {t("notifications", "Notifications")}
                        </h3>
                        {unreadNotificationsCount > 0 && (
                          <span
                            className="badge rounded-pill px-3 py-1"
                            style={{
                              backgroundColor: "#fff7ed",
                              color: "#ea580c",
                              border: "1px solid #fed7aa",
                              fontSize: "12px",
                            }}
                          >
                            {unreadNotificationsCount} {t("unreadWord")}
                          </span>
                        )}
                      </div>

                      {notifications.length > 0 && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger rounded-pill px-3 fw-semibold"
                          disabled={deletingAllNotifications}
                          onClick={handleDeleteAllNotifications}
                        >
                          <i className="fa-regular fa-trash-can me-1" />
                          {deletingAllNotifications
                            ? t("clearingNotifs")
                            : t("clearAllNotifs")}
                        </button>
                      )}
                    </div>

                    {notificationsLoading ? (
                      <div className="text-center py-5">
                        <div className="spinner-border text-warning mb-2" role="status">
                          <span className="visually-hidden">Loading...</span>
                        </div>
                        <p className="text-muted mb-0">Loading notifications...</p>
                      </div>
                    ) : notificationsError ? (
                      <div className="text-center p-4 bg-light rounded-3">
                        <i className="fa-regular fa-circle-exclamation fs-2 text-muted mb-2 d-block" />
                        <h6 className="fw-bold mb-1">Unable to Load Notifications</h6>
                        <p className="text-muted small mb-0">{notificationsError}</p>
                      </div>
                    ) : notifications.length === 0 ? (
                      <div className="text-center p-5 bg-light rounded-3">
                        <i
                          className="fa-regular fa-bell-slash fs-1 mb-3 d-block"
                          style={{ color: "#94a3b8" }}
                        />
                        <h6 className="fw-bold mb-1" style={{ color: "#1e293b" }}>
                          {t("noNotificationsYet")}
                        </h6>
                        <p className="text-muted small mb-0">
                          {t("noNotificationsSub")}
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="d-flex flex-column gap-3">
                          {notifications.map((item) => {
                            const notifId = item.id || item._id;
                            const isUnread = !item.isRead;
                            const formattedDate = item.createdAt
                              ? new Date(item.createdAt).toLocaleDateString(undefined, {
                                  year: "numeric",
                                  month: "short",
                                  day: "numeric",
                                })
                              : "";
                            const displayTime = [formattedDate, item.time]
                              .filter(Boolean)
                              .join(" • ");

                            return (
                              <div
                                key={notifId}
                                className="card border rounded-4 p-3"
                                style={{
                                  backgroundColor: isUnread ? "#fffaf5" : "#ffffff",
                                  borderColor: isUnread ? "#fed7aa" : "#e2e8f0",
                                  cursor: isUnread ? "pointer" : "default",
                                }}
                                onClick={() => {
                                  if (isUnread) handleMarkNotificationRead(notifId);
                                }}
                              >
                                <div className="d-flex justify-content-between align-items-start gap-3">
                                  <div className="d-flex align-items-start gap-3">
                                    <div
                                      className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                                      style={{
                                        width: "40px",
                                        height: "40px",
                                        backgroundColor: isUnread ? "#F29E4C" : "#f1f5f9",
                                        color: isUnread ? "#ffffff" : "#64748b",
                                      }}
                                    >
                                      <i
                                        className={`fa-solid ${getNotificationIconClass(
                                          item.type
                                        )}`}
                                      />
                                    </div>

                                    <div>
                                      <div className="d-flex align-items-center gap-2 flex-wrap mb-1">
                                        <h6
                                          className="fw-bold mb-0"
                                          style={{ color: "#1e293b" }}
                                        >
                                          {item.title || "Notification"}
                                        </h6>
                                        {isUnread && (
                                          <span
                                            className="badge rounded-pill"
                                            style={{
                                              backgroundColor: "#F29E4C",
                                              color: "#fff",
                                              fontSize: "10px",
                                            }}
                                          >
                                            {t("newBadge")}
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-secondary small mb-1">
                                        {item.message}
                                      </p>
                                      {displayTime && (
                                        <small className="text-muted">
                                          <i className="fa-regular fa-clock me-1" />
                                          {displayTime}
                                        </small>
                                      )}
                                    </div>
                                  </div>

                                  <div className="d-flex align-items-center gap-2 flex-shrink-0">
                                    {isUnread && (
                                      <button
                                        type="button"
                                        className="btn btn-sm btn-outline-warning rounded-pill px-3 fw-semibold"
                                        style={{
                                          borderColor: "#F29E4C",
                                          color: "#ea580c",
                                          fontSize: "12px",
                                        }}
                                        disabled={actionNotificationId === notifId}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleMarkNotificationRead(notifId);
                                        }}
                                      >
                                        {t("markReadBtn")}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-outline-danger rounded-circle d-flex align-items-center justify-content-center"
                                      style={{ width: "32px", height: "32px" }}
                                      title="Delete notification"
                                      disabled={actionNotificationId === notifId}
                                      onClick={(e) =>
                                        handleDeleteSingleNotification(e, notifId)
                                      }
                                    >
                                      <i className="fa-regular fa-trash-can" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {(notificationPagination.totalPages > 1 ||
                          notificationPagination.totalItems > 0) && (
                          <div className="booking-pagination-wrap mt-4">
                            <div className="d-flex align-items-center flex-wrap gap-3">
                              <span className="booking-pagination-info">
                                {t("showingPage")} {notificationPagination.currentPage}{" "}
                                {t("of")} {notificationPagination.totalPages} (
                                {notificationPagination.totalItems} {t("total")})
                              </span>
                              <div className="pagination-limit-wrap">
                                <label
                                  htmlFor="notification-limit-select"
                                  className="pagination-limit-label"
                                >
                                  {t("perPage")}
                                </label>
                                <select
                                  id="notification-limit-select"
                                  className="pagination-limit-select"
                                  value={notificationLimit}
                                  onChange={(e) => {
                                    setNotificationLimit(Number(e.target.value));
                                    setNotificationPage(1);
                                  }}
                                >
                                  {[4, 6, 10, 20].map((num) => (
                                    <option key={num} value={num}>
                                      {num}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            {notificationPagination.totalPages > 1 && (
                              <div className="booking-page-controls">
                                <button
                                  type="button"
                                  className="booking-page-btn"
                                  disabled={
                                    notificationPagination.currentPage <= 1 ||
                                    notificationsLoading
                                  }
                                  onClick={() =>
                                    setNotificationPage((prev) =>
                                      Math.max(1, prev - 1)
                                    )
                                  }
                                >
                                  <i className="fa-solid fa-chevron-left" />
                                </button>
                                {getVisiblePageNumbers(
                                  notificationPagination.currentPage,
                                  notificationPagination.totalPages
                                ).map((pageNum, idx, arr) => {
                                  const prevNum = arr[idx - 1];
                                  const showGap = prevNum && pageNum - prevNum > 1;
                                  return (
                                    <React.Fragment key={pageNum}>
                                      {showGap && (
                                        <span className="px-1 text-muted">...</span>
                                      )}
                                      <button
                                        type="button"
                                        className={`booking-page-btn ${
                                          notificationPagination.currentPage ===
                                          pageNum
                                            ? "active"
                                            : ""
                                        }`}
                                        disabled={notificationsLoading}
                                        onClick={() => setNotificationPage(pageNum)}
                                      >
                                        {pageNum}
                                      </button>
                                    </React.Fragment>
                                  );
                                })}
                                <button
                                  type="button"
                                  className="booking-page-btn"
                                  disabled={
                                    notificationPagination.currentPage >=
                                      notificationPagination.totalPages ||
                                    notificationsLoading
                                  }
                                  onClick={() =>
                                    setNotificationPage((prev) =>
                                      Math.min(
                                        notificationPagination.totalPages,
                                        prev + 1
                                      )
                                    )
                                  }
                                >
                                  <i className="fa-solid fa-chevron-right" />
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}

                {/* TAB 5: Booking History */}
                {activeTab === "history" && (
                  <>
                    <div className="profile-details-header-row">
                      <h3 className="profile-card-title mb-0 border-0 pb-0">
                        {t("bookingHistory")}
                        {bookingPagination.totalItems > 0 && (
                          <span className="text-muted fs-6 fw-normal ms-2">
                            ({bookingPagination.totalItems})
                          </span>
                        )}
                      </h3>
                      <select
                        className="form-select form-select-sm"
                        style={{ width: "auto", minWidth: "150px" }}
                        value={bookingStatusFilter}
                        onChange={(e) => {
                          setBookingStatusFilter(e.target.value);
                          setBookingPage(1);
                        }}
                      >
                        <option value="all">{t("allStatus")}</option>
                        <option value="pending">{t("statusPending")}</option>
                        <option value="confirmed">{t("statusConfirmed")}</option>
                        <option value="completed">{t("statusCompleted")}</option>
                        <option value="cancelled">{t("statusCancelled")}</option>
                        <option value="refunded">{t("statusRefunded")}</option>
                      </select>
                    </div>

                    {bookingsLoading ? (
                      <div className="text-center py-5">
                        <div className="spinner-border text-warning mb-2" role="status">
                          <span className="visually-hidden">Loading...</span>
                        </div>
                        <p className="text-muted mb-0">{t("loadingBookings")}</p>
                      </div>
                    ) : bookingsError ? (
                      <div className="text-center p-4 bg-light rounded-3">
                        <i className="fa-regular fa-circle-exclamation fs-2 text-muted mb-2 d-block" />
                        <h6 className="fw-bold mb-1">{t("unableLoadBookings")}</h6>
                        <p className="text-muted small mb-0">{bookingsError}</p>
                      </div>
                    ) : bookings.length === 0 ? (
                      <div className="text-center p-4 bg-light rounded-3">
                        <i className="fa-regular fa-calendar-xmark fs-2 text-muted mb-2 d-block" />
                        <h6 className="fw-bold mb-1">{t("noBookingsFound")}</h6>
                        <p className="text-muted small mb-0">
                          {t("noBookingsFoundSub")}
                        </p>
                      </div>
                    ) : (
                      <>
                        {bookings.map((booking) => {
                          const bookingId = booking.id || booking._id;
                          const isBookingCompleted =
                            String(booking.status || "").trim().toLowerCase() === "completed";
                          const isAlreadyRated = Boolean(
                            ratedBookingIds[bookingId] ||
                              booking.isReviewed ||
                              booking.isRated ||
                              booking.hasReview ||
                              booking.reviewed ||
                              myReviews.some(
                                (r) =>
                                  (r.bookingId || r.booking) &&
                                  String(r.bookingId || r.booking) === String(bookingId)
                              )
                          );
                          const displayAmount = Number(
                            booking.finalAmount ?? booking.amount ?? 0
                          );
                          return (
                            <div
                              className="card border booking-history-card mb-3 p-3"
                              key={bookingId}
                              style={{ cursor: "pointer" }}
                              onClick={() => handleNavigateToBookingGuesthouse(booking)}
                            >
                              <div className="row align-items-center g-3">
                                <div className="col-md-3">
                                  <img
                                    src={booking.guestHouseImg || "assets/images/room-img/room-1.jpg"}
                                    alt={booking.guestHouseName || "Guesthouse"}
                                    className="booking-history-thumb"
                                    onError={(e) => {
                                      e.target.onerror = null;
                                      e.target.src = "assets/images/room-img/room-1.jpg";
                                    }}
                                  />
                                </div>
                                <div className="col-md-6">
                                  <div className="d-flex align-items-center flex-wrap gap-2 mb-1">
                                    <h6 className="fw-bold mb-0">
                                      {booking.guestHouseName || "Guesthouse"}
                                    </h6>
                                    {booking.remainingTime && (
                                      <span
                                        className="badge rounded-pill px-2 py-1"
                                        style={{
                                          background: "#fff5ec",
                                          color: "#c26a19",
                                          border: "1px solid #f7d6b5",
                                          fontSize: "11.5px",
                                          fontWeight: 600,
                                        }}
                                      >
                                        <i className="fa-regular fa-clock me-1" />
                                        {lang === "cn"
                                          ? `距离入住: ${booking.remainingTime}`
                                          : `Check-in in ${booking.remainingTime}`}
                                      </span>
                                    )}
                                  </div>
                                  {booking.guestHouseAddress && (
                                    <p className="text-muted small mb-1">
                                      <i
                                        className="fa-solid fa-location-dot me-1"
                                        style={{ color: "#F29E4C" }}
                                      />
                                      {booking.guestHouseAddress}
                                    </p>
                                  )}
                                  <div className="d-flex align-items-center flex-wrap gap-2 my-2">
                                    <span
                                      className="booking-checkout-pill"
                                      style={{
                                        background: "#F6F1E8",
                                        borderColor: "#eadfcd",
                                        fontWeight: 600,
                                      }}
                                    >
                                      <i className="fa-solid fa-calendar-days" /> Check-in:{" "}
                                      {booking.checkIn || "-"}
                                    </span>
                                    <span
                                      className="booking-checkout-pill"
                                      style={{
                                        background: "#F6F1E8",
                                        borderColor: "#eadfcd",
                                        fontWeight: 600,
                                      }}
                                    >
                                      <i className="fa-solid fa-calendar-check" /> Check-out:{" "}
                                      {booking.checkOut || "-"}
                                    </span>
                                  </div>
                                  <small className="text-muted d-block mt-1">
                                    Guests: {booking.guest ?? 0}
                                    {booking.room > 0 ? ` • Rooms: ${booking.room}` : ""}
                                    {booking.paymentStatus ? ` • Payment: ${booking.paymentStatus}` : ""}
                                  </small>
                                </div>
                                <div className="col-md-3 d-flex flex-md-column align-items-center align-items-md-end justify-content-between gap-2">
                                  <div className="text-md-end">
                                    <span className={`badge ${getBookingBadgeClass(booking.status)} mb-1`}>
                                      {booking.status || "Unknown"}
                                    </span>
                                    <h6
                                      className="fw-bold mb-0"
                                      style={{ color: "#F29E4C" }}
                                    >
                                      {currencySymbol}{displayAmount.toLocaleString()}
                                    </h6>
                                  </div>
                                  <div className="d-flex align-items-center gap-2">
                                    {isBookingCompleted && (
                                      <button
                                        type="button"
                                        className={`booking-rate-btn ${isAlreadyRated ? "rated" : ""}`}
                                        disabled={isAlreadyRated}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleOpenBookingRateModal(booking, isAlreadyRated);
                                        }}
                                        title={isAlreadyRated ? "Rated" : "Rate Us"}
                                      >
                                        <i
                                          className={
                                            isAlreadyRated
                                              ? "fa-solid fa-circle-check"
                                              : "fa-solid fa-star"
                                          }
                                        />
                                        <span>{isAlreadyRated ? "Rated" : "Rate Us"}</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      className="booking-eye-btn"
                                      title="View Booking Details"
                                      aria-label="View Booking Details"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleViewBookingDetails(bookingId);
                                      }}
                                    >
                                      <i className="fa-solid fa-eye" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}

                        {bookingPagination.totalItems > 0 && (
                          <div className="booking-pagination-bar mb-0">
                            <div className="d-flex align-items-center flex-wrap gap-3">
                              <span className="pagination-info-text">
                                Page {bookingPagination.currentPage} of {bookingPagination.totalPages} (
                                {bookingPagination.totalItems} bookings)
                              </span>
                              <div className="pagination-limit-wrap">
                                <label className="pagination-limit-label" htmlFor="booking-limit-select">
                                  Show:
                                </label>
                                <select
                                  id="booking-limit-select"
                                  className="pagination-limit-select"
                                  value={bookingLimit}
                                  onChange={(e) => {
                                    setBookingLimit(Number(e.target.value));
                                    setBookingPage(1);
                                  }}
                                >
                                  {[4, 6, 10, 20].map((num) => (
                                    <option key={num} value={num}>
                                      {num}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                            {bookingPagination.totalPages > 1 && (
                              <div className="booking-page-controls">
                                <button
                                  type="button"
                                  className="booking-page-btn"
                                  disabled={bookingPagination.currentPage <= 1 || bookingsLoading}
                                  onClick={() => setBookingPage((prev) => Math.max(1, prev - 1))}
                                >
                                  <i className="fa-solid fa-chevron-left" />
                                </button>
                                {getVisiblePageNumbers(
                                  bookingPagination.currentPage,
                                  bookingPagination.totalPages
                                ).map((pageNum, idx, arr) => {
                                  const prevNum = arr[idx - 1];
                                  const showGap = prevNum && pageNum - prevNum > 1;
                                  return (
                                    <React.Fragment key={pageNum}>
                                      {showGap && <span className="px-1 text-muted">...</span>}
                                      <button
                                        type="button"
                                        className={`booking-page-btn ${
                                          bookingPagination.currentPage === pageNum ? "active" : ""
                                        }`}
                                        disabled={bookingsLoading}
                                        onClick={() => setBookingPage(pageNum)}
                                      >
                                        {pageNum}
                                      </button>
                                    </React.Fragment>
                                  );
                                })}
                                <button
                                  type="button"
                                  className="booking-page-btn"
                                  disabled={
                                    bookingPagination.currentPage >= bookingPagination.totalPages ||
                                    bookingsLoading
                                  }
                                  onClick={() =>
                                    setBookingPage((prev) =>
                                      Math.min(bookingPagination.totalPages, prev + 1)
                                    )
                                  }
                                >
                                  <i className="fa-solid fa-chevron-right" />
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}

                {/* TAB 5B: Activities Booking History */}
                {activeTab === "activity-bookings" && (
                  <>
                    <div className="profile-details-header-row">
                      <h3 className="profile-card-title mb-0 border-0 pb-0">
                        {t("activityBookingsTitle")}
                        {activityPagination.totalItems > 0 && (
                          <span className="text-muted fs-6 fw-normal ms-2">
                            ({activityPagination.totalItems})
                          </span>
                        )}
                      </h3>
                      <select
                        className="form-select form-select-sm"
                        style={{ width: "auto", minWidth: "150px" }}
                        value={activityStatusFilter}
                        onChange={(e) => {
                          setActivityStatusFilter(e.target.value);
                          setActivityPage(1);
                        }}
                      >
                        <option value="">{t("allStatus")}</option>
                        <option value="pending">{t("statusPending")}</option>
                        <option value="confirmed">{t("statusConfirmed")}</option>
                        <option value="completed">{t("statusCompleted")}</option>
                        <option value="cancelled">{t("statusCancelled")}</option>
                      </select>
                    </div>

                    {activityBookingsLoading ? (
                      <div className="text-center py-5">
                        <div className="spinner-border text-warning mb-2" role="status">
                          <span className="visually-hidden">Loading...</span>
                        </div>
                        <p className="text-muted mb-0">Loading activity bookings...</p>
                      </div>
                    ) : activityBookingsError ? (
                      <div className="text-center p-4 bg-light rounded-3">
                        <i className="fa-regular fa-circle-exclamation fs-2 text-muted mb-2 d-block" />
                        <h6 className="fw-bold mb-1">Unable to Load Activity Bookings</h6>
                        <p className="text-muted small mb-0">{activityBookingsError}</p>
                      </div>
                    ) : activityBookings.length === 0 ? (
                      <div className="text-center p-4 bg-light rounded-3">
                        <i className="fa-solid fa-compass fs-2 text-muted mb-2 d-block" />
                        <h6 className="fw-bold mb-1">{t("noActivityBookings")}</h6>
                        <p className="text-muted small mb-0">
                          {t("noActivityBookingsSub")}
                        </p>
                      </div>
                    ) : (
                      <>
                        {activityBookings.map((item) => {
                          const bookingId = item._id || item.id;
                          const activityObj = item.activity || {};
                          const pkgObj = item.package || {};
                          const providerObj = item.provider || {};
                          const actId = activityObj._id || activityObj.id;
                          const imgSrc = resolveActivityImage(
                            Array.isArray(activityObj.images) &&
                              activityObj.images.length > 0
                              ? activityObj.images[0]
                              : ""
                          );
                          const statusLower = String(item.status || "").toLowerCase();
                          const statusBadgeClass =
                            statusLower === "confirmed" || statusLower === "completed"
                              ? "bg-success"
                              : statusLower === "cancelled"
                              ? "bg-danger"
                              : "bg-warning text-dark";
                          const canCancel =
                            statusLower !== "cancelled" && statusLower !== "completed";
                          const canPayNow =
                            statusLower === "pending" &&
                            item.paymentStatus === "pending" &&
                            Boolean(item.bmlPaymentUrl);

                          return (
                            <div
                              className="card border booking-history-card mb-3 p-3"
                              key={bookingId}
                              style={{ cursor: actId ? "pointer" : "default" }}
                              onClick={() => {
                                if (actId) navigate(`/activity-details?id=${actId}`);
                              }}
                            >
                              <div className="row align-items-center g-3">
                                <div className="col-md-3">
                                  <img
                                    src={imgSrc}
                                    alt={activityObj.name || "Activity"}
                                    className="booking-history-thumb"
                                    onError={(e) => {
                                      e.target.onerror = null;
                                      e.target.src = "assets/images/aboutsImg/milaidhoo-maldives.jpg";
                                    }}
                                  />
                                </div>

                                <div className="col-md-6">
                                  <h6 className="fw-bold mb-1">
                                    {activityObj.name || "Island Activity"}
                                  </h6>
                                  {pkgObj.name && (
                                    <div className="small fw-semibold mb-1" style={{ color: "#ea580c" }}>
                                      {pkgObj.name}
                                      {pkgObj.duration ? ` • ${pkgObj.duration}` : ""}
                                    </div>
                                  )}
                                  {activityObj.address && (
                                    <p className="text-muted small mb-2">
                                      <i className="fa-solid fa-location-dot me-1 text-warning" />
                                      {activityObj.address}
                                    </p>
                                  )}

                                  <div className="d-flex flex-wrap gap-2 mb-2">
                                    {item.bookingDate && (
                                      <span className="booking-date-pill">
                                        <i className="fa-regular fa-calendar" />
                                        {item.bookingDate}
                                      </span>
                                    )}
                                    {item.timeSlot && (
                                      <span className="booking-date-pill">
                                        <i className="fa-regular fa-clock" />
                                        {item.timeSlot}
                                      </span>
                                    )}
                                  </div>

                                  <div className="text-muted small">
                                    People: {item.numberOfPeople || 1} ({item.bookingType || "individual"}) •{" "}
                                    Payment: {item.paymentStatus || "pending"}
                                    {providerObj.name ? ` • Provider: ${providerObj.name}` : ""}
                                  </div>
                                </div>

                                <div className="col-md-3 text-md-end d-flex flex-column align-items-md-end gap-2">
                                  <div>
                                    <span className={`badge ${statusBadgeClass} text-capitalize mb-1`}>
                                      {item.status || "pending"}
                                    </span>
                                    <div className="fw-bold fs-5" style={{ color: "#F29E4C" }}>
                                      {item.currency === "MVR" ? "MVR " : "$"}
                                      {Number(item.finalAmount ?? item.amount ?? 0)}
                                    </div>
                                  </div>

                                  <div className="d-flex flex-wrap justify-content-md-end gap-2">
                                    {canPayNow && (
                                      <button
                                        type="button"
                                        className="btn btn-sm text-white rounded-pill px-3 fw-semibold"
                                        style={{ backgroundColor: "#F29E4C" }}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          const sessionData = {
                                            type: "activity",
                                            bookingId,
                                            transactionId: item.bmlTransactionId || "",
                                            activityId: actId || "",
                                          };
                                          localStorage.setItem(
                                            "bml_pending_payment",
                                            JSON.stringify(sessionData)
                                          );
                                          sessionStorage.setItem(
                                            "bml_pending_payment",
                                            JSON.stringify(sessionData)
                                          );
                                          window.location.href = item.bmlPaymentUrl;
                                        }}
                                      >
                                        {t("payNowBtn")}
                                      </button>
                                    )}

                                    {canCancel && (
                                      <button
                                        type="button"
                                        className="btn btn-sm btn-outline-danger rounded-pill px-3 fw-semibold"
                                        disabled={cancellingActivityId === bookingId}
                                        onClick={(e) =>
                                          handleCancelActivityBooking(e, bookingId)
                                        }
                                      >
                                        {cancellingActivityId === bookingId
                                          ? t("cancellingBtn")
                                          : t("cancelBtn")}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}

                        {(activityPagination.totalPages > 1 ||
                          activityPagination.totalItems > 0) && (
                          <div className="booking-pagination-wrap">
                            <div className="d-flex align-items-center flex-wrap gap-3">
                              <span className="booking-pagination-info">
                                {t("showingPage")} {activityPagination.currentPage}{" "}
                                {t("of")} {activityPagination.totalPages} (
                                {activityPagination.totalItems} {t("total")})
                              </span>
                              <div className="pagination-limit-wrap">
                                <label
                                  htmlFor="activity-limit-select"
                                  className="pagination-limit-label"
                                >
                                  {t("perPage")}
                                </label>
                                <select
                                  id="activity-limit-select"
                                  className="pagination-limit-select"
                                  value={activityLimit}
                                  onChange={(e) => {
                                    setActivityLimit(Number(e.target.value));
                                    setActivityPage(1);
                                  }}
                                >
                                  {[4, 6, 10, 20].map((num) => (
                                    <option key={num} value={num}>
                                      {num}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            {activityPagination.totalPages > 1 && (
                              <div className="booking-page-controls">
                                <button
                                  type="button"
                                  className="booking-page-btn"
                                  disabled={
                                    activityPagination.currentPage <= 1 ||
                                    activityBookingsLoading
                                  }
                                  onClick={() =>
                                    setActivityPage((prev) => Math.max(1, prev - 1))
                                  }
                                >
                                  <i className="fa-solid fa-chevron-left" />
                                </button>
                                {getVisiblePageNumbers(
                                  activityPagination.currentPage,
                                  activityPagination.totalPages
                                ).map((pageNum, idx, arr) => {
                                  const prevNum = arr[idx - 1];
                                  const showGap = prevNum && pageNum - prevNum > 1;
                                  return (
                                    <React.Fragment key={pageNum}>
                                      {showGap && (
                                        <span className="px-1 text-muted">...</span>
                                      )}
                                      <button
                                        type="button"
                                        className={`booking-page-btn ${
                                          activityPagination.currentPage === pageNum
                                            ? "active"
                                            : ""
                                        }`}
                                        disabled={activityBookingsLoading}
                                        onClick={() => setActivityPage(pageNum)}
                                      >
                                        {pageNum}
                                      </button>
                                    </React.Fragment>
                                  );
                                })}
                                <button
                                  type="button"
                                  className="booking-page-btn"
                                  disabled={
                                    activityPagination.currentPage >=
                                      activityPagination.totalPages ||
                                    activityBookingsLoading
                                  }
                                  onClick={() =>
                                    setActivityPage((prev) =>
                                      Math.min(activityPagination.totalPages, prev + 1)
                                    )
                                  }
                                >
                                  <i className="fa-solid fa-chevron-right" />
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}

                {/* TAB 6: Change Password */}
                {activeTab === "password" && (
                  <>
                    <h3 className="profile-card-title">{t("changePassword")}</h3>
                    <form onSubmit={handleSavePassword}>
                      <div className="profile-form-group">
                        <label className="profile-form-label">{t("currentPassword")}</label>
                        <div className="position-relative">
                          <input
                            type={showPasswords.old ? "text" : "password"}
                            name="oldPassword"
                            className="profile-form-control"
                            style={{ paddingRight: "42px" }}
                            placeholder="Enter current password"
                            value={passwords.oldPassword}
                            onChange={handlePasswordChange}
                            required
                          />
                          <button
                            type="button"
                            className="btn btn-link position-absolute top-50 end-0 translate-middle-y text-muted text-decoration-none px-3"
                            onClick={() =>
                              setShowPasswords((prev) => ({ ...prev, old: !prev.old }))
                            }
                            aria-label="Toggle current password visibility"
                          >
                            <i className={`fa-solid ${showPasswords.old ? "fa-eye-slash" : "fa-eye"}`} />
                          </button>
                        </div>
                      </div>
                      <div className="row">
                        <div className="col-md-6 profile-form-group">
                          <label className="profile-form-label">{t("newPassword")}</label>
                          <div className="position-relative">
                            <input
                              type={showPasswords.new ? "text" : "password"}
                              name="newPassword"
                              className="profile-form-control"
                              style={{ paddingRight: "42px" }}
                              placeholder="Enter new password"
                              value={passwords.newPassword}
                              onChange={handlePasswordChange}
                              minLength={6}
                              required
                            />
                            <button
                              type="button"
                              className="btn btn-link position-absolute top-50 end-0 translate-middle-y text-muted text-decoration-none px-3"
                              onClick={() =>
                                setShowPasswords((prev) => ({ ...prev, new: !prev.new }))
                              }
                              aria-label="Toggle new password visibility"
                            >
                              <i className={`fa-solid ${showPasswords.new ? "fa-eye-slash" : "fa-eye"}`} />
                            </button>
                          </div>
                        </div>
                        <div className="col-md-6 profile-form-group">
                          <label className="profile-form-label">{t("confirmNewPassword")}</label>
                          <div className="position-relative">
                            <input
                              type={showPasswords.confirm ? "text" : "password"}
                              name="confirmPassword"
                              className="profile-form-control"
                              style={{ paddingRight: "42px" }}
                              placeholder="Confirm new password"
                              value={passwords.confirmPassword}
                              onChange={handlePasswordChange}
                              minLength={6}
                              required
                            />
                            <button
                              type="button"
                              className="btn btn-link position-absolute top-50 end-0 translate-middle-y text-muted text-decoration-none px-3"
                              onClick={() =>
                                setShowPasswords((prev) => ({
                                  ...prev,
                                  confirm: !prev.confirm,
                                }))
                              }
                              aria-label="Toggle confirm password visibility"
                            >
                              <i
                                className={`fa-solid ${
                                  showPasswords.confirm ? "fa-eye-slash" : "fa-eye"
                                }`}
                              />
                            </button>
                          </div>
                        </div>
                      </div>
                      <div className="profile-save-btn-wrapper">
                        <button
                          type="submit"
                          className="btn-profile-save"
                          disabled={savingPassword}
                        >
                          {savingPassword ? t("updating") : t("updatePassword")}
                        </button>
                      </div>
                    </form>
                  </>
                )}

                {/* TAB 7: Report A Problem (List, Filters, Pagination & Add Report Modal) */}
                {activeTab === "report" && (
                  <>
                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                      <h3 className="profile-card-title mb-0">{t("reportProblem")}</h3>
                      <button
                        type="button"
                        className="booking-modal-primary-btn py-2 px-4"
                        onClick={handleOpenReportModal}
                      >
                        <i className="fa-solid fa-plus me-1" /> Add Report
                      </button>
                    </div>

                    {/* Search & Status Filter */}
                    <div className="row g-2 mb-4">
                      <div className="col-md-7">
                        <div className="position-relative">
                          <i
                            className="fa-solid fa-magnifying-glass position-absolute"
                            style={{
                              left: "14px",
                              top: "50%",
                              transform: "translateY(-50%)",
                              color: "#94a3b8",
                              fontSize: "13.5px",
                            }}
                          />
                          <input
                            type="text"
                            className="profile-form-control"
                            style={{ paddingLeft: "38px" }}
                            placeholder="Search by ticket ID, issue type or description..."
                            value={reportSearchInput}
                            onChange={(e) => setReportSearchInput(e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="col-md-5">
                        <select
                          className="profile-form-control"
                          value={reportStatusFilter}
                          onChange={(e) => {
                            setReportStatusFilter(e.target.value);
                            setReportPage(1);
                          }}
                        >
                          <option value="all">All Status</option>
                          <option value="Pending">Pending</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Resolved">Resolved</option>
                          <option value="Rejected">Rejected</option>
                        </select>
                      </div>
                    </div>

                    {reportsLoading ? (
                      <div className="text-center py-5">
                        <div className="spinner-border text-warning mb-2" role="status">
                          <span className="visually-hidden">Loading...</span>
                        </div>
                      </div>
                    ) : reportsError ? (
                      <div className="alert alert-danger mb-0">{reportsError}</div>
                    ) : reports.length === 0 ? (
                      <div className="text-center p-4 bg-light rounded-3">
                        <i className="fa-regular fa-flag fs-2 text-muted mb-2 d-block" />
                        <h6 className="fw-bold mb-1">No Reports Found</h6>
                        <p className="text-muted small mb-0">
                          Click &ldquo;Add Report&rdquo; to submit an issue with a guesthouse.
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="d-flex flex-column gap-3">
                          {reports.map((rep) => {
                            const repId = rep.id || rep._id;
                            const createdDate = rep.createdAt
                              ? new Date(rep.createdAt).toLocaleDateString(undefined, {
                                  year: "numeric",
                                  month: "short",
                                  day: "numeric",
                                })
                              : "";
                            return (
                              <div className="card border booking-history-card p-3" key={repId}>
                                <div className="d-flex align-items-start justify-content-between flex-wrap gap-2 mb-2">
                                  <div className="d-flex align-items-center flex-wrap gap-2">
                                    {rep.ticketId && (
                                      <span
                                        className="badge rounded-pill px-2 py-1"
                                        style={{
                                          background: "#F6F1E8",
                                          color: "#10312F",
                                          border: "1px solid #eadfcd",
                                        }}
                                      >
                                        #{rep.ticketId}
                                      </span>
                                    )}
                                    <h6 className="fw-bold mb-0" style={{ color: "#10312F" }}>
                                      {rep.issueType}
                                    </h6>
                                  </div>
                                  <span
                                    className={`badge rounded-pill px-3 py-1 ${getReportStatusBadgeClass(
                                      rep.status
                                    )}`}
                                  >
                                    {rep.status}
                                  </span>
                                </div>

                                {rep.guesthouse && (
                                  <div
                                    className="d-flex align-items-center gap-2 p-2 rounded-3 mb-2"
                                    style={{ background: "#fcfaf7", border: "1px solid #ece5d8" }}
                                  >
                                    {rep.guesthouse.image && (
                                      <img
                                        src={rep.guesthouse.image}
                                        alt={rep.guesthouse.name}
                                        style={{
                                          width: "44px",
                                          height: "44px",
                                          borderRadius: "8px",
                                          objectFit: "cover",
                                          flexShrink: 0,
                                        }}
                                      />
                                    )}
                                    <div className="min-w-0">
                                      <div className="fw-semibold small text-dark text-truncate">
                                        {rep.guesthouse.name}
                                      </div>
                                      {rep.guesthouse.address && (
                                        <small className="text-muted d-block text-truncate">
                                          {rep.guesthouse.address}
                                        </small>
                                      )}
                                    </div>
                                  </div>
                                )}

                                <p className="text-secondary small mb-2" style={{ lineHeight: 1.5 }}>
                                  {rep.description}
                                </p>

                                <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
                                  <small className="text-muted">
                                    <i className="fa-regular fa-clock me-1" /> {createdDate}
                                  </small>
                                  {rep.issueImage && (
                                    <a
                                      href={rep.issueImage}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="btn btn-sm btn-outline-secondary rounded-pill px-3"
                                    >
                                      <i className="fa-regular fa-image me-1" /> View Attachment
                                    </a>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {reportPagination.totalItems > 0 && (
                          <div className="booking-pagination-bar mb-0">
                            <div className="d-flex align-items-center flex-wrap gap-3">
                              <span className="pagination-info-text">
                                Page {reportPagination.currentPage} of {reportPagination.totalPages} (
                                {reportPagination.totalItems} reports)
                              </span>
                              <div className="pagination-limit-wrap">
                                <label className="pagination-limit-label" htmlFor="report-limit-select">
                                  Show:
                                </label>
                                <select
                                  id="report-limit-select"
                                  className="pagination-limit-select"
                                  value={reportLimit}
                                  onChange={(e) => {
                                    setReportLimit(Number(e.target.value));
                                    setReportPage(1);
                                  }}
                                >
                                  {[4, 6, 10, 20].map((num) => (
                                    <option key={num} value={num}>
                                      {num}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                            {reportPagination.totalPages > 1 && (
                              <div className="booking-page-controls">
                                <button
                                  type="button"
                                  className="booking-page-btn"
                                  disabled={reportPagination.currentPage <= 1 || reportsLoading}
                                  onClick={() => setReportPage((prev) => Math.max(1, prev - 1))}
                                >
                                  <i className="fa-solid fa-chevron-left" />
                                </button>
                                {getVisiblePageNumbers(
                                  reportPagination.currentPage,
                                  reportPagination.totalPages
                                ).map((pageNum, idx, arr) => {
                                  const prevNum = arr[idx - 1];
                                  const showGap = prevNum && pageNum - prevNum > 1;
                                  return (
                                    <React.Fragment key={pageNum}>
                                      {showGap && <span className="px-1 text-muted">...</span>}
                                      <button
                                        type="button"
                                        className={`booking-page-btn ${
                                          reportPagination.currentPage === pageNum ? "active" : ""
                                        }`}
                                        disabled={reportsLoading}
                                        onClick={() => setReportPage(pageNum)}
                                      >
                                        {pageNum}
                                      </button>
                                    </React.Fragment>
                                  );
                                })}
                                <button
                                  type="button"
                                  className="booking-page-btn"
                                  disabled={
                                    reportPagination.currentPage >= reportPagination.totalPages ||
                                    reportsLoading
                                  }
                                  onClick={() =>
                                    setReportPage((prev) =>
                                      Math.min(reportPagination.totalPages, prev + 1)
                                    )
                                  }
                                >
                                  <i className="fa-solid fa-chevron-right" />
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Rate Us Modal (Triggered from Booking History cards, no guesthouse selector) */}
      {isReviewModalOpen && selectedBookingForReview && (
        <div
          className="modal fade show"
          style={{ display: "block", backgroundColor: "rgba(16, 49, 47, 0.58)", zIndex: 1055 }}
          tabIndex="-1"
          role="dialog"
        >
          <div className="modal-dialog modal-dialog-centered" role="document">
            <div className="modal-content booking-modal-card">
              <div className="checkout-modal-header">
                <div className="checkout-header-top">
                  <div className="d-flex align-items-center gap-3">
                    <span className="report-header-icon">
                      <i className="fa-solid fa-star" />
                    </span>
                    <div>
                      <h4>Rate Your Stay</h4>
                      <p>Share your feedback for {selectedBookingForReview.name}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="checkout-close-btn"
                    onClick={() => setIsReviewModalOpen(false)}
                    aria-label="Close modal"
                  >
                    <i className="fa-solid fa-xmark" />
                  </button>
                </div>
              </div>

              <form onSubmit={handleSubmitReview}>
                <div className="p-4">
                  {/* Selected Guesthouse Preview Card */}
                  <div className="booking-checkout-banner mb-3">
                    <div className="d-flex align-items-center gap-3 min-w-0">
                      <img
                        src={selectedBookingForReview.image || "assets/images/room-img/room-1.jpg"}
                        alt={selectedBookingForReview.name}
                        style={{
                          width: "62px",
                          height: "52px",
                          objectFit: "cover",
                          borderRadius: "10px",
                          border: "1px solid #eadfcd",
                          flexShrink: 0,
                        }}
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = "assets/images/room-img/room-1.jpg";
                        }}
                      />
                      <div className="min-w-0">
                        <div className="booking-checkout-banner-title mb-1 text-truncate">
                          {selectedBookingForReview.name}
                        </div>
                        {(selectedBookingForReview.checkIn || selectedBookingForReview.checkOut) && (
                          <div className="booking-checkout-meta-pills">
                            <span className="booking-checkout-pill">
                              <i className="fa-solid fa-calendar-days" />{" "}
                              {selectedBookingForReview.checkIn || "-"} →{" "}
                              {selectedBookingForReview.checkOut || "-"}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Star Rating Field */}
                  <div className="mb-3">
                    <label className="report-form-label">{t("yourRating")}</label>
                    <div
                      className="d-flex align-items-center justify-content-between px-3 py-2 rounded-3"
                      style={{ background: "#fcfaf7", border: "1px solid #ece5d8" }}
                    >
                      <div className="review-star-picker">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            className={`review-star-btn ${star <= reviewRating ? "active" : ""}`}
                            onClick={() => setReviewRating(star)}
                            aria-label={`Rate ${star} stars`}
                          >
                            <i className={`fa-${star <= reviewRating ? "solid" : "regular"} fa-star`} />
                          </button>
                        ))}
                      </div>
                      <span
                        className="badge rounded-pill px-3 py-2"
                        style={{
                          background: "#F6F1E8",
                          color: "#10312F",
                          border: "1px solid #eadfcd",
                          fontSize: "12.5px",
                        }}
                      >
                        {reviewRating} / 5{" "}
                        {reviewRating === 5
                          ? "· Excellent"
                          : reviewRating === 4
                          ? "· Very Good"
                          : reviewRating === 3
                          ? "· Good"
                          : reviewRating === 2
                          ? "· Fair"
                          : "· Poor"}
                      </span>
                    </div>
                  </div>

                  {/* Review Comment Field */}
                  <div>
                    <label className="report-form-label">{t("yourReview")}</label>
                    <textarea
                      rows={4}
                      className="report-form-control"
                      placeholder="Write your experience about rooms, cleanliness, and hospitality..."
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="booking-modal-footer">
                  <button
                    type="button"
                    className="booking-modal-cancel-btn"
                    onClick={() => setIsReviewModalOpen(false)}
                    disabled={submittingReview}
                  >
                    {t("cancel")}
                  </button>
                  <button
                    type="submit"
                    className="booking-modal-primary-btn"
                    disabled={submittingReview}
                  >
                    {submittingReview ? (
                      <>
                        <i className="fa-solid fa-spinner fa-spin me-2" /> {t("submitting")}
                      </>
                    ) : (
                      <>
                        <i className="fa-solid fa-paper-plane me-1" /> {t("submitReview")}
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Booking Details Modal (Eye Icon View) */}
      {isBookingModalOpen && (
        <div
          className="modal fade show"
          style={{ display: "block", backgroundColor: "rgba(15, 23, 42, 0.6)", zIndex: 1055 }}
          tabIndex="-1"
          role="dialog"
        >
          <div className="modal-dialog modal-dialog-centered modal-lg" role="document">
            <div className="modal-content review-modal-card">
              <div className="review-modal-header align-items-center">
                <div>
                  <h4 className="mb-0 fw-bold">{t("bookingDetailsTitle")}</h4>
                </div>
                <button
                  type="button"
                  className="review-modal-close-btn"
                  onClick={() => setIsBookingModalOpen(false)}
                  aria-label="Close booking details modal"
                >
                  <i className="fa-solid fa-xmark" />
                </button>
              </div>

              <div className="p-4" style={{ maxHeight: "75vh", overflowY: "auto" }}>
                {bookingDetailsLoading ? (
                  <div className="text-center py-5">
                    <div className="spinner-border text-warning mb-2" role="status">
                      <span className="visually-hidden">Loading details...</span>
                    </div>
                    <p className="text-muted mb-0">{t("fetchingBookingDetails")}</p>
                  </div>
                ) : bookingDetailsError ? (
                  <div className="text-center p-4 bg-light rounded-3">
                    <i className="fa-regular fa-circle-exclamation fs-2 text-muted mb-2 d-block" />
                    <h6 className="fw-bold mb-1">Could Not Load Details</h6>
                    <p className="text-muted small mb-0">{bookingDetailsError}</p>
                  </div>
                ) : bookingDetails ? (
                  <div className="d-flex flex-column gap-3">
                    {/* Guesthouse Overview */}
                    <div className="booking-detail-hero">
                      <img
                        src={bookingDetails.guestHouseImg || "assets/images/room-img/room-1.jpg"}
                        alt={bookingDetails.guestHouseName || "Guesthouse"}
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = "assets/images/room-img/room-1.jpg";
                        }}
                      />
                      <div className="flex-grow-1 min-w-0">
                        <div className="d-flex justify-content-between align-items-start gap-2 flex-wrap">
                          <h5 className="fw-bold mb-1">
                            {bookingDetails.guestHouseName || "Guesthouse"}
                          </h5>
                          <span className={`badge ${getBookingBadgeClass(bookingDetails.status)}`}>
                            {bookingDetails.status || "Unknown"}
                          </span>
                        </div>
                        {bookingDetails.guestHouseAddress && (
                          <p className="text-muted small mb-1">
                            <i
                              className="fa-solid fa-location-dot me-1"
                              style={{ color: "#F29E4C" }}
                            />
                            {bookingDetails.guestHouseAddress}
                          </p>
                        )}
                        <div className="text-secondary small">
                          Check-in: <strong>{bookingDetails.checkIn || "-"}</strong> | Check-out:{" "}
                          <strong>{bookingDetails.checkOut || "-"}</strong>
                          {bookingDetails.totalNights
                            ? ` (${bookingDetails.totalNights} Night${
                                bookingDetails.totalNights > 1 ? "s" : ""
                              })`
                            : ""}
                        </div>
                      </div>
                    </div>

                    {/* Stay & Room Info */}
                    <div className="booking-detail-box">
                      <h6 className="fw-bold mb-2">{t("stayRoomInfo")}</h6>
                      <div className="booking-detail-row">
                        <span className="text-muted">{t("roomType")}</span>
                        <span className="fw-semibold">
                          {Array.isArray(bookingDetails.roomType) && bookingDetails.roomType.length > 0
                            ? bookingDetails.roomType.join(", ")
                            : "Standard Room"}
                        </span>
                      </div>
                      <div className="booking-detail-row">
                        <span className="text-muted">Rooms &amp; Guests</span>
                        <span className="fw-semibold">
                          {bookingDetails.room ?? 0} Room(s) • {bookingDetails.guest ?? 0} Guest(s)
                        </span>
                      </div>
                      {bookingDetails.createdAt && (
                        <div className="booking-detail-row">
                          <span className="text-muted">{t("bookedOn")}</span>
                          <span className="fw-semibold">{bookingDetails.createdAt}</span>
                        </div>
                      )}
                    </div>

                    {/* Price Breakdown */}
                    <div className="booking-detail-box">
                      <h6 className="fw-bold mb-2">{t("priceSummary")}</h6>
                      <div className="booking-detail-row">
                        <span className="text-muted">{t("roomAmount")}</span>
                        <span>{currencySymbol}{Number(bookingDetails.amount || 0).toLocaleString()}</span>
                      </div>
                      <div className="booking-detail-row">
                        <span className="text-muted">{t("cleaningFee")}</span>
                        <span>{currencySymbol}{Number(bookingDetails.cleaningFee || 0).toLocaleString()}</span>
                      </div>
                      <div className="booking-detail-row">
                        <span className="text-muted">{t("taxAmount")}</span>
                        <span>{currencySymbol}{Number(bookingDetails.taxAmount || 0).toLocaleString()}</span>
                      </div>
                      {Number(bookingDetails.discount || 0) > 0 && (
                        <div className="booking-detail-row text-success">
                          <span>{t("discount")}</span>
                          <span>-{currencySymbol}{Number(bookingDetails.discount || 0).toLocaleString()}</span>
                        </div>
                      )}
                      <div className="booking-detail-row pt-2">
                        <span className="fw-bold">{t("finalTotal")}</span>
                        <span className="fw-bold fs-6" style={{ color: "#F29E4C" }}>
                          {currencySymbol}{Number(bookingDetails.finalAmount || 0).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {/* Payment & Customer Info */}
                    {bookingDetails.paymentDetails && (
                      <div className="booking-detail-box">
                        <h6 className="fw-bold mb-2">{t("paymentGuestDetails")}</h6>
                        <div className="d-flex align-items-center gap-3 mb-2 pb-2 border-bottom">
                          <img
                            src={
                              bookingDetails.paymentDetails.customerProfileImage ||
                              `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                bookingDetails.paymentDetails.customerName || "Customer"
                              )}&background=10312F&color=fff`
                            }
                            alt={bookingDetails.paymentDetails.customerName || "Customer"}
                            style={{
                              width: "42px",
                              height: "42px",
                              borderRadius: "50%",
                              objectFit: "cover",
                            }}
                            onError={(e) => {
                              e.target.onerror = null;
                              e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                bookingDetails.paymentDetails.customerName || "Customer"
                              )}&background=10312F&color=fff`;
                            }}
                          />
                          <div>
                            <div className="fw-semibold">
                              {bookingDetails.paymentDetails.customerName || "Customer"}
                            </div>
                            {bookingDetails.paymentDetails.customerContact && (
                              <small className="text-muted">
                                {bookingDetails.paymentDetails.customerContact}
                              </small>
                            )}
                          </div>
                        </div>
                        <div className="booking-detail-row">
                          <span className="text-muted">{t("paymentMethod")}</span>
                          <span className="fw-semibold">
                            {bookingDetails.paymentDetails.paymentMethod || "-"}
                          </span>
                        </div>
                        <div className="booking-detail-row">
                          <span className="text-muted">{t("paymentStatus")}</span>
                          <span
                            className={`badge ${getBookingBadgeClass(
                              bookingDetails.paymentDetails.paymentStatus
                            )}`}
                          >
                            {bookingDetails.paymentDetails.paymentStatus || "-"}
                          </span>
                        </div>
                        {bookingDetails.paymentDetails.paymentDate && (
                          <div className="booking-detail-row">
                            <span className="text-muted">{t("paymentDate")}</span>
                            <span className="fw-semibold">
                              {bookingDetails.paymentDetails.paymentDate}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : null}
              </div>

              <div className="review-modal-footer">
                <button
                  type="button"
                  className="btn-profile-save"
                  onClick={() => setIsBookingModalOpen(false)}
                >
                  {t("close")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Report Modal */}
      {isReportModalOpen && (
        <div
          className="modal fade show"
          style={{ display: "block", backgroundColor: "rgba(16, 49, 47, 0.58)", zIndex: 1055 }}
          tabIndex="-1"
          role="dialog"
        >
          <div className="modal-dialog modal-dialog-centered modal-lg" role="document">
            <div className="modal-content booking-modal-card">
              <div className="checkout-modal-header">
                <div className="checkout-header-top">
                  <div className="d-flex align-items-center gap-3">
                    <span className="report-header-icon">
                      <i className="fa-solid fa-headset" />
                    </span>
                    <div>
                      <h4>Report an Issue</h4>
                      <p>Tell us about your stay concern and our support team will assist you promptly.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="checkout-close-btn"
                    onClick={() => setIsReportModalOpen(false)}
                    aria-label="Close report modal"
                  >
                    <i className="fa-solid fa-xmark" />
                  </button>
                </div>
              </div>

              <form onSubmit={handleSubmitReport}>
                <div className="p-4" style={{ maxHeight: "74vh", overflowY: "auto" }}>
                  {reportMetaLoading ? (
                    <div className="text-center py-5">
                      <div className="spinner-border text-warning" role="status" />
                    </div>
                  ) : (
                    <div className="row g-3">
                      <div className="col-md-6">
                        <label className="report-form-label">
                          <i className="fa-solid fa-hotel me-1" style={{ color: "#F29E4C" }} />
                          Select Guesthouse
                        </label>
                        <select
                          className="report-form-control"
                          value={reportGuesthouseId}
                          onChange={(e) => setReportGuesthouseId(e.target.value)}
                          required
                        >
                          <option value="">-- Choose Guesthouse --</option>
                          {guesthouseNames.map((gh) => {
                            const ghId = gh._id || gh.id;
                            return (
                              <option key={ghId} value={ghId}>
                                {gh.name}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div className="col-md-6">
                        <label className="report-form-label">
                          <i className="fa-solid fa-tag me-1" style={{ color: "#F29E4C" }} />
                          Issue Type
                        </label>
                        <select
                          className="report-form-control"
                          value={reportIssueType}
                          onChange={(e) => setReportIssueType(e.target.value)}
                          required
                        >
                          <option value="">-- Choose Issue Type --</option>
                          {issueTypes.map((typeName) => (
                            <option key={typeName} value={typeName}>
                              {typeName}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="col-12">
                        <label className="report-form-label">
                          <i className="fa-solid fa-align-left me-1" style={{ color: "#F29E4C" }} />
                          {t("problemDetails")}
                        </label>
                        <textarea
                          rows={4}
                          className="report-form-control"
                          placeholder="Describe what happened so we can resolve it quickly..."
                          value={reportDescription}
                          onChange={(e) => setReportDescription(e.target.value)}
                          required
                        />
                      </div>

                      <div className="col-12">
                        <label className="report-form-label">
                          <i className="fa-regular fa-image me-1" style={{ color: "#F29E4C" }} />
                          Screenshot / Attachment (Optional)
                        </label>
                        <input
                          id="report-issue-image-input"
                          type="file"
                          accept="image/*"
                          className="d-none"
                          onChange={handleReportImageChange}
                        />
                        {reportImagePreview ? (
                          <div className="report-upload-preview">
                            <div className="d-flex align-items-center gap-3 min-w-0">
                              <img
                                src={reportImagePreview}
                                alt="Issue preview"
                                style={{
                                  width: "76px",
                                  height: "58px",
                                  objectFit: "cover",
                                  borderRadius: "10px",
                                  border: "1px solid #eadfcd",
                                  flexShrink: 0,
                                }}
                              />
                              <div className="min-w-0">
                                <div className="fw-semibold small text-dark text-truncate">
                                  {reportImageFile?.name || "Attached Image"}
                                </div>
                                <small className="text-muted">Ready to upload</small>
                              </div>
                            </div>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger rounded-pill px-3 flex-shrink-0"
                              onClick={() => {
                                setReportImageFile(null);
                                setReportImagePreview("");
                              }}
                            >
                              Remove
                            </button>
                          </div>
                        ) : (
                          <label htmlFor="report-issue-image-input" className="report-upload-box mb-0">
                            <span className="report-upload-icon">
                              <i className="fa-solid fa-cloud-arrow-up" />
                            </span>
                            <span className="fw-semibold small" style={{ color: "#10312F" }}>
                              Click to upload screenshot or photo
                            </span>
                            <small className="text-muted">PNG, JPG, WEBP supported</small>
                          </label>
                        )}
                      </div>

                      {reportSubmitError && (
                        <div className="col-12">
                          <div className="alert alert-danger mb-0">{reportSubmitError}</div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="booking-modal-footer">
                  <button
                    type="button"
                    className="booking-modal-cancel-btn"
                    onClick={() => setIsReportModalOpen(false)}
                    disabled={reportSubmitting}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="booking-modal-primary-btn"
                    disabled={reportSubmitting || reportMetaLoading}
                  >
                    {reportSubmitting ? (
                      <>
                        <i className="fa-solid fa-spinner fa-spin me-2" /> Submitting...
                      </>
                    ) : (
                      <>
                        <i className="fa-solid fa-paper-plane me-1" /> {t("submitReport")}
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      <Footer />
      <FooterCopyRight />
    </>
  );
};

export default MyAccount;