import React, { useState, useRef, useEffect, useCallback } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import Header from "../Header";
import Footer from "../Footer";
import FooterCopyRight from "../FooterCopyRight";
import Swal from "sweetalert2";
import { API_ENDPOINTS } from "../../utils/apiConfig";
import { getCookie, setCookie, removeCookie } from "../../utils/cookieUtils";
import { toggleFavoriteGuestHouse } from "../../api/guesthouseApi";
import {
  getReportIssueTypes,
  getGuesthouseNames,
  getMyReports,
  submitReport,
} from "../../api/reportApi";
import { useLanguage } from "../../context/LanguageContext";

const MyAccount = () => {
  const { lang, t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const fileInputRef = useRef(null);

  // Active tab in the sidebar
  const [activeTab, setActiveTab] = useState("profile");

  useEffect(() => {
    if (location.pathname === "/wallet") {
      setActiveTab("wallet");
    } else if (location.pathname === "/booking-history") {
      setActiveTab("history");
    } else if (location.pathname === "/reviews") {
      setActiveTab("reviews");
    } else if (location.pathname === "/notifications") {
      setActiveTab("notifications");
    } else {
      setActiveTab("profile");
    }
  }, [location.pathname]);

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
    address: "",
    role: "",
    status: ""
  });
  const [profileLoading, setProfileLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  // Password state for "Change Password" tab
  const [passwords, setPasswords] = useState({
    oldPassword: "",
    newPassword: "",
    confirmPassword: ""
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
    window.dispatchEvent(new Event("authChange"));
  };

  // Fetch logged-in user's profile
  const fetchMyProfile = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setProfileLoading(false);
      navigate("/login");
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
  }, [navigate, lang]);

  useEffect(() => {
    fetchMyProfile();
  }, [fetchMyProfile]);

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
      const nextAddress = updated.address ?? trimmedAddress;
      const nextImage = updated.profileImage || avatar;

      setFormData((prev) => ({
        ...prev,
        name: nextName,
        email: nextEmail,
        phone: nextPhone,
        address: nextAddress
      }));
      if (nextImage) setAvatar(nextImage);

      syncUserToStorage({
        id: updated.id,
        name: nextName,
        email: nextEmail,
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
                      className={`profile-nav-btn ${activeTab === "notifications" ? "active" : ""}`}
                      onClick={() => setActiveTab("notifications")}
                    >
                      <span className="profile-nav-icon">
                        <i className="fa-solid fa-bell" />
                      </span>
                      {t("notification")}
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

                {/* TAB 2: Wallet */}
                {activeTab === "wallet" && (
                  <>
                    <h3 className="profile-card-title">My Wallet</h3>
                    <div className="p-4 text-center rounded-3 bg-light mb-4">
                      <p className="text-muted mb-1">Available Balance</p>
                      <h2 className="text-lagoon fw-bold" style={{ color: "#10312F" }}>
                        Rs. 45,200
                      </h2>
                    </div>
                    <h5 className="mb-3 font-semibold text-secondary">Recent Transactions</h5>
                    <div className="table-responsive">
                      <table className="table table-hover">
                        <thead className="table-light">
                          <tr>
                            <th>Transaction ID</th>
                            <th>Date</th>
                            <th>Description</th>
                            <th>Amount</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td>#TXN-84729</td>
                            <td>15 Nov 2026</td>
                            <td>Booking Refund - Sheraton Maldives</td>
                            <td className="text-success">+Rs. 12,143</td>
                            <td><span className="badge bg-success">Completed</span></td>
                          </tr>
                          <tr>
                            <td>#TXN-73910</td>
                            <td>02 Nov 2026</td>
                            <td>Room Reservation - Sun Siyam</td>
                            <td className="text-danger">-Rs. 18,450</td>
                            <td><span className="badge bg-success">Paid</span></td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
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
                                    ${Number(item.price || 0).toLocaleString()}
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
                    <h3 className="profile-card-title">Notifications</h3>
                    <div className="list-group">
                      <div className="list-group-item list-group-item-action d-flex gap-3 py-3">
                        <i className="fa-solid fa-bell text-sunset mt-1" style={{ color: "#F29E4C" }} />
                        <div>
                          <h6 className="mb-0">Booking Confirmed!</h6>
                          <p className="mb-0 text-muted small">Your booking at Bandos Maldives Resort has been confirmed.</p>
                          <small className="text-secondary">2 hours ago</small>
                        </div>
                      </div>
                      <div className="list-group-item list-group-item-action d-flex gap-3 py-3">
                        <i className="fa-solid fa-tag text-sunset mt-1" style={{ color: "#F29E4C" }} />
                        <div>
                          <h6 className="mb-0">Special Promotion</h6>
                          <p className="mb-0 text-muted small">Enjoy up to 25% off on water villas this weekend.</p>
                          <small className="text-secondary">Yesterday</small>
                        </div>
                      </div>
                    </div>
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
                                      ${displayAmount.toLocaleString()}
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

                {/* TAB 6: Change Password */}
                {activeTab === "password" && (
                  <>
                    <h3 className="profile-card-title">{t("changePassword")}</h3>
                    <form onSubmit={handleSavePassword}>
                      <div className="profile-form-group">
                        <label className="profile-form-label">{t("currentPassword")}</label>
                        <input
                          type="password"
                          name="oldPassword"
                          className="profile-form-control"
                          placeholder="Enter current password"
                          value={passwords.oldPassword}
                          onChange={handlePasswordChange}
                          required
                        />
                      </div>
                      <div className="row">
                        <div className="col-md-6 profile-form-group">
                          <label className="profile-form-label">{t("newPassword")}</label>
                          <input
                            type="password"
                            name="newPassword"
                            className="profile-form-control"
                            placeholder="Enter new password"
                            value={passwords.newPassword}
                            onChange={handlePasswordChange}
                            minLength={6}
                            required
                          />
                        </div>
                        <div className="col-md-6 profile-form-group">
                          <label className="profile-form-label">{t("confirmNewPassword")}</label>
                          <input
                            type="password"
                            name="confirmPassword"
                            className="profile-form-control"
                            placeholder="Confirm new password"
                            value={passwords.confirmPassword}
                            onChange={handlePasswordChange}
                            minLength={6}
                            required
                          />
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
                        <span>${Number(bookingDetails.amount || 0).toLocaleString()}</span>
                      </div>
                      <div className="booking-detail-row">
                        <span className="text-muted">{t("cleaningFee")}</span>
                        <span>${Number(bookingDetails.cleaningFee || 0).toLocaleString()}</span>
                      </div>
                      <div className="booking-detail-row">
                        <span className="text-muted">{t("taxAmount")}</span>
                        <span>${Number(bookingDetails.taxAmount || 0).toLocaleString()}</span>
                      </div>
                      {Number(bookingDetails.discount || 0) > 0 && (
                        <div className="booking-detail-row text-success">
                          <span>{t("discount")}</span>
                          <span>-${Number(bookingDetails.discount || 0).toLocaleString()}</span>
                        </div>
                      )}
                      <div className="booking-detail-row pt-2">
                        <span className="fw-bold">{t("finalTotal")}</span>
                        <span className="fw-bold fs-6" style={{ color: "#F29E4C" }}>
                          ${Number(bookingDetails.finalAmount || 0).toLocaleString()}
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