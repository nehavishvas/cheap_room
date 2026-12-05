import React, { useState, useRef, useEffect, useCallback } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import Header from "../Header";
import Footer from "../Footer";
import FooterCopyRight from "../FooterCopyRight";
import Swal from "sweetalert2";
import { API_ENDPOINTS } from "../../utils/apiConfig";
import { getCookie, setCookie, removeCookie } from "../../utils/cookieUtils";
import { getGuestHouses } from "../../api/guesthouseApi";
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

  // Add Review & Rating Modal state
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [guestHouseOptions, setGuestHouseOptions] = useState([]);
  const [loadingGuestHouses, setLoadingGuestHouses] = useState(false);
  const [guestHouseSearch, setGuestHouseSearch] = useState("");
  const [selectedGuestHouse, setSelectedGuestHouse] = useState({ id: "", name: "" });
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [myReviews, setMyReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);

  // Wishlist (Favorites) state
  const [wishlistItems, setWishlistItems] = useState([]);
  const [wishlistLoading, setWishlistLoading] = useState(false);

  // Booking History state
  const [bookings, setBookings] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingsError, setBookingsError] = useState("");
  const [bookingStatusFilter, setBookingStatusFilter] = useState("all");
  const [bookingPage, setBookingPage] = useState(1);
  const [bookingPagination, setBookingPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    limit: 5,
  });

  // Booking Details Modal state
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [bookingDetails, setBookingDetails] = useState(null);
  const [bookingDetailsLoading, setBookingDetailsLoading] = useState(false);
  const [bookingDetailsError, setBookingDetailsError] = useState("");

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
    if (activeTab === "reviews") {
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

  // Fetch logged-in customer's bookings list (5 items per page)
  const fetchBookings = useCallback(async (pageNum = 1, statusVal = "all") => {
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
          limit: 4,
        },
        {
          params: {
            page: pageNum,
            limit: 5,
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
        const limitNum = Number(data.pagination?.limit ?? data.limit ?? 5);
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
      fetchBookings(bookingPage, bookingStatusFilter);
    }
  }, [activeTab, bookingPage, bookingStatusFilter, fetchBookings]);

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

    if (cleanPhone.length !== 10) {
      Swal.fire("Validation Error", "Phone number must be exactly 10 digits.", "warning");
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

  // Open Add Review & Rating Modal and fetch guesthouse list (names + ids)
  const handleOpenReviewModal = async () => {
    setSelectedGuestHouse({ id: "", name: "" });
    setGuestHouseSearch("");
    setReviewRating(5);
    setReviewComment("");
    setIsReviewModalOpen(true);

    try {
      setLoadingGuestHouses(true);
      const res = await getGuestHouses({ lang, page: 1, limit: 100 });
      if (res?.success && Array.isArray(res.data)) {
        setGuestHouseOptions(res.data);
      } else {
        setGuestHouseOptions([]);
      }
    } catch (err) {
      console.error("Error fetching guesthouses for review:", err);
      setGuestHouseOptions([]);
    } finally {
      setLoadingGuestHouses(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();

    if (!selectedGuestHouse.id) {
      Swal.fire("Select Guesthouse", "Please select a guesthouse from the list.", "warning");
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
          guestHouseId: selectedGuestHouse.id,
          rating: Number(reviewRating),
          comment: reviewComment.trim()
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          }
        }
      );

      if (!data?.success) {
        throw new Error(data?.message || "Failed to submit review");
      }

      setIsReviewModalOpen(false);
      await fetchMyReviews();
      Swal.fire({
        icon: "success",
        title: "Review Submitted",
        text: data?.message || "Thank you for sharing your review!",
        confirmButtonColor: "#F29E4C"
      });
    } catch (err) {
      console.error("Add Review error:", err);
      Swal.fire({
        icon: "error",
        title: "Review Failed",
        text: err.response?.data?.message || err.message || "Could not submit your review.",
        confirmButtonColor: "#F29E4C"
      });
    } finally {
      setSubmittingReview(false);
    }
  };

  const filteredGuestHouses = guestHouseOptions.filter((gh) => {
    const ghName = (gh.name || "").toLowerCase();
    return ghName.includes(guestHouseSearch.toLowerCase().trim());
  });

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
                              maxLength={10}
                              className="profile-form-control"
                              placeholder="10-digit phone number"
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

                {/* TAB 3: Reviews */}
                {activeTab === "reviews" && (
                  <>
                    <div className="profile-details-header-row">
                      <h3 className="profile-card-title mb-0 border-0 pb-0">{t("myReviews")}</h3>
                      <button
                        type="button"
                        className="btn-add-review-trigger"
                        onClick={handleOpenReviewModal}
                      >
                        <i className="fa-solid fa-plus" /> {t("addReviewRating")}
                      </button>
                    </div>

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
                          const displayAmount = Number(
                            booking.finalAmount ?? booking.amount ?? 0
                          );
                          return (
                            <div className="card border booking-history-card mb-3 p-3" key={bookingId}>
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
                                      <span className="badge bg-light text-dark border">
                                        {booking.remainingTime}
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
                                  <small className="text-secondary d-block">
                                    Check-in: {booking.checkIn || "-"} | Check-out:{" "}
                                    {booking.checkOut || "-"}
                                  </small>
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
                                  <button
                                    type="button"
                                    className="booking-eye-btn"
                                    title="View Booking Details"
                                    aria-label="View Booking Details"
                                    onClick={() => handleViewBookingDetails(bookingId)}
                                  >
                                    <i className="fa-solid fa-eye" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}

                        {bookingPagination.totalPages > 1 && (
                          <div className="booking-pagination-bar">
                            <span className="text-muted small">
                              Page {bookingPagination.currentPage} of {bookingPagination.totalPages} (
                              {bookingPagination.totalItems} bookings)
                            </span>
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

                {/* TAB 7: Report A Problem */}
                {activeTab === "report" && (
                  <>
                    <h3 className="profile-card-title">{t("reportProblem")}</h3>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        Swal.fire({
                          icon: "success",
                          title: "Report Submitted",
                          text: "Thank you for reporting. Our support team will contact you shortly.",
                          confirmButtonColor: "#F29E4C"
                        });
                      }}
                    >
                      <div className="profile-form-group">
                        <label className="profile-form-label">{t("subject")}</label>
                        <input
                          type="text"
                          className="profile-form-control"
                          placeholder="Brief description of the issue"
                          required
                        />
                      </div>
                      <div className="profile-form-group">
                        <label className="profile-form-label">{t("problemDetails")}</label>
                        <textarea
                          rows={5}
                          className="profile-form-control"
                          placeholder="Please provide details about what happened..."
                          required
                        />
                      </div>
                      <div className="profile-save-btn-wrapper">
                        <button type="submit" className="btn-profile-save">
                          {t("submitReport")}
                        </button>
                      </div>
                    </form>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Add Review & Rating Modal */}
      {isReviewModalOpen && (
        <div
          className="modal fade show"
          style={{ display: "block", backgroundColor: "rgba(15, 23, 42, 0.6)", zIndex: 1055 }}
          tabIndex="-1"
          role="dialog"
        >
          <div className="modal-dialog modal-dialog-centered" role="document">
            <div className="modal-content review-modal-card">
              <div className="review-modal-header">
                <div>
                  <h4 className="mb-1 fw-bold">{t("addReviewRating")}</h4>
                  <p className="text-muted small mb-0">
                    Select a guesthouse and share your stay experience.
                  </p>
                </div>
                <button
                  type="button"
                  className="review-modal-close-btn"
                  onClick={() => setIsReviewModalOpen(false)}
                  aria-label="Close modal"
                >
                  <i className="fa-solid fa-xmark" />
                </button>
              </div>

              <form onSubmit={handleSubmitReview}>
                <div className="modal-body p-4">
                  {/* Search Filter + Guesthouse Names List */}
                  <div className="profile-form-group mb-3">
                    <label className="profile-form-label">{t("selectGuesthouse")}</label>

                    <div className="review-gh-search-wrap mb-2">
                      <i className="fa-solid fa-magnifying-glass" />
                      <input
                        type="text"
                        className="profile-form-control review-gh-search-input"
                        placeholder={t("searchGuesthouseName")}
                        value={guestHouseSearch}
                        onChange={(e) => setGuestHouseSearch(e.target.value)}
                      />
                    </div>

                    <div className="review-gh-list-box">
                      {loadingGuestHouses ? (
                        <div className="text-center py-3 text-muted small">
                          <i className="fa-solid fa-spinner fa-spin me-2" />
                          Loading guesthouses...
                        </div>
                      ) : filteredGuestHouses.length === 0 ? (
                        <div className="text-center py-3 text-muted small">
                          No guesthouses found.
                        </div>
                      ) : (
                        filteredGuestHouses.map((gh) => {
                          const ghId = gh.id || gh._id;
                          const ghName = gh.name || "Guesthouse";
                          const isSelected = selectedGuestHouse.id === ghId;
                          return (
                            <button
                              key={ghId}
                              type="button"
                              className={`review-gh-option-btn ${isSelected ? "selected" : ""}`}
                              onClick={() =>
                                setSelectedGuestHouse({ id: ghId, name: ghName })
                              }
                            >
                              <span>{ghName}</span>
                              {isSelected && <i className="fa-solid fa-circle-check" />}
                            </button>
                          );
                        })
                      )}
                    </div>

                    {selectedGuestHouse.name && (
                      <small className="text-teal d-block mt-2 fw-semibold">
                        Selected: {selectedGuestHouse.name}
                      </small>
                    )}
                  </div>

                  {/* Star Rating Field */}
                  <div className="profile-form-group mb-3">
                    <label className="profile-form-label">{t("yourRating")}</label>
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
                      <span className="review-rating-text">{reviewRating} / 5</span>
                    </div>
                  </div>

                  {/* Review Comment Field */}
                  <div className="profile-form-group mb-0">
                    <label className="profile-form-label">{t("yourReview")}</label>
                    <textarea
                      rows={4}
                      className="profile-form-control"
                      placeholder="Write your experience about rooms, cleanliness, and hospitality..."
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="review-modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline-secondary rounded-pill px-4"
                    onClick={() => setIsReviewModalOpen(false)}
                    disabled={submittingReview}
                  >
                    {t("cancel")}
                  </button>
                  <button
                    type="submit"
                    className="btn-profile-save"
                    disabled={submittingReview}
                  >
                    {submittingReview ? t("submitting") : t("submitReview")}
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

      <Footer />
      <FooterCopyRight />
    </>
  );
};

export default MyAccount;