import React, { useState, useEffect, useRef } from "react";
import { Link, useSearchParams, useParams, useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import Header from "../Header";
import Footer from "../Footer";
import FooterCopyRight from "../FooterCopyRight";
import { getCookie } from "../../utils/cookieUtils";
import {
  getGuestHouseDetails,
  toggleFavoriteGuestHouse,
  getGuestHouseReviews,
  getFavoritesList,
} from "../../api/guesthouseApi";
import {
  getAvailableRooms,
  getBookingSummary,
  getPaymentMethods,
  createBooking,
  createBmlPaymentSession,
} from "../../api/bookingApi";
import {
  getCustomerPromosList,
  applyPromoCode,
  removePromoCode,
  getRecommendedPromos,
  showCustomerPromoDetails,
} from "../../api/promoApi";
import { useLanguage } from "../../context/LanguageContext";
import { useCurrency } from "../../context/CurrencyContext";

// Simple Room Photo Slider Component for multiple room images
const RoomPhotoSlider = ({ photos, primaryPhoto, roomNo, title }) => {
  const imageList =
    Array.isArray(photos) && photos.length > 0
      ? photos
      : primaryPhoto
      ? [primaryPhoto]
      : ["assets/images/room-img/room-1.jpg"];

  const [currentIdx, setCurrentIdx] = useState(0);

  const handlePrev = (e) => {
    e.stopPropagation();
    setCurrentIdx((prev) => (prev - 1 + imageList.length) % imageList.length);
  };

  const handleNext = (e) => {
    e.stopPropagation();
    setCurrentIdx((prev) => (prev + 1) % imageList.length);
  };

  return (
    <div className="room-card-photo-wrap">
      <img
        src={imageList[currentIdx]}
        alt={`${title} - Photo ${currentIdx + 1}`}
        onError={(e) => {
          e.target.onerror = null;
          e.target.src = "assets/images/room-img/room-1.jpg";
        }}
      />

      {roomNo && <span className="room-badge-tag">Room #{roomNo}</span>}

      {imageList.length > 1 && (
        <>
          <button
            type="button"
            className="room-card-slider-btn prev"
            onClick={handlePrev}
            aria-label="Previous room photo"
          >
            <i className="fa-solid fa-chevron-left" />
          </button>
          <button
            type="button"
            className="room-card-slider-btn next"
            onClick={handleNext}
            aria-label="Next room photo"
          >
            <i className="fa-solid fa-chevron-right" />
          </button>

          <span className="room-photo-counter">
            {currentIdx + 1} / {imageList.length}
          </span>

          <div className="room-photo-dots">
            {imageList.map((_, idx) => (
              <button
                key={idx}
                type="button"
                className={`room-photo-dot ${currentIdx === idx ? "active" : ""}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentIdx(idx);
                }}
                aria-label={`Go to photo ${idx + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};

const getDefaultDates = () => {
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  return {
    todayStr: today.toISOString().split("T")[0],
    tomorrowStr: tomorrow.toISOString().split("T")[0],
  };
};

const GuesthouseDetails = () => {
  const [searchParams] = useSearchParams();
  const params = useParams();
  const navigate = useNavigate();
  const guesthouseId = searchParams.get("id") || params.id;

  const [guesthouse, setGuesthouse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { lang, t } = useLanguage();
  const { currencySymbol, isLocal } = useCurrency();

  const [activeTab, setActiveTab] = useState("Rooms");
  const [galleryMode, setGalleryMode] = useState("mosaic");
  const [sliderIndex, setSliderIndex] = useState(0);
  const [isWishlist, setIsWishlist] = useState(false);
  const [favoriteLoading, setFavoriteLoading] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const shareMenuRef = useRef(null);
  const [reviewsData, setReviewsData] = useState({
    count: 0,
    averageRating: 0,
    ratingDistribution: null,
    reviews: [],
  });
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsError, setReviewsError] = useState("");

  const { todayStr } = getDefaultDates();

  // Booking Widget State (starts empty so user filters dates & guests first)
  const [selectedRoomIds, setSelectedRoomIds] = useState([]);
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [adultsCount, setAdultsCount] = useState(0);
  const [childrenCount, setChildrenCount] = useState(0);

  // API #17 Available Rooms State
  const [availableRoomsList, setAvailableRoomsList] = useState(null);
  const [availableRoomsCount, setAvailableRoomsCount] = useState(0);
  const [availableRoomsLoading, setAvailableRoomsLoading] = useState(false);
  const [availableRoomsError, setAvailableRoomsError] = useState("");
  const [availableRoomsMessage, setAvailableRoomsMessage] = useState("");

  // API #18 Booking Summary & Promo State
  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [appliedPromoCode, setAppliedPromoCode] = useState("");
  const [availablePromos, setAvailablePromos] = useState([]);
  const [recommendedPromo, setRecommendedPromo] = useState(null);
  const [promoApplying, setPromoApplying] = useState(false);
  const [promoError, setPromoError] = useState("");
  const [bookingSummary, setBookingSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState("");

  // Auth Redirect Prompt & Checkout Modals State (API #19 & #20)
  const [isLoginGateOpen, setIsLoginGateOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState(1); // 1: Payment | 2: Confirmed
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [paymentMethodsLoading, setPaymentMethodsLoading] = useState(false);
  const [paymentMethodsError, setPaymentMethodsError] = useState("");
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState("");
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [createdBooking, setCreatedBooking] = useState(null);

  // Fetch guesthouse details by ID
  const fetchDetails = async () => {
    if (!guesthouseId) {
      setLoading(false);
      setError("No guesthouse ID provided. Please select a guesthouse from the list.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      const res = await getGuestHouseDetails(guesthouseId, lang);

      if (res?.success && res?.data) {
        setGuesthouse(res.data);
        setSliderIndex(0);
        const initialFav = Boolean(
          res.data.isFavorite ?? res.data.isFavorited ?? res.data.isWishlisted
        );
        setIsWishlist(initialFav);

        // Sync wishlist status from customer favorites list when logged in
        const token = getAuthToken();
        if (token) {
          getFavoritesList(token)
            .then((favRes) => {
              if (favRes?.success && Array.isArray(favRes.data)) {
                const targetId = String(res.data.id || res.data._id || guesthouseId);
                const found = favRes.data.some(
                  (item) => String(item.id || item._id) === targetId
                );
                setIsWishlist(found);
              }
            })
            .catch(() => {});
        }
        setAvailableRoomsList(null);
        setAvailableRoomsCount(0);
        setAvailableRoomsError("");
        setAvailableRoomsMessage("");
        setSelectedRoomIds([]);
        setBookingSummary(null);
        setSummaryError("");
        setAppliedPromoCode("");
        setPromoCodeInput("");
      } else {
        setGuesthouse(null);
        setError(res?.message || "Guesthouse details not found.");
      }
    } catch (err) {
      console.error("Error fetching guesthouse details:", err);
      setGuesthouse(null);
      setError(
        err.response?.data?.message ||
          err.message ||
          "Failed to load guesthouse details. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetails();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guesthouseId, lang]);

  // Fetch guesthouse reviews from public reviews API (no token required)
  const fetchGuesthouseReviews = async () => {
    if (!guesthouseId) return;

    try {
      setReviewsLoading(true);
      setReviewsError("");
      const res = await getGuestHouseReviews(guesthouseId, lang);

      if (res?.success) {
        const list = Array.isArray(res.reviews) ? res.reviews : [];
        setReviewsData({
          count: Number(res.count ?? list.length),
          averageRating: Number(res.averageRating || 0),
          ratingDistribution: res.ratingDistribution || null,
          reviews: list,
        });
      } else {
        setReviewsData({
          count: 0,
          averageRating: 0,
          ratingDistribution: null,
          reviews: [],
        });
        setReviewsError(res?.message || "Failed to load reviews.");
      }
    } catch (err) {
      console.error("Error fetching guesthouse reviews:", err);
      setReviewsData({
        count: 0,
        averageRating: 0,
        ratingDistribution: null,
        reviews: [],
      });
      setReviewsError(
        err.response?.data?.message || err.message || "Failed to load reviews."
      );
    } finally {
      setReviewsLoading(false);
    }
  };

  useEffect(() => {
    fetchGuesthouseReviews();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guesthouseId, lang]);

  const getAuthToken = () => {
    const token = getCookie("token") || localStorage.getItem("token");
    return token && token !== "undefined" && token !== "null" ? token : null;
  };

  // Check if dates are valid
  const hasValidDates = () =>
    Boolean(checkIn && checkOut && new Date(checkOut) > new Date(checkIn));

  // API #17: Live filter Available Rooms whenever valid dates AND at least 1 adult are selected
  useEffect(() => {
    if (!guesthouseId || !hasValidDates() || adultsCount < 1) {
      setAvailableRoomsList(null);
      setAvailableRoomsCount(0);
      setAvailableRoomsError("");
      setAvailableRoomsMessage("");
      setSelectedRoomIds([]);
      setBookingSummary(null);
      setSummaryError("");
      return;
    }

    const token = getAuthToken();
    if (!token) {
      setIsLoginGateOpen(true);
      return;
    }

    let isCancelled = false;

    const loadAvailableRooms = async () => {
      try {
        setAvailableRoomsLoading(true);
        setAvailableRoomsError("");
        setAvailableRoomsMessage("");
        setSelectedRoomIds([]);
        setBookingSummary(null);
        setSummaryError("");

        const res = await getAvailableRooms(
          {
            guesthouseId,
            checkIn,
            checkOut,
            num_of_adults: adultsCount,
            num_of_child: Math.max(0, childrenCount),
          },
          token
        );

        if (isCancelled) return;

        if (res?.success) {
          const flat = normalizeAvailableRooms(res.data);
          setAvailableRoomsList(flat);
          setAvailableRoomsCount(Number(res.NoOfRooms ?? flat.length));
          setAvailableRoomsMessage(res?.message || "");
        } else {
          setAvailableRoomsList([]);
          setAvailableRoomsCount(0);
          setAvailableRoomsError(res?.message || "");
        }
      } catch (err) {
        if (isCancelled) return;
        if (err.response?.status === 401 || err.response?.status === 403) {
          setAvailableRoomsList(null);
          return;
        }
        setAvailableRoomsList([]);
        setAvailableRoomsCount(0);
        setAvailableRoomsError(err.response?.data?.message || err.message || "");
      } finally {
        if (!isCancelled) {
          setAvailableRoomsLoading(false);
        }
      }
    };

    loadAvailableRooms();
    return () => {
      isCancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guesthouseId, checkIn, checkOut, adultsCount, childrenCount]);

  // API #18: Automatically recalculate Booking Summary when selected rooms, dates, guests, or promo changes
  useEffect(() => {
    if (
      !guesthouseId ||
      selectedRoomIds.length === 0 ||
      !hasValidDates() ||
      availableRoomsError
    ) {
      setBookingSummary(null);
      setSummaryError("");
      return;
    }

    const token = getAuthToken();
    if (!token) {
      setBookingSummary(null);
      return;
    }

    let isCancelled = false;

    const loadSummary = async () => {
      try {
        setSummaryLoading(true);
        setSummaryError("");
        const payload = {
          guesthouseId,
          roomId: selectedRoomIds,
          checkIn,
          checkOut,
          guest: Math.max(1, adultsCount + childrenCount),
          ...(appliedPromoCode ? { promoCode: appliedPromoCode } : {}),
        };

        const res = await getBookingSummary(payload, token);
        if (isCancelled) return;

        if (res?.success && res?.data) {
          setBookingSummary(res.data);
          setSummaryError("");
        } else {
          setBookingSummary(null);
          setSummaryError(res?.message || "");
        }
      } catch (err) {
        if (isCancelled) return;
        const errMsg = err.response?.data?.message || err.message || "";
        setBookingSummary(null);
        setSummaryError(errMsg);
        if (appliedPromoCode) {
          setAppliedPromoCode("");
          setPromoError(
            errMsg ||
              (err.response?.status === 403
                ? "You are not eligible for this promo code."
                : "This promo code could not be applied.")
          );
        }
      } finally {
        if (!isCancelled) {
          setSummaryLoading(false);
        }
      }
    };

    loadSummary();
    return () => {
      isCancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    guesthouseId,
    selectedRoomIds,
    checkIn,
    checkOut,
    adultsCount,
    childrenCount,
    appliedPromoCode,
    availableRoomsError,
  ]);

  // Helper: Merge & deduplicate facilities + amenities (supports objects or strings)
  const getCombinedFacilities = (facilitiesArr = [], amenitiesArr = []) => {
    const raw = [...(facilitiesArr || []), ...(amenitiesArr || [])];
    const map = new Map();
    raw.forEach((item) => {
      if (typeof item === "string") {
        const cleanName = item.trim();
        if (cleanName && !map.has(cleanName)) {
          map.set(cleanName, { id: cleanName, name: cleanName });
        }
      } else if (item && item.name && !map.has(item.name)) {
        map.set(item.name, item);
      }
    });
    return Array.from(map.values());
  };

  const normalizeAvailableRooms = (categories = []) => {
    if (!Array.isArray(categories)) return [];
    const flatRooms = [];
    categories.forEach((cat) => {
      const catName = cat.category_name || cat.name || "Room";
      const catId = cat.category_id || cat.id || cat._id;
      const catRooms = Array.isArray(cat.rooms) ? cat.rooms : [];
      catRooms.forEach((r) => {
        const imgs = Array.isArray(r.images)
          ? r.images
          : Array.isArray(r.photos)
          ? r.photos
          : [];
        flatRooms.push({
          id: r.room_id || r.id || r._id,
          roomCategory: { id: catId, name: catName },
          description: r.room_description ?? r.description ?? "",
          pricePerNight: r.price_per_night ?? r.pricePerNight ?? 0,
          priceWeekly: r.price_weekly ?? r.priceWeekly,
          priceMonthly: r.price_monthly ?? r.priceMonthly,
          touristPricePerNight: r.tourist_price_per_night ?? r.touristPricePerNight,
          touristPriceWeekly: r.tourist_price_weekly ?? r.touristPriceWeekly,
          touristPriceMonthly: r.tourist_price_monthly ?? r.touristPriceMonthly,
          capacity: r.capacity,
          num_of_adults: r.num_of_adults,
          num_of_child: r.num_of_child,
          bedType: r.bed ? { name: r.bed } : r.bedType || null,
          facilities: Array.isArray(r.facilities) ? r.facilities : [],
          amenities: Array.isArray(r.amenities) ? r.amenities : [],
          photos: imgs,
          primaryPhoto: imgs[0] || r.primaryPhoto || null,
          roomNo: r.roomNo,
        });
      });
    });
    return flatRooms;
  };

  // Calculate nights dynamically from checkIn and checkOut
  const calculateNights = () => {
    if (!checkIn || !checkOut) return 0;
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    const diffMs = end.getTime() - start.getTime();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 0;
  };

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (shareMenuRef.current && !shareMenuRef.current.contains(e.target)) {
        setIsShareOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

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
    bookingSummary?.subtotal ??
      bookingSummary?.subTotal ??
      bookingSummary?.basePrice ??
      bookingSummary?.amount ??
      0
  );
  useEffect(() => {
    const token = getAuthToken();
    if (!token || summarySubtotal <= 0) {
      setRecommendedPromo(bookingSummary?.recommendedPromo || null);
      return;
    }
    let isCancelled = false;
    getRecommendedPromos({ subtotal: summarySubtotal }, token)
      .then((res) => {
        if (isCancelled) return;
        const rec =
          res?.data?.recommendedPromo || bookingSummary?.recommendedPromo || null;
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
          setRecommendedPromo(bookingSummary?.recommendedPromo || null);
        }
      });
    return () => {
      isCancelled = true;
    };
  }, [summarySubtotal, bookingSummary?.recommendedPromo]);

  const handleShareClick = () => {
    setIsShareOpen((prev) => !prev);
  };

  const handleCopyShareLink = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => {
      setCopiedLink(false);
      setIsShareOpen(false);
    }, 1500);
  };

  const handleToggleFavorite = async () => {
    const token = getAuthToken();
    if (!token) {
      setIsLoginGateOpen(true);
      return;
    }

    const targetId = guesthouse?.id || guesthouse?._id || guesthouseId;
    if (!targetId || favoriteLoading) return;

    try {
      setFavoriteLoading(true);
      const res = await toggleFavoriteGuestHouse(targetId, token);

      if (!res?.success) {
        throw new Error(res?.message || "Could not update favorite.");
      }

      const msgLower = (res?.message || "").toLowerCase();
      const nextState =
        res?.isFavorite ??
        res?.isFavorited ??
        res?.added ??
        res?.data?.isFavorite ??
        (msgLower.includes("removed")
          ? false
          : msgLower.includes("added")
          ? true
          : !isWishlist);

      setIsWishlist(Boolean(nextState));
    } catch (err) {
      console.error("Favorite toggle error:", err);
    } finally {
      setFavoriteLoading(false);
    }
  };

  const renderStars = (count) => {
    const stars = [];
    const numericCount = Number(count) || 0;
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <i
          key={i}
          className={`fa-${i <= numericCount ? "solid" : "regular"} fa-star`}
        />
      );
    }
    return stars;
  };

  // Loading state
  if (loading) {
    return (
      <>
        <Header />
        <section className="breadcrumbs-main-info-area">
          <div className="container">
            <div className="breadcrumbs-main-content">
              <h2>Guesthouse Details</h2>
              <ul>
                <li>
                  <Link to="/">Home</Link>
                </li>
                <li>
                  <i className="fas fa-angle-right" />
                </li>
                <li>
                  <Link to="/room-list">Guesthouses</Link>
                </li>
                <li>
                  <i className="fas fa-angle-right" />
                </li>
                <li>Loading...</li>
              </ul>
            </div>
          </div>
        </section>
        <section className="room-details-info-area">
          <div className="container">
            <div className="room-empty-state my-5">
              <div className="spinner-border text-warning mb-3" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
              <h3>{t("loadingDetails")}</h3>
              <p>{t("loadingDetailsSub")}</p>
            </div>
          </div>
        </section>
        <Footer />
        <FooterCopyRight />
      </>
    );
  }

  // Error or empty state
  if (error || !guesthouse) {
    return (
      <>
        <Header />
        <section className="breadcrumbs-main-info-area">
          <div className="container">
            <div className="breadcrumbs-main-content">
              <h2>Guesthouse Details</h2>
              <ul>
                <li>
                  <Link to="/">Home</Link>
                </li>
                <li>
                  <i className="fas fa-angle-right" />
                </li>
                <li>
                  <Link to="/room-list">Guesthouses</Link>
                </li>
              </ul>
            </div>   
          </div>
        </section>
        <section className="room-details-info-area">
          <div className="container">
            <div className="room-empty-state my-5">
              <div className="empty-state-icon-circle">
                <i className="fa-solid fa-triangle-exclamation" />
              </div>
              <h3>{t("unableLoadGuesthouse")}</h3>
              <p>{error || "Guesthouse details could not be found."}</p>
              <div className="d-flex justify-content-center gap-3 mt-3">
                {guesthouseId && (
                  <button type="button" className="btn-reset" onClick={fetchDetails}>
                    <i className="fa-solid fa-rotate-right me-1" /> {t("tryAgain")}
                  </button>
                )}
                <Link to="/room-list" className="btn-reset text-decoration-none">
                  <i className="fa-solid fa-arrow-left me-1" /> {t("backToList")}
                </Link>
              </div>
            </div>
          </div>
        </section>
        <Footer />
        <FooterCopyRight />
      </>
    );
  }

  // Derived values from API response
  const title = guesthouse.name || "Guesthouse";
  const propertyTypeName =
    typeof guesthouse.propertyType?.name === "object"
      ? guesthouse.propertyType?.name?.en
      : guesthouse.propertyType?.name;

  const galleryImages =
    Array.isArray(guesthouse.guestHouseImage) && guesthouse.guestHouseImage.length > 0
      ? guesthouse.guestHouseImage
      : guesthouse.primaryImage
      ? [guesthouse.primaryImage]
      : [];

  const publicRooms = Array.isArray(guesthouse.rooms) ? guesthouse.rooms : [];
  const roomsList = availableRoomsList !== null ? availableRoomsList : publicRooms;
  const selectedCheckoutRooms = roomsList.filter((r) =>
    selectedRoomIds.includes(r.id || r._id)
  );

  const propertyFacilities = getCombinedFacilities(
    guesthouse.facilities,
    guesthouse.amenities
  );
  const propertyRules = Array.isArray(guesthouse.propertyRules)
    ? guesthouse.propertyRules
    : [];

  const nights = calculateNights();
  const getRoomNightlyPrice = (room) =>
    isLocal
      ? Number(room?.pricePerNight ?? 0)
      : Number(room?.touristPricePerNight ?? room?.pricePerNight ?? 0);
  const getRoomWeeklyPrice = (room) =>
    isLocal
      ? room?.priceWeekly
      : room?.touristPriceWeekly ?? room?.priceWeekly;
  const getRoomMonthlyPrice = (room) =>
    isLocal
      ? room?.priceMonthly
      : room?.touristPriceMonthly ?? room?.priceMonthly;

  const guesthouseDisplayPrice = isLocal
    ? Number(guesthouse.startingPrice ?? guesthouse.price ?? 0)
    : Number(guesthouse.touristPrice ?? guesthouse.startingPrice ?? guesthouse.price ?? 0);

  const startingNightlyRate =
    roomsList.length > 0
      ? getRoomNightlyPrice(roomsList[0]) || guesthouseDisplayPrice
      : guesthouseDisplayPrice;

  // Extract main booking summary values from API #18 response
  const summaryNights = Number(
    bookingSummary?.totalNights ?? bookingSummary?.nights ?? nights
  );
  const summaryRoomTotal = Number(
    bookingSummary?.totalRoomPrice ??
      bookingSummary?.basePrice ??
      bookingSummary?.roomTotal ??
      bookingSummary?.amount ??
      (Array.isArray(bookingSummary?.rooms)
        ? bookingSummary.rooms.reduce(
            (sum, r) => sum + Number(r.totalRoomPrice || 0),
            0
          )
        : 0)
  );
  const summaryCleaningFee = Number(bookingSummary?.cleaningFee ?? 0);
  const summaryTaxPercent = Number(bookingSummary?.taxPercent ?? 0);
  const summaryTaxAmount = Number(
    bookingSummary?.taxAmount ?? bookingSummary?.taxes ?? 0
  );
  const summaryDiscount = Number(
    bookingSummary?.discountAmount ?? bookingSummary?.discount ?? 0
  );
  const summaryFinalTotal = Number(
    bookingSummary?.finalAmount ??
      bookingSummary?.totalAmount ??
      bookingSummary?.totalPrice ??
      0
  );

  // Gate: Reserve button & Checkout only unlock when previous steps are error-free
  const isAuthenticated = Boolean(getAuthToken());
  const isAvailabilityVerified =
    isAuthenticated &&
    hasValidDates() &&
    !availableRoomsLoading &&
    !availableRoomsError &&
    availableRoomsList !== null;
  const canProceedToReserve =
    isAvailabilityVerified &&
    roomsList.length > 0 &&
    selectedRoomIds.length > 0 &&
    !summaryLoading &&
    !summaryError &&
    Boolean(bookingSummary);

  // API #17: Manual Check / Refresh Available Rooms by dates & guests (requires login token)
  // Check Availability handled automatically by useEffect when dates + adults >= 1 are selected

  // Multi-room toggle selection: supports selecting multiple rooms & clicking again to deselect
  const handleToggleRoomSelection = (roomId) => {
    const token = getAuthToken();
    if (!token) {
      setIsLoginGateOpen(true);
      return;
    }
    if (!isAvailabilityVerified) return;

    setSelectedRoomIds((prev) =>
      prev.includes(roomId)
        ? prev.filter((id) => id !== roomId)
        : [...prev, roomId]
    );
  };

  const handleApplyPromo = async (overrideCode) => {
    const token = getAuthToken();
    if (!token) {
      setIsLoginGateOpen(true);
      return;
    }
    if (selectedRoomIds.length === 0 || availableRoomsError) return;

    const cleanCode = String(overrideCode ?? promoCodeInput).trim().toUpperCase();
    if (!cleanCode) return;

    try {
      setPromoApplying(true);
      setPromoError("");
      const baseAmt = Number(
        bookingSummary?.subtotal ??
          bookingSummary?.subTotal ??
          bookingSummary?.basePrice ??
          bookingSummary?.amount ??
          bookingSummary?.totalAmount ??
          bookingSummary?.finalAmount ??
          0
      );
      const taxPct = Number(bookingSummary?.taxPercent ?? 0);
      const cleanFee = Number(bookingSummary?.cleaningFee ?? 0);
      const res = await applyPromoCode(
        {
          promoCode: cleanCode,
          subtotal: baseAmt,
          taxPercent: taxPct,
          cleaningFee: cleanFee,
        },
        token
      );
      if (res?.success) {
        setPromoCodeInput(cleanCode);
        setAppliedPromoCode(cleanCode);
        setSummaryError("");
        if (res?.data) {
          setBookingSummary((prev) => ({ ...(prev || {}), ...res.data }));
        }
      } else {
        setAppliedPromoCode("");
        setPromoError(res?.message || "Invalid promo code.");
      }
    } catch (err) {
      setAppliedPromoCode("");
      const status = err.response?.status;
      setPromoError(
        err.response?.data?.message ||
          (status === 403
            ? "This promo code is not assigned to your account."
            : err.message || "Invalid promo code.")
      );
    } finally {
      setPromoApplying(false);
    }
  };

  const handleClearPromo = async () => {
    const token = getAuthToken();
    const baseAmt = Number(
      bookingSummary?.subtotal ??
        bookingSummary?.subTotal ??
        bookingSummary?.basePrice ??
        bookingSummary?.amount ??
        0
    );
    const taxPct = Number(bookingSummary?.taxPercent ?? 0);
    const cleanFee = Number(bookingSummary?.cleaningFee ?? 0);

    setPromoCodeInput("");
    setAppliedPromoCode("");
    setPromoError("");
    setSummaryError("");

    if (token && baseAmt > 0) {
      try {
        setPromoApplying(true);
        const res = await removePromoCode(
          { subtotal: baseAmt, taxPercent: taxPct, cleaningFee: cleanFee },
          token
        );
        if (res?.success && res?.data) {
          setBookingSummary((prev) => ({ ...(prev || {}), ...res.data }));
        }
      } catch {
        // Summary effect will also refresh without promoCode
      } finally {
        setPromoApplying(false);
      }
    }
  };

  // Live filter handler: requires login to filter dates/guests; resets rooms if dates are cleared
  const handleStayFilterChange = (field, value) => {
    const token = getAuthToken();
    if (!token) {
      setIsLoginGateOpen(true);
      return;
    }

    if (field === "checkIn") {
      setCheckIn(value);
      if (!value || (checkOut && new Date(checkOut) <= new Date(value))) {
        setCheckOut("");
        setAvailableRoomsList(null);
        setAvailableRoomsCount(0);
        setAvailableRoomsError("");
        setAvailableRoomsMessage("");
        setSelectedRoomIds([]);
        setBookingSummary(null);
        setSummaryError("");
      }
    } else if (field === "checkOut") {
      setCheckOut(value);
      if (!value || !checkIn) {
        setAvailableRoomsList(null);
        setAvailableRoomsCount(0);
        setAvailableRoomsError("");
        setAvailableRoomsMessage("");
        setSelectedRoomIds([]);
        setBookingSummary(null);
        setSummaryError("");
      }
    } else if (field === "adults") {
      setAdultsCount(value);
    } else if (field === "children") {
      setChildrenCount(value);
    }
  };

  // API #19: Reserve Guesthouse -> fetch payment methods & open Payment Modal (only when previous steps succeeded)
  const handleReserveClick = async () => {
    const token = getAuthToken();
    if (!token) {
      setIsLoginGateOpen(true);
      return;
    }

    if (!canProceedToReserve) {
      return;
    }

    setCheckoutStep(1);
    setCreatedBooking(null);
    setPaymentMethodsError("");
    setPaymentMethods([]);
    setSelectedPaymentMethod("");
    setIsCheckoutOpen(true);

    try {
      setPaymentMethodsLoading(true);
      const res = await getPaymentMethods(token);
      if (res?.success && Array.isArray(res.data)) {
        setPaymentMethods(res.data);
        if (res.data.length > 0) {
          setSelectedPaymentMethod(res.data[0].name);
        }
      } else {
        setPaymentMethodsError(res?.message || "");
      }
    } catch (err) {
      setPaymentMethodsError(err.response?.data?.message || err.message || "");
    } finally {
      setPaymentMethodsLoading(false);
    }
  };

  // API #20 / #25: Confirm & Pay -> BML Checkout Redirect or Standard Create Booking
  const handleConfirmBooking = async () => {
    const token = getAuthToken();
    if (!token) {
      setIsCheckoutOpen(false);
      setIsLoginGateOpen(true);
      return;
    }

    if (!selectedPaymentMethod || !canProceedToReserve || paymentMethodsError) {
      return;
    }

    const isBmlSelected = String(selectedPaymentMethod).trim().toLowerCase() === "bml";

    try {
      setBookingSubmitting(true);

      if (isBmlSelected) {
        const redirectUrl = `${window.location.origin}/booking-status`;
        const bmlRes = await createBmlPaymentSession(
          {
            guesthouseId,
            roomId: selectedRoomIds,
            checkIn,
            checkOut,
            guest: Math.max(1, adultsCount + childrenCount),
            discount: summaryDiscount,
            totalPrice: summaryFinalTotal,
            currency: "MVR",
            redirectUrl,
            ...(appliedPromoCode ? { promoCode: appliedPromoCode } : {}),
          },
          token
        );

        if (bmlRes?.success && bmlRes?.data?.paymentUrl) {
          const pendingBml = {
            bookingId: bmlRes.data.bookingId || "",
            transactionId: bmlRes.data.transactionId || "",
            guesthouseId,
            guesthouseName: title,
          };
          localStorage.setItem("bml_pending_payment", JSON.stringify(pendingBml));
          sessionStorage.setItem("bml_pending_payment", JSON.stringify(pendingBml));
          window.location.href = bmlRes.data.paymentUrl;
          return;
        }

        Swal.fire({
          icon: "error",
          text: bmlRes?.message || "",
          confirmButtonColor: "#F29E4C",
        });
        return;
      }

      const res = await createBooking(
        {
          guesthouseId,
          roomId: selectedRoomIds,
          checkIn,
          checkOut,
          guest: Math.max(1, adultsCount + childrenCount),
          discount: summaryDiscount,
          totalPrice: summaryFinalTotal,
          paymentMethod: selectedPaymentMethod,
          ...(appliedPromoCode ? { promoCode: appliedPromoCode } : {}),
        },
        token
      );

      if (res?.success && res?.data) {
        setCreatedBooking(res.data);
        setCheckoutStep(2);
      } else {
        Swal.fire({
          icon: "error",
          text: res?.message || "",
          confirmButtonColor: "#F29E4C",
        });
      }
    } catch (err) {
      Swal.fire({
        icon: "error",
        text: err.response?.data?.message || err.message || "",
        confirmButtonColor: "#F29E4C",
      });
    } finally {
      setBookingSubmitting(false);
    }
  };

  const reviewsCount =
    guesthouse.reviewsCount ?? guesthouse.totalReviews ?? guesthouse.reviews ?? 0;
  const ratingScore = Number(guesthouse.rating || 0).toFixed(1);

  // Reviews tab data strictly comes from /api/customer/reviews/list
  const reviewsTabCount = Number(reviewsData.count || 0);
  const reviewsTabAverage = Number(reviewsData.averageRating || 0).toFixed(1);
  const ratingDistribution = reviewsData.ratingDistribution || null;
  const customerReviews = Array.isArray(reviewsData.reviews) ? reviewsData.reviews : [];
         
  const getStarBarColor = (starNum) => {
    if (starNum >= 4) return "#16a34a"; // Green for 4 & 5 stars
    if (starNum === 3) return "#F29E4C"; // Project orange for 3 stars
    return "#dc2626"; // Red for 1 & 2 stars
  };

  const coordinates = guesthouse.location?.coordinates;
  const hasCoordinates = Array.isArray(coordinates) && coordinates.length === 2;
  const mapQuery = hasCoordinates
    ? `${coordinates[1]},${coordinates[0]}`
    : encodeURIComponent(
        [guesthouse.address, guesthouse.island?.name, guesthouse.atoll?.name]
          .filter(Boolean)
          .join(", ")
      );

  const nextSlide = () => {
    if (galleryImages.length === 0) return;
    setSliderIndex((prev) => (prev + 1) % galleryImages.length);
  };

  const prevSlide = () => {
    if (galleryImages.length === 0) return;
    setSliderIndex((prev) => (prev - 1 + galleryImages.length) % galleryImages.length);
  };

  return (
    <>
      <Header />
      <div className="guesthouse-details-page-wrapper">
        {/* Compact Image Breadcrumbs Section */}
        <section className="breadcrumbs-main-info-area">
          <div className="container">
            <div className="row">
              <div className="col-xl-12 col-lg-12 col-md-12">
                <div className="breadcrumbs-main-content">
                  <h2>
                    {propertyTypeName
                      ? lang === "cn"
                        ? `${propertyTypeName}详情`
                        : `${propertyTypeName} Details`
                      : t("guesthouseDetails")}
                  </h2>
                  <ul>
                    <li>
                      <Link to="/">{t("navHome")}</Link>
                    </li>
                    <li>
                      <i className="fas fa-angle-right" />
                    </li>
                    <li>
                      <Link
                        to={
                          guesthouse.propertyType?._id || guesthouse.propertyType?.id
                            ? `/room-list?propertyType=${
                                guesthouse.propertyType?._id || guesthouse.propertyType?.id
                              }`
                            : "/room-list"
                        }
                      >
                        {propertyTypeName || t("guesthouses")}
                      </Link>
                    </li>
                    <li>
                      <i className="fas fa-angle-right" />
                    </li>
                    <li>{title}</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Main Details Section */}
        <section className="room-details-info-area">
          <div className="container">
            {/* Top Property Header Card */}
            <div className="guesthouse-header-card">
              <div className="guesthouse-badge-row">
                <div className="guesthouse-badge-pills">
                  {propertyTypeName && (
                    <span className="guesthouse-badge-pill primary">
                      <i className="fa-solid fa-hotel" /> {propertyTypeName}
                    </span>
                  )}
                  {guesthouse.totalRooms !== undefined && (
                    <span className="guesthouse-badge-pill verified">
                      <i className="fa-solid fa-door-open" /> {guesthouse.totalRooms} Total Rooms
                    </span>
                  )}
                  <span className="guesthouse-badge-pill verified">
                    {renderStars(guesthouse.stars)}
                  </span>
                </div>

                <div className="guesthouse-header-actions">
                  <button
                    type="button"
                    className={`guesthouse-action-btn guesthouse-fav-btn ${isWishlist ? "active" : ""}`}
                    onClick={handleToggleFavorite}
                    disabled={favoriteLoading}
                    aria-label={isWishlist ? t("removeFromFavorites") : t("addToFavorites")}
                  >
                    <i className={isWishlist ? "fa-solid fa-heart" : "fa-regular fa-heart"} />
                    {isWishlist ? (lang === "cn" ? "已收藏" : "Saved") : (lang === "cn" ? "收藏" : "Save")}
                    <span className="wishlist-tooltip-chip top">
                      {isWishlist ? t("removeFromFavorites") : t("addToFavorites")}
                    </span>
                  </button>
                  <div className="position-relative d-inline-block" ref={shareMenuRef}>
                    <button
                      type="button"
                      className="guesthouse-action-btn"
                      onClick={handleShareClick}
                      title="Share this property"
                      aria-expanded={isShareOpen}
                    >
                      <i className="fa-solid fa-share-nodes" />
                      {copiedLink ? t("copied") : t("share")}
                    </button>

                    {isShareOpen && (
                      <div
                        className="position-absolute end-0 mt-2 bg-white border rounded-4 shadow-lg p-2"
                        style={{ width: "215px", zIndex: 1050 }}
                      >
                        <a
                          href={`https://wa.me/?text=${encodeURIComponent(
                            `${title} - ${window.location.href}`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm w-100 text-start d-flex align-items-center gap-2 rounded-3 py-2 px-3 text-dark text-decoration-none"
                          onClick={() => setIsShareOpen(false)}
                        >
                          <i
                            className="fa-brands fa-whatsapp"
                            style={{ color: "#25D366", fontSize: "16px", width: "18px" }}
                          />
                          <span>WhatsApp</span>
                        </a>
                        <a
                          href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
                            window.location.href
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm w-100 text-start d-flex align-items-center gap-2 rounded-3 py-2 px-3 text-dark text-decoration-none"
                          onClick={() => setIsShareOpen(false)}
                        >
                          <i
                            className="fa-brands fa-facebook"
                            style={{ color: "#1877F2", fontSize: "16px", width: "18px" }}
                          />
                          <span>Facebook</span>
                        </a>
                        <a
                          href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                            title
                          )}&url=${encodeURIComponent(window.location.href)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm w-100 text-start d-flex align-items-center gap-2 rounded-3 py-2 px-3 text-dark text-decoration-none"
                          onClick={() => setIsShareOpen(false)}
                        >
                          <i
                            className="fa-brands fa-x-twitter"
                            style={{ color: "#0f172a", fontSize: "15px", width: "18px" }}
                          />
                          <span>X (Twitter)</span>
                        </a>
                        <hr className="my-1" />
                        <button
                          type="button"
                          className="btn btn-sm w-100 text-start d-flex align-items-center gap-2 rounded-3 py-2 px-3 text-dark"
                          onClick={handleCopyShareLink}
                        >
                          <i
                            className={`fa-solid ${copiedLink ? "fa-check" : "fa-link"}`}
                            style={{
                              color: copiedLink ? "#16a34a" : "#F29E4C",
                              fontSize: "14px",
                              width: "18px",
                            }}
                          />
                          <span>{copiedLink ? t("copied") : (lang === "cn" ? "复制链接" : "Copy Link")}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <h1 className="guesthouse-title-heading">{title}</h1>

              <div className="guesthouse-meta-info">
                {(guesthouse.island?.name || guesthouse.atoll?.name) && (
                  <span className="guesthouse-meta-location">
                    <i className="fa-solid fa-umbrella-beach" />{" "}
                    {[guesthouse.island?.name, guesthouse.atoll?.name].filter(Boolean).join(", ")}
                  </span>
                )}
                {guesthouse.address && (
                  <>
                    <span>•</span>
                    <span className="text-muted">
                      <i className="fa-solid fa-location-dot me-1 text-teal" />
                      {guesthouse.address}
                    </span>
                  </>
                )}
                <span>•</span>
                <span className="guesthouse-rating-pill">
                  <i className="fa-solid fa-star" /> {ratingScore}
                  {guesthouse.ratingText ? ` · ${guesthouse.ratingText}` : ""} ({reviewsCount} reviews)
                </span>
              </div>

              {guesthouse.description && (
                <p className="overview-text-block mt-3 mb-0">{guesthouse.description}</p>
              )}
            </div>

            {/* Interactive Photo Gallery Section */}
            {galleryImages.length > 0 && (
              <div className="guesthouse-gallery-card">
                <div className="guesthouse-gallery-tabs-bar">
                  <div className="d-flex align-items-center gap-2">
                    <span className="fw-bold text-dark fs-6">
                      <i className="fa-solid fa-images text-teal me-2" /> {t("propertyPhotos")} (
                      {galleryImages.length})
                    </span>
                  </div>
                  <div className="gallery-view-toggle">
                    <button
                      type="button"
                      className={`gallery-view-btn ${galleryMode === "mosaic" ? "active" : ""}`}
                      onClick={() => setGalleryMode("mosaic")}
                    >
                      <i className="fa-solid fa-grip" /> {t("mosaicView")}
                    </button>
                    <button
                      type="button"
                      className={`gallery-view-btn ${galleryMode === "slider" ? "active" : ""}`}
                      onClick={() => setGalleryMode("slider")}
                    >
                      <i className="fa-solid fa-film" /> {t("sliderView")}
                    </button>
                  </div>
                </div>

                {galleryMode === "mosaic" ? (
                  <div className="guesthouse-mosaic-grid">
                    <div
                      className="mosaic-main-col"
                      onClick={() => {
                        setSliderIndex(0);
                        setGalleryMode("slider");
                      }}
                    >
                      <img
                        src={galleryImages[0]}
                        alt={`${title} - Main`}
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = "assets/images/room-img/room-1.jpg";
                        }}
                      />
                    </div>
                    {galleryImages.length > 1 && (
                      <div className="mosaic-sub-grid">
                        {galleryImages.slice(1, 5).map((imgUrl, idx) => {
                          const isLastVisible = idx === 3 && galleryImages.length > 5;
                          return (
                            <div
                              key={idx}
                              className="mosaic-item position-relative"
                              onClick={() => {
                                setSliderIndex(idx + 1);
                                setGalleryMode("slider");
                              }}
                            >
                              <img
                                src={imgUrl}
                                alt={`${title} - ${idx + 2}`}
                                onError={(e) => {
                                  e.target.onerror = null;
                                  e.target.src = "assets/images/room-img/room-1.jpg";
                                }}
                              />
                              {isLastVisible && (
                                <div className="mosaic-more-overlay">
                                  <i className="fa-solid fa-camera fs-4" />
                                  <span>+{galleryImages.length - 5} More</span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="guesthouse-slider-wrapper">
                    <div className="slider-main-display">
                      <img
                        src={galleryImages[sliderIndex]}
                        alt={`${title} - ${sliderIndex + 1}`}
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = "assets/images/room-img/room-1.jpg";
                        }}
                      />
                      {galleryImages.length > 1 && (
                        <>
                          <button
                            type="button"
                            className="slider-control-arrow prev"
                            onClick={prevSlide}
                          >
                            <i className="fa-solid fa-chevron-left" />
                          </button>
                          <button
                            type="button"
                            className="slider-control-arrow next"
                            onClick={nextSlide}
                          >
                            <i className="fa-solid fa-chevron-right" />
                          </button>
                        </>
                      )}
                      <span className="slider-counter-badge">
                        {sliderIndex + 1} / {galleryImages.length}
                      </span>
                    </div>
                    {galleryImages.length > 1 && (
                      <div className="slider-thumbnails-strip">
                        {galleryImages.map((imgUrl, idx) => (
                          <div
                            key={idx}
                            className={`slider-thumb-item ${sliderIndex === idx ? "active" : ""}`}
                            onClick={() => setSliderIndex(idx)}
                          >
                            <img src={imgUrl} alt={`${title} thumb ${idx + 1}`} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Main Two-Column Layout */}
            <div className="row g-4 align-items-start">
              {/* Left Column: Tabs & Dynamic Content (Overview Tab Removed) */}
              <div className="col-lg-8 col-md-12">
                {/* Tab Navigation Pills */}
                <div className="guesthouse-tabs-nav">
                  {["Rooms", "Facilities", "Location", "Rules", "Reviews"].map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      className={`guesthouse-tab-link ${activeTab === tab ? "active" : ""}`}
                      onClick={() => setActiveTab(tab)}
                    >
                      {tab === "Rooms" && <i className="fa-solid fa-bed" />}
                      {tab === "Facilities" && <i className="fa-solid fa-concierge-bell" />}
                      {tab === "Location" && <i className="fa-solid fa-map-location-dot" />}
                      {tab === "Rules" && <i className="fa-solid fa-shield-halved" />}
                      {tab === "Reviews" && <i className="fa-solid fa-star" />}
                      {tab === "Rooms"
                        ? `${t("tabRooms")} (${roomsList.length})`
                        : tab === "Facilities"
                        ? t("tabFacilities")
                        : tab === "Location"
                        ? t("tabLocation")
                        : tab === "Rules"
                        ? t("tabRules")
                        : tab === "Reviews"
                        ? `${t("tabReviews")} (${reviewsTabCount})`
                        : tab}
                    </button>
                  ))}
                </div>

                {/* 1. Rooms & Rates Tab */}
                {activeTab === "Rooms" && (
                  <div className="guesthouse-tab-card">
                    <div className="tab-section-header d-flex align-items-center justify-content-between flex-wrap gap-2">
                      <h3>
                        <i className="fa-solid fa-bed" /> {t("availableRooms")} (
                        {availableRoomsList !== null ? availableRoomsCount || roomsList.length : roomsList.length})
                      </h3>
                      {availableRoomsList !== null && (
                        <span className="badge bg-success-subtle text-success border border-success-subtle rounded-pill px-3 py-2">
                          <i className="fa-solid fa-calendar-check me-1" />
                          {checkIn} → {checkOut}
                        </span>
                      )}
                    </div>

                    {!hasValidDates() && (
                      <div
                        className="d-flex align-items-center gap-2 px-3 py-2 rounded-3 mb-3 small"
                        style={{ background: "#F6F1E8", border: "1px solid #eadfcd", color: "#10312F" }}
                      >
                        <i className="fa-solid fa-calendar-days" style={{ color: "#F29E4C" }} />
                        <span>
                          Select check-in &amp; check-out dates and guests in the booking panel to check availability and select rooms.
                        </span>
                      </div>
                    )}

                    {availableRoomsLoading ? (
                      <div className="text-center py-4">
                        <div className="spinner-border text-warning mb-2" role="status" />
                      </div>
                    ) : availableRoomsError ? (
                      <div className="alert alert-danger mb-0">{availableRoomsError}</div>
                    ) : roomsList.length === 0 ? (
                      <p className="text-muted mb-0">
                        {availableRoomsList !== null
                          ? availableRoomsMessage
                          : t("noRoomsAvailable")}
                      </p>
                    ) : (
                      <div className="rooms-list-container">
                        {roomsList.map((room) => {
                          const roomId = room.id || room._id;
                          const isSelected = selectedRoomIds.includes(roomId);
                          const roomTitle =
                            room.roomCategory?.name ||
                            (room.roomNo ? `Room #${room.roomNo}` : "Room");
                          const roomPerks = getCombinedFacilities(room.facilities, room.amenities);

                          return (
                            <div
                              key={roomId}
                              className="guesthouse-room-card"
                              style={{ borderColor: isSelected ? "#F29E4C" : "#e2e8f0" }}
                            >
                              {/* Multiple Room Photos Slider */}
                              <RoomPhotoSlider
                                photos={room.photos}
                                primaryPhoto={room.primaryPhoto}
                                roomNo={room.roomNo}
                                title={roomTitle}
                              />

                              <div className="room-card-body">
                                <div>
                                  <div className="room-card-title-row">
                                    <h4>{roomTitle}</h4>
                                  </div>

                                  <div className="room-card-specs-bar">
                                    {room.roomNo && (
                                      <span className="room-spec-item">
                                        <i className="fa-solid fa-door-closed" /> Room #{room.roomNo}
                                      </span>
                                    )}
                                    {room.bedType?.name && (
                                      <span className="room-spec-item">
                                        <i className="fa-solid fa-bed" /> {room.bedType.name}
                                      </span>
                                    )}
                                    {room.capacity !== undefined && (
                                      <span className="room-spec-item">
                                        <i className="fa-solid fa-user-group" /> Capacity: {room.capacity}
                                      </span>
                                    )}
                                    {room.num_of_adults !== undefined && (
                                      <span className="room-spec-item">
                                        <i className="fa-solid fa-user" /> {room.num_of_adults} Adult
                                        {room.num_of_adults !== 1 ? "s" : ""}
                                      </span>
                                    )}
                                    {room.num_of_child !== undefined && (
                                      <span className="room-spec-item">
                                        <i className="fa-solid fa-child" /> {room.num_of_child} Child
                                        {room.num_of_child !== 1 ? "ren" : ""}
                                      </span>
                                    )}
                                  </div>

                                  {room.description && (
                                    <p className="room-description-text">{room.description}</p>
                                  )}

                                  {roomPerks.length > 0 && (
                                    <ul className="room-perks-list">
                                      {roomPerks.map((perk) => (
                                        <li key={perk.id || perk.name}>
                                          <i className="fa-solid fa-check" /> {perk.name}
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </div>

                                <div className="room-card-footer">
                                  <div className="room-pricing-box">
                                    <h5>
                                      {currencySymbol}{getRoomNightlyPrice(room).toLocaleString()}{" "}
                                      <span>{t("perNight")}</span>
                                    </h5>
                                    <div className="room-rates-pills">
                                      {getRoomWeeklyPrice(room) !== undefined && (
                                        <span className="room-rate-chip">
                                          {t("weekly")}: {currencySymbol}{Number(getRoomWeeklyPrice(room)).toLocaleString()}
                                        </span>
                                      )}
                                      {getRoomMonthlyPrice(room) !== undefined && (
                                        <span className="room-rate-chip">
                                          {t("monthly")}: {currencySymbol}{Number(getRoomMonthlyPrice(room)).toLocaleString()}
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  <div className="room-card-actions d-flex align-items-center gap-2 flex-wrap">
                                    <button
                                      type="button"
                                      className={`room-select-btn ${isSelected ? "selected" : ""}`}
                                      disabled={!isAvailabilityVerified}
                                      title={
                                        !isAvailabilityVerified
                                          ? "Please select check-in, check-out dates and guests first"
                                          : undefined
                                      }
                                      style={
                                        !isAvailabilityVerified
                                          ? { opacity: 0.55, cursor: "not-allowed" }
                                          : undefined
                                      }
                                      onClick={() => handleToggleRoomSelection(roomId)}
                                    >
                                      {isSelected ? (
                                        <>
                                          <i className="fa-solid fa-check me-1" /> {t("selectedRoom")}
                                        </>
                                      ) : (
                                        t("selectThisRoom")
                                      )}
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* 2. Facilities & Amenities Tab */}
                {activeTab === "Facilities" && (
                  <div className="guesthouse-tab-card">
                    <div className="tab-section-header">
                      <h3>
                        <i className="fa-solid fa-concierge-bell" /> Facilities &amp; Amenities (
                        {propertyFacilities.length})
                      </h3>
                    </div>

                    {propertyFacilities.length === 0 ? (
                      <p className="text-muted mb-0">No facilities listed for this property.</p>
                    ) : (
                      <div className="dynamic-facilities-grid">
                        {propertyFacilities.map((fac) => (
                          <div key={fac.id || fac.name} className="dynamic-facility-pill">
                            <i className="fa-solid fa-circle-check" />
                            <span>{fac.name}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* 3. Location Tab */}
                {activeTab === "Location" && (
                  <div className="guesthouse-tab-card">
                    <div className="tab-section-header">
                      <h3>
                        <i className="fa-solid fa-map-location-dot" /> Property Location
                      </h3>
                    </div>

                    <div className="location-overview-card">
                      {guesthouse.atoll && (
                        <div className="atoll-preview-card mb-3">
                          {guesthouse.atoll.image && (
                            <img
                              src={guesthouse.atoll.image}
                              alt={guesthouse.atoll.name}
                              className="atoll-preview-img"
                            />
                          )}
                          <div>
                            <small className="text-muted d-block">{t("atollAndIsland")}</small>
                            <h5 className="mb-1 fw-bold">
                              {[guesthouse.atoll.name, guesthouse.island?.name]
                                .filter(Boolean)
                                .join(" · ")}
                            </h5>
                            {guesthouse.address && (
                              <p className="text-muted mb-0 small">{guesthouse.address}</p>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="location-meta-grid">
                        {guesthouse.atoll?.name && (
                          <div className="location-meta-box">
                            <i className="fa-solid fa-water" />
                            <div>
                              <h6>{t("atoll")}</h6>
                              <p>{guesthouse.atoll.name}</p>
                            </div>
                          </div>
                        )}
                        {guesthouse.island?.name && (
                          <div className="location-meta-box">
                            <i className="fa-solid fa-umbrella-beach" />
                            <div>
                              <h6>{t("island")}</h6>
                              <p>{guesthouse.island.name}</p>
                            </div>
                          </div>
                        )}
                        {guesthouse.address && (
                          <div className="location-meta-box">
                            <i className="fa-solid fa-location-dot" />
                            <div>
                              <h6>{t("address")}</h6>
                              <p>{guesthouse.address}</p>
                            </div>
                          </div>
                        )}
                      </div>

                      {mapQuery && (
                        <div className="map-embed-container">
                          <iframe
                            src={`https://maps.google.com/maps?q=${mapQuery}&t=&z=14&ie=UTF8&iwloc=&output=embed`}
                            width="100%"
                            height="380"
                            style={{ border: 0, display: "block" }}
                            allowFullScreen=""
                            loading="lazy"
                            referrerPolicy="no-referrer-when-downgrade"
                            title={`${title} Location Map`}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 4. Property Rules Tab */}
                {activeTab === "Rules" && (
                  <div className="guesthouse-tab-card">
                    <div className="tab-section-header">
                      <h3>
                        <i className="fa-solid fa-shield-halved" /> Property Rules (
                        {propertyRules.length})
                      </h3>
                    </div>

                    {propertyRules.length === 0 ? (
                      <p className="text-muted mb-0">No specific property rules listed.</p>
                    ) : (
                      <div className="property-rules-grid">
                        {propertyRules.map((ruleText, idx) => (
                          <div key={idx} className="rule-info-card">
                            <i className="fa-solid fa-circle-info" />
                            <div>
                              <h5>Rule #{idx + 1}</h5>
                              <p>{ruleText}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* 5. Reviews Tab */}
                {activeTab === "Reviews" && (
                  <div className="guesthouse-tab-card">
                    <div className="tab-section-header">
                      <h3>
                        <i className="fa-solid fa-star" /> Guest Ratings &amp; Reviews (
                        {reviewsTabCount})
                      </h3>
                    </div>

                    {reviewsLoading ? (
                      <div className="text-center p-4">
                        <div className="spinner-border text-teal" role="status">
                          <span className="visually-hidden">Loading reviews...</span>
                        </div>
                        <p className="text-muted small mt-2 mb-0">Loading guest reviews...</p>
                      </div>
                    ) : reviewsError ? (
                      <div className="text-center p-4 bg-light rounded-3 mt-3">
                        <i className="fa-regular fa-circle-exclamation fs-2 text-muted mb-2 d-block" />
                        <h6 className="fw-bold mb-1">Unable to Load Reviews</h6>
                        <p className="text-muted small mb-0">{reviewsError}</p>
                      </div>
                    ) : (
                      <>
                        <div className="reviews-summary-banner">
                          <div className="score-badge-box">
                            <div className="big-rating-number">{reviewsTabAverage}</div>
                            <div className="rating-stars-row">
                              {renderStars(Math.round(Number(reviewsTabAverage)))}
                            </div>
                            <span className="rating-total-label">
                              {guesthouse.ratingText || "Rating"} · Based on {reviewsTabCount} Review
                              {reviewsTabCount !== 1 ? "s" : ""}
                            </span>
                          </div>

                          {ratingDistribution && (
                            <div className="rating-breakdown-bars">
                              {[5, 4, 3, 2, 1].map((starNum) => {
                                const count = Number(ratingDistribution[`Star${starNum}`] || 0);
                                const percent =
                                  reviewsTabCount > 0
                                    ? Math.round((count / reviewsTabCount) * 100)
                                    : 0;
                                return (
                                  <div key={starNum} className="breakdown-row">
                                    <span>{starNum} Star</span>
                                    <div className="breakdown-bar-wrap">
                                      <div
                                        className="breakdown-bar-fill"
                                        style={{
                                          width: `${percent}%`,
                                          background: getStarBarColor(starNum),
                                        }}
                                      />
                                    </div>
                                    <span>{count}</span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {customerReviews.length > 0 ? (
                          <div
                            className="user-reviews-list"
                            style={
                              customerReviews.length > 3
                                ? { maxHeight: "400px", overflowY: "auto", paddingRight: "8px" }
                                : undefined
                            }
                          >
                            {customerReviews.map((rev, index) => {
                              const revId =
                                rev.id ||
                                rev._id ||
                                `${rev.userName || "guest"}-${rev.date || ""}-${index}`;
                              const reviewerName = rev.userName || "Guest";
                              const reviewerAvatar =
                                rev.profileImage ||
                                `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                  reviewerName
                                )}&background=10312F&color=fff`;
                              const commentText = rev.comment || "";
                              const revDate = rev.date || "";

                              return (
                                <div
                                  key={revId}
                                  className="modern-review-card"
                                  style={{ flexShrink: 0 }}
                                >
                                  <div className="review-card-top">
                                    <div className="reviewer-meta">
                                      <img
                                        src={reviewerAvatar}
                                        alt={reviewerName}
                                        className="reviewer-avatar"
                                        onError={(e) => {
                                          e.target.onerror = null;
                                          e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                            reviewerName
                                          )}&background=10312F&color=fff`;
                                        }}
                                      />
                                      <div className="reviewer-details">
                                        <h5>{reviewerName}</h5>
                                        {revDate && <span>{revDate}</span>}
                                      </div>
                                    </div>
                                    <div className="review-rating-stars">
                                      {renderStars(rev.rating)}
                                    </div>
                                  </div>
                                  {commentText ? (
                                    <p className="review-text-content">{commentText}</p>
                                  ) : (
                                    <p className="review-text-content text-muted fst-italic">
                                      Rated {rev.rating} out of 5 stars.
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="text-center p-4 bg-light rounded-3 mt-3">
                            <i className="fa-regular fa-comment-dots fs-2 text-muted mb-2 d-block" />
                            <h6 className="fw-bold mb-1">No Guest Reviews Yet</h6>
                            <p className="text-muted small mb-0">
                              Reviews will appear here once guests complete their stay.
                            </p>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Right Column: Sticky Booking Widget & Property Contact Card */}
              <div className="col-lg-4 col-md-12">
                <div className="guesthouse-sidebar-area">
                  <div className="guesthouse-booking-card">
                    <div className="booking-card-price-header">
                      <div className="price-main-display">
                        <small className="text-muted d-block">
                          {selectedCheckoutRooms.length > 0
                            ? `${selectedCheckoutRooms.length} Room${
                                selectedCheckoutRooms.length > 1 ? "s" : ""
                              } Selected`
                            : t("startingRate")}
                        </small>
                        <div className="price-active-rate">
                          {bookingSummary ? (
                            <>
                              {currencySymbol}{summaryFinalTotal.toLocaleString()}{" "}
                              <span>
                                / {summaryNights} Night{summaryNights > 1 ? "s" : ""}
                              </span>
                            </>
                          ) : (
                            <>
                              {currencySymbol}{startingNightlyRate.toLocaleString()} <span>{t("perNight")}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <span className="guesthouse-rating-pill">
                        <i className="fa-solid fa-star" /> {ratingScore}
                      </span>
                    </div>

                    <form onSubmit={(e) => e.preventDefault()}>
                      {/* Dates */}
                      <div className="booking-form-group">
                        <label className="booking-form-label">
                          {t("stayDates")}
                          {nights > 0 ? ` (${nights} Night${nights > 1 ? "s" : ""})` : ""}
                        </label>
                        <div className="booking-date-inputs">
                          <div className="booking-input-wrap">
                            <i className="fa-solid fa-calendar-days" />
                            <input
                              type="date"
                              min={todayStr}
                              value={checkIn}
                              onChange={(e) => handleStayFilterChange("checkIn", e.target.value)}
                            />
                          </div>
                          <div className="booking-input-wrap">
                            <i className="fa-solid fa-calendar-check" />
                            <input
                              type="date"
                              min={checkIn || todayStr}
                              value={checkOut}
                              onChange={(e) => handleStayFilterChange("checkOut", e.target.value)}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Guests (Adults & Children) */}
                      <div className="booking-form-group">
                        <div className="row g-2">
                          <div className="col-6">
                            <label className="booking-form-label">{t("adultsLabel")}</label>
                            <div className="booking-input-wrap">
                              <select
                                value={adultsCount}
                                onChange={(e) =>
                                  handleStayFilterChange("adults", Number(e.target.value))
                                }
                              >
                                {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                                  <option key={n} value={n}>
                                    {n}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <div className="col-6">
                            <label className="booking-form-label">{t("childrenLabel")}</label>
                            <div className="booking-input-wrap">
                              <select
                                value={childrenCount}
                                onChange={(e) =>
                                  handleStayFilterChange("children", Number(e.target.value))
                                }
                              >
                                {[0, 1, 2, 3, 4].map((n) => (
                                  <option key={n} value={n}>
                                    {n}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>
                      </div>

                      {availableRoomsLoading && (
                        <div className="small text-muted mb-2">
                          <i className="fa-solid fa-spinner fa-spin me-1" /> Checking availability...
                        </div>
                      )}

                      {availableRoomsError && (
                        <small className="text-danger d-block mb-2">{availableRoomsError}</small>
                      )}

                      {availableRoomsList !== null && !availableRoomsError && (
                        <div className="booking-avail-pill">
                          <span>
                            <i className="fa-solid fa-circle-check me-1" />
                            {availableRoomsCount || roomsList.length} Room
                            {(availableRoomsCount || roomsList.length) !== 1 ? "s" : ""} Available
                          </span>
                          <small>
                            {nights} Night{nights > 1 ? "s" : ""}
                          </small>
                        </div>
                      )}

                      {/* Promo Code in Sidebar (sent to Price Summary API) */}
                      <div className="booking-form-group mt-2">
                        <label className="booking-form-label">Promo Code</label>
                        <div className="promo-input-group">
                          <input
                            type="text"
                            className="profile-form-control py-2"
                            placeholder="Enter promo code"
                            value={promoCodeInput}
                            onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                          />
                          {appliedPromoCode ? (
                            <button
                              type="button"
                              className="promo-apply-btn bg-secondary"
                              onClick={handleClearPromo}
                            >
                              Clear
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="promo-apply-btn"
                              onClick={() => handleApplyPromo()}
                              disabled={!promoCodeInput.trim() || summaryLoading || promoApplying}
                            >
                              {promoApplying ? "..." : "Apply"}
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
                              <div
                                className="small"
                                style={{ color: "#166534", lineHeight: 1.3 }}
                              >
                                <i className="fa-solid fa-sparkles me-1" />
                                <strong>Best offer:</strong> {recommendedPromo.code}
                                {Number(recommendedPromo.estimatedSavings) > 0 && (
                                  <span>
                                    {" "}
                                    (Save {currencySymbol}
                                    {recommendedPromo.estimatedSavings})
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                disabled={
                                  summaryLoading ||
                                  promoApplying ||
                                  selectedRoomIds.length === 0 ||
                                  Boolean(availableRoomsError)
                                }
                                className="btn btn-sm fw-semibold text-white px-2 py-1 flex-shrink-0"
                                style={{
                                  backgroundColor: "#16a34a",
                                  fontSize: "11px",
                                  borderRadius: "8px",
                                }}
                                onClick={() => {
                                  setPromoCodeInput(recommendedPromo.code);
                                  if (
                                    selectedRoomIds.length > 0 &&
                                    !availableRoomsError
                                  ) {
                                    handleApplyPromo(recommendedPromo.code);
                                  }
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
                                      if (selectedRoomIds.length > 0 && !availableRoomsError) {
                                        handleApplyPromo(p.code);
                                      }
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
                                          currencySymbol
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
                        {appliedPromoCode && !summaryError && !promoError && (
                          <small className="text-success fw-semibold d-block mt-1">
                            <i className="fa-solid fa-tag me-1" /> {appliedPromoCode} applied
                          </small>
                        )}
                        {(promoError || summaryError) && (
                          <small className="text-danger d-block mt-1">
                            {promoError || summaryError}
                          </small>
                        )}
                      </div>

                      {/* Price Summary from API #18 (only shown when previous steps are error-free) */}
                      {selectedRoomIds.length > 0 && !availableRoomsError && !summaryError && (
                        <div className="booking-price-breakdown">
                          {summaryLoading ? (
                            <div className="text-center py-2 text-muted small">
                              <i className="fa-solid fa-spinner fa-spin me-1" />
                            </div>
                          ) : bookingSummary ? (
                            <>
                              <div className="breakdown-line">
                                <span>
                                  {selectedRoomIds.length} Room{selectedRoomIds.length > 1 ? "s" : ""} ×{" "}
                                  {summaryNights} Night{summaryNights > 1 ? "s" : ""}
                                </span>
                                <span>
                                  $
                                  {summaryRoomTotal.toLocaleString(undefined, {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  })}
                                </span>
                              </div>
                              {summaryCleaningFee > 0 && (
                                <div className="breakdown-line">
                                  <span>{t("cleaningFee")}</span>
                                  <span>
                                    {currencySymbol}
                                    {summaryCleaningFee.toLocaleString(undefined, {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    })}
                                  </span>
                                </div>
                              )}
                              {summaryTaxAmount > 0 && (
                                <div className="breakdown-line">
                                  <span>
                                    {t("taxes")}
                                    {summaryTaxPercent > 0 ? ` (${summaryTaxPercent}%)` : ""}
                                  </span>
                                  <span>
                                    {currencySymbol}
                                    {summaryTaxAmount.toLocaleString(undefined, {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    })}
                                  </span>
                                </div>
                              )}
                              {summaryDiscount > 0 && (
                                <div className="breakdown-line text-success">
                                  <span>Promo Discount</span>
                                  <span>
                                    -{currencySymbol}
                                    {summaryDiscount.toLocaleString(undefined, {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    })}
                                  </span>
                                </div>
                              )}
                              <div className="breakdown-line total">
                                <span>{t("estimatedTotal")}</span>
                                <span>
                                  {currencySymbol}
                                  {summaryFinalTotal.toLocaleString(undefined, {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  })}
                                </span>
                              </div>
                            </>
                          ) : null}
                        </div>
                      )}

                      <button
                        type="button"
                        className="btn-guesthouse-reserve"
                        onClick={handleReserveClick}
                        disabled={isAuthenticated && !canProceedToReserve}
                        style={
                          isAuthenticated && !canProceedToReserve
                            ? { opacity: 0.55, cursor: "not-allowed" }
                            : undefined
                        }
                      >
                        <i className="fa-solid fa-bolt" /> {t("reserveGuesthouse")}
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Login Required Prompt Modal (Redirects directly to /login) */}
      {isLoginGateOpen && (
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
                  <div>
                    <h4>Login Required</h4>
                    <p>Sign in to view room availability and complete your reservation.</p>
                  </div>
                  <button
                    type="button"
                    className="checkout-close-btn"
                    onClick={() => setIsLoginGateOpen(false)}
                    aria-label="Close login prompt"
                  >
                    <i className="fa-solid fa-xmark" />
                  </button>
                </div>
              </div>

              <div className="p-4 text-center">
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
                  Please Sign In to Continue
                </h5>
                <p className="text-muted small mb-3" style={{ lineHeight: 1.6 }}>
                  Log in with your customer account to check real-time room availability, view price summaries, and confirm your booking.
                </p>

                <div className="booking-checkout-meta-pills justify-content-center">
                  <span className="booking-checkout-pill">
                    <i className="fa-solid fa-calendar-days" /> {checkIn} → {checkOut}
                  </span>
                  <span className="booking-checkout-pill">
                    <i className="fa-solid fa-user-group" /> {adultsCount + childrenCount} Guest
                    {adultsCount + childrenCount > 1 ? "s" : ""}
                  </span>
                </div>
              </div>

              <div className="booking-modal-footer justify-content-center">
                <button
                  type="button"
                  className="booking-modal-cancel-btn"
                  onClick={() => setIsLoginGateOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="booking-modal-primary-btn"
                  onClick={() => {
                    setIsLoginGateOpen(false);
                    navigate(
                      `/login?redirect=${encodeURIComponent(
                        `/guesthouse-details?id=${guesthouseId}`
                      )}`
                    );
                  }}
                >
                  <i className="fa-solid fa-right-to-bracket me-1" /> Go to Login
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Booking Checkout Modal (API #19 Payment Methods & API #20 Create Booking) */}
      {isCheckoutOpen && (
        <div
          className="modal fade show"
          style={{ display: "block", backgroundColor: "rgba(16, 49, 47, 0.58)", zIndex: 1055 }}
          tabIndex="-1"
          role="dialog"
        >
          <div className="modal-dialog modal-dialog-centered modal-lg" role="document">
            <div className="modal-content booking-modal-card">
              {/* Header + 2-Step Progress */}
              <div className="checkout-modal-header">
                <div className="checkout-header-top">
                  <div>
                    <h4>
                      {checkoutStep === 1
                        ? "Choose Payment Method"
                        : "Reservation Confirmed"}
                    </h4>
                    <p>{title}</p>
                  </div>
                  <button
                    type="button"
                    className="checkout-close-btn"
                    onClick={() => setIsCheckoutOpen(false)}
                    aria-label="Close checkout modal"
                  >
                    <i className="fa-solid fa-xmark" />
                  </button>
                </div>

                <div className="checkout-stepper">
                  <span
                    className={`checkout-step-item ${
                      checkoutStep === 1 ? "active" : checkoutStep > 1 ? "done" : ""
                    }`}
                  >
                    <span className="checkout-step-num">
                      {checkoutStep > 1 ? <i className="fa-solid fa-check" /> : "1"}
                    </span>
                    Payment Method
                  </span>
                  <span className="checkout-step-connector" />
                  <span className={`checkout-step-item ${checkoutStep === 2 ? "active" : ""}`}>
                    <span className="checkout-step-num">2</span>
                    Confirmed
                  </span>
                </div>
              </div>

              {/* Modal Body */}
              <div className="p-4" style={{ maxHeight: "72vh", overflowY: "auto" }}>
                {/* STEP 1: Summary Overview & Payment Methods from API #19 */}
                {checkoutStep === 1 && (
                  <div className="d-flex flex-column gap-3">
                    <div className="booking-checkout-banner">
                      <div>
                        <div className="booking-checkout-banner-title">{title}</div>
                        <div className="booking-checkout-meta-pills">
                          <span className="booking-checkout-pill">
                            <i className="fa-solid fa-calendar-days" /> {checkIn} → {checkOut}
                          </span>
                          <span className="booking-checkout-pill">
                            <i className="fa-solid fa-moon" /> {summaryNights} Night
                            {summaryNights > 1 ? "s" : ""}
                          </span>
                          <span className="booking-checkout-pill">
                            <i className="fa-solid fa-bed" /> {selectedRoomIds.length} Room
                            {selectedRoomIds.length > 1 ? "s" : ""}
                          </span>
                          <span className="booking-checkout-pill">
                            <i className="fa-solid fa-user-group" /> {adultsCount + childrenCount} Guest
                            {adultsCount + childrenCount > 1 ? "s" : ""}
                          </span>
                        </div>
                      </div>
                      <div className="text-end">
                        <small className="text-muted text-uppercase d-block" style={{ fontSize: "11px", letterSpacing: "0.4px", fontWeight: 600 }}>
                          Total Payable
                        </small>
                        <div className="booking-checkout-total-amount">
                          $
                          {summaryFinalTotal.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </div>
                      </div>
                    </div>

                    {bookingSummary && (
                      <div className="booking-detail-box">
                        <div className="booking-detail-row">
                          <span className="text-muted">
                            Rooms ({selectedRoomIds.length}) × {summaryNights} Night(s)
                          </span>
                          <span>
                            $
                            {summaryRoomTotal.toLocaleString(undefined, {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </span>
                        </div>
                        {summaryCleaningFee > 0 && (
                          <div className="booking-detail-row">
                            <span className="text-muted">Cleaning Fee</span>
                            <span>
                              {currencySymbol}
                              {summaryCleaningFee.toLocaleString(undefined, {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </span>
                          </div>
                        )}
                        {summaryTaxAmount > 0 && (
                          <div className="booking-detail-row">
                            <span className="text-muted">
                              Taxes{summaryTaxPercent > 0 ? ` (${summaryTaxPercent}%)` : ""}
                            </span>
                            <span>
                              {currencySymbol}
                              {summaryTaxAmount.toLocaleString(undefined, {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </span>
                          </div>
                        )}
                        {summaryDiscount > 0 && (
                          <div className="booking-detail-row text-success fw-semibold">
                            <span>
                              Promo Discount{appliedPromoCode ? ` (${appliedPromoCode})` : ""}
                            </span>
                            <span>
                              -{currencySymbol}
                              {summaryDiscount.toLocaleString(undefined, {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    <div>
                      <h6 className="fw-bold mb-2">Select Payment Method</h6>
                      {paymentMethodsLoading ? (
                        <div className="text-center py-4 text-muted">
                          <i className="fa-solid fa-spinner fa-spin me-2" />
                        </div>
                      ) : paymentMethodsError ? (
                        <div className="alert alert-danger mb-0">{paymentMethodsError}</div>
                      ) : paymentMethods.length === 0 ? (
                        <div className="text-muted small mb-0" />
                      ) : (
                        <div className="payment-methods-grid">
                          {paymentMethods.map((pm) => {
                            const pmName = pm.name || pm.method || "Payment";
                            const isActive = selectedPaymentMethod === pmName;
                            return (
                              <button
                                key={pmName}
                                type="button"
                                className={`payment-method-card ${isActive ? "active" : ""}`}
                                onClick={() => setSelectedPaymentMethod(pmName)}
                              >
                                <span className="payment-method-icon">
                                  {pm.image ? (
                                    <img
                                      src={pm.image}
                                      alt={pmName}
                                      style={{
                                        width: "24px",
                                        height: "24px",
                                        objectFit: "contain",
                                      }}
                                    />
                                  ) : (
                                    <i className="fa-regular fa-credit-card" />
                                  )}
                                </span>
                                <div className="flex-grow-1 min-w-0">
                                  <div className="fw-bold small text-dark">{pmName}</div>
                                </div>
                                {isActive && (
                                  <i
                                    className="fa-solid fa-circle-check"
                                    style={{ color: "#F29E4C" }}
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="text-center text-muted small">
                      <i className="fa-solid fa-shield-halved text-success me-1" />
                      Secure Checkout · Instant Booking Confirmation
                    </div>
                  </div>
                )}

                {/* STEP 2: Confirmed Receipt (API #20 response) */}
                {checkoutStep === 2 && (
                  <div className="d-flex flex-column gap-3">
                    <div className="text-center pt-2">
                      <div className="checkout-success-badge">
                        <i className="fa-solid fa-check" />
                      </div>
                      <h4 className="fw-bold mb-1">Booking Confirmed!</h4>
                      <p className="text-muted small mb-0">
                        Your stay at <strong>{title}</strong> is booked.
                        {createdBooking?._id ? (
                          <>
                            {" "}
                            Booking ID: <strong>#{createdBooking._id}</strong>
                          </>
                        ) : null}
                      </p>
                    </div>

                    <div className="booking-detail-box">
                      {createdBooking?.status && (
                        <div className="booking-detail-row">
                          <span className="text-muted">Status</span>
                          <span className="badge bg-success text-capitalize">
                            {createdBooking.status}
                          </span>
                        </div>
                      )}
                      <div className="booking-detail-row">
                        <span className="text-muted">Check-in / Check-out</span>
                        <span className="fw-semibold">
                          {createdBooking?.checkIn
                            ? String(createdBooking.checkIn).split("T")[0]
                            : checkIn}{" "}
                          →{" "}
                          {createdBooking?.checkOut
                            ? String(createdBooking.checkOut).split("T")[0]
                            : checkOut}{" "}
                          ({createdBooking?.nights ?? summaryNights} Night
                          {(createdBooking?.nights ?? summaryNights) > 1 ? "s" : ""})
                        </span>
                      </div>
                      <div className="booking-detail-row">
                        <span className="text-muted">Guests</span>
                        <span className="fw-semibold">
                          {createdBooking?.guest ?? adultsCount + childrenCount}
                        </span>
                      </div>
                      <div className="booking-detail-row">
                        <span className="text-muted">Payment Method</span>
                        <span className="fw-semibold">{selectedPaymentMethod}</span>
                      </div>
                      <div className="booking-detail-row">
                        <span className="fw-bold">Total Paid</span>
                        <span className="fw-bold" style={{ color: "#F29E4C" }}>
                          $
                          {Number(
                            createdBooking?.finalAmount ?? summaryFinalTotal
                          ).toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>
                      {createdBooking?.reason && (
                        <div className="booking-detail-row">
                          <span className="text-muted">Note</span>
                          <span className="small text-secondary">{createdBooking.reason}</span>
                        </div>
                      )}
                    </div>

                    {(guesthouse.contactNumber || guesthouse.phone) && (
                      <div className="post-payment-host-card">
                        <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
                          <h6 className="fw-bold mb-0" style={{ color: "#10312F" }}>
                            <i className="fa-solid fa-unlock-keyhole me-2 text-success" />
                            Host Contact Unlocked
                          </h6>
                          <span className="badge bg-white text-dark border">Post-Payment Access</span>
                        </div>
                        <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
                          <strong style={{ color: "#10312F" }}>
                            <i className="fa-solid fa-phone me-1" />{" "}
                            {guesthouse.contactNumber || guesthouse.phone}
                          </strong>
                          <a
                            href={`tel:${guesthouse.contactNumber || guesthouse.phone}`}
                            className="btn btn-sm btn-outline-dark rounded-pill px-3"
                          >
                            Call Host
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="booking-modal-footer">
                {checkoutStep === 1 && (
                  <>
                    <button
                      type="button"
                      className="booking-modal-cancel-btn"
                      onClick={() => setIsCheckoutOpen(false)}
                      disabled={bookingSubmitting}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="booking-modal-primary-btn"
                      onClick={handleConfirmBooking}
                      disabled={
                        bookingSubmitting ||
                        paymentMethodsLoading ||
                        Boolean(paymentMethodsError) ||
                        !selectedPaymentMethod
                      }
                    >
                      {bookingSubmitting ? (
                        <>
                          <i className="fa-solid fa-spinner fa-spin me-2" /> Processing...
                        </>
                      ) : (
                        <>
                          Confirm &amp; Pay $
                          {summaryFinalTotal.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </>
                      )}
                    </button>
                  </>
                )}

                {checkoutStep === 2 && (
                  <>
                    <button
                      type="button"
                      className="booking-modal-cancel-btn"
                      onClick={() => setIsCheckoutOpen(false)}
                    >
                      Done
                    </button>
                    <button
                      type="button"
                      className="booking-modal-primary-btn"
                      onClick={() => {
                        setIsCheckoutOpen(false);
                        navigate("/booking-history");
                      }}
                    >
                      View My Bookings <i className="fa-solid fa-arrow-right ms-1" />
                    </button>
                  </>
                )}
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

export default GuesthouseDetails;
