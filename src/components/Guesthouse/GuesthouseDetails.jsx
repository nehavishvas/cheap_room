import React, { useState, useEffect } from "react";
import { Link, useSearchParams, useParams } from "react-router-dom";
import Swal from "sweetalert2";
import Header from "../Header";
import Footer from "../Footer";
import FooterCopyRight from "../FooterCopyRight";
import { getCookie } from "../../utils/cookieUtils";
import {
  getGuestHouseDetails,
  toggleFavoriteGuestHouse,
  getGuestHouseReviews,
} from "../../api/guesthouseApi";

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
  const guesthouseId = searchParams.get("id") || params.id;

  const [guesthouse, setGuesthouse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lang] = useState("en"); // Prepared for future en/cn header switcher

  const [activeTab, setActiveTab] = useState("Rooms");
  const [galleryMode, setGalleryMode] = useState("mosaic");
  const [sliderIndex, setSliderIndex] = useState(0);
  const [isWishlist, setIsWishlist] = useState(false);
  const [favoriteLoading, setFavoriteLoading] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [reviewsData, setReviewsData] = useState({
    count: 0,
    averageRating: 0,
    ratingDistribution: null,
    reviews: [],
  });
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsError, setReviewsError] = useState("");

  const { todayStr, tomorrowStr } = getDefaultDates();

  // Booking Widget State
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [checkIn, setCheckIn] = useState(todayStr);
  const [checkOut, setCheckOut] = useState(tomorrowStr);
  const [roomsCount, setRoomsCount] = useState(1);
  const [adultsCount, setAdultsCount] = useState(2);
  const [childrenCount, setChildrenCount] = useState(0);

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
        setIsWishlist(
          Boolean(
            res.data.isFavorite ?? res.data.isFavorited ?? res.data.isWishlisted
          )
        );
        if (Array.isArray(res.data.rooms) && res.data.rooms.length > 0) {
          setSelectedRoomId(res.data.rooms[0].id || res.data.rooms[0]._id);
        }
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

  // Fetch guesthouse reviews from dedicated reviews API
  const fetchGuesthouseReviews = async () => {
    if (!guesthouseId) return;

    const rawToken = getCookie("token") || localStorage.getItem("token");
    const validToken =
      rawToken && rawToken !== "undefined" && rawToken !== "null" ? rawToken : "";

    try {
      setReviewsLoading(true);
      setReviewsError("");
      const res = await getGuestHouseReviews(guesthouseId, validToken);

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
  }, [guesthouseId]);

  // Helper: Merge & deduplicate facilities + amenities
  const getCombinedFacilities = (facilitiesArr = [], amenitiesArr = []) => {
    const raw = [...(facilitiesArr || []), ...(amenitiesArr || [])];
    const map = new Map();
    raw.forEach((item) => {
      if (item && item.name && !map.has(item.name)) {
        map.set(item.name, item);
      }
    });
    return Array.from(map.values());
  };

  // Calculate nights dynamically from checkIn and checkOut
  const calculateNights = () => {
    if (!checkIn || !checkOut) return 1;
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    const diffMs = end.getTime() - start.getTime();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 1;
  };

  const handleShareClick = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleToggleFavorite = async () => {
    const token = getCookie("token") || localStorage.getItem("token");
    if (!token || token === "undefined" || token === "null") {
      Swal.fire({
        icon: "info",
        title: "Sign In Required",
        text: "Please sign in to add or remove favorites.",
        confirmButtonColor: "#F29E4C",
      });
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

      Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title:
          res?.message ||
          (nextState ? "Added to favorites" : "Removed from favorites"),
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (err) {
      console.error("Favorite toggle error:", err);
      Swal.fire({
        icon: "error",
        title: "Action Failed",
        text:
          err.response?.data?.message ||
          err.message ||
          "Unable to update favorite.",
        confirmButtonColor: "#F29E4C",
      });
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
              <h3>Loading Guesthouse Details...</h3>
              <p>Fetching rooms, facilities, and pricing information.</p>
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
              <h3>Unable to Load Guesthouse</h3>
              <p>{error || "Guesthouse details could not be found."}</p>
              <div className="d-flex justify-content-center gap-3 mt-3">
                {guesthouseId && (
                  <button type="button" className="btn-reset" onClick={fetchDetails}>
                    <i className="fa-solid fa-rotate-right me-1" /> Try Again
                  </button>
                )}
                <Link to="/room-list" className="btn-reset text-decoration-none">
                  <i className="fa-solid fa-arrow-left me-1" /> Back to Guesthouse List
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
  const title = guesthouse.name || guesthouse.name_en || "Guesthouse";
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

  const roomsList = Array.isArray(guesthouse.rooms) ? guesthouse.rooms : [];
  const selectedRoom =
    roomsList.find((r) => (r.id || r._id) === selectedRoomId) || roomsList[0] || null;

  const propertyFacilities = getCombinedFacilities(
    guesthouse.facilities,
    guesthouse.amenities
  );
  const propertyRules = Array.isArray(guesthouse.propertyRules)
    ? guesthouse.propertyRules
    : [];

  const nights = calculateNights();
  const activeNightlyRate = selectedRoom
    ? Number(selectedRoom.pricePerNight || 0)
    : Number(guesthouse.price || 0);
  const roomBaseTotal = activeNightlyRate * nights * roomsCount;
  const cleaningFee = Number(guesthouse.cleaningFee || 0);
  const taxPercent = Number(guesthouse.taxPercent || 0);
  const taxAmount = roomBaseTotal * (taxPercent / 100);
  const grandTotal = roomBaseTotal + cleaningFee + taxAmount;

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

  const cleanPhone = (guesthouse.contactNumber || "").replace(/\D/g, "");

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
                    aria-label={isWishlist ? "Remove from favorites" : "Add to favorites"}
                  >
                    <i className={isWishlist ? "fa-solid fa-heart" : "fa-regular fa-heart"} />
                    {isWishlist ? "Saved" : "Save"}
                    <span className="wishlist-tooltip-chip top">
                      {isWishlist ? "Remove from favorites" : "Add to favorites"}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="guesthouse-action-btn"
                    onClick={handleShareClick}
                    title="Share this property"
                  >
                    <i className="fa-solid fa-share-nodes" />
                    {copiedLink ? "Link Copied!" : "Share"}
                  </button>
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
                      <i className="fa-solid fa-images text-teal me-2" /> Property Photos (
                      {galleryImages.length})
                    </span>
                  </div>
                  <div className="gallery-view-toggle">
                    <button
                      type="button"
                      className={`gallery-view-btn ${galleryMode === "mosaic" ? "active" : ""}`}
                      onClick={() => setGalleryMode("mosaic")}
                    >
                      <i className="fa-solid fa-grip" /> Grid View
                    </button>
                    <button
                      type="button"
                      className={`gallery-view-btn ${galleryMode === "slider" ? "active" : ""}`}
                      onClick={() => setGalleryMode("slider")}
                    >
                      <i className="fa-solid fa-film" /> Slideshow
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
                        ? `Rooms (${roomsList.length})`
                        : tab === "Rules"
                        ? "Property Rules"
                        : tab === "Reviews"
                        ? `Reviews (${reviewsTabCount})`
                        : tab}
                    </button>
                  ))}
                </div>

                {/* 1. Rooms & Rates Tab */}
                {activeTab === "Rooms" && (
                  <div className="guesthouse-tab-card">
                    <div className="tab-section-header">
                      <h3>
                        <i className="fa-solid fa-bed" /> Available Rooms ({roomsList.length})
                      </h3>
                    </div>

                    {roomsList.length === 0 ? (
                      <p className="text-muted mb-0">No rooms available for this guesthouse.</p>
                    ) : (
                      <div className="rooms-list-container">
                        {roomsList.map((room) => {
                          const roomId = room.id || room._id;
                          const isSelected = selectedRoom && (selectedRoom.id || selectedRoom._id) === roomId;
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
                                      ${Number(room.pricePerNight || 0).toLocaleString()}{" "}
                                      <span>/ night</span>
                                    </h5>
                                    <div className="room-rates-pills">
                                      {room.priceWeekly !== undefined && (
                                        <span className="room-rate-chip">
                                          Weekly: ${Number(room.priceWeekly).toLocaleString()}
                                        </span>
                                      )}
                                      {room.priceMonthly !== undefined && (
                                        <span className="room-rate-chip">
                                          Monthly: ${Number(room.priceMonthly).toLocaleString()}
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  <div className="room-card-actions">
                                    <button
                                      type="button"
                                      className={`room-select-btn ${isSelected ? "selected" : ""}`}
                                      onClick={() => setSelectedRoomId(roomId)}
                                    >
                                      {isSelected ? (
                                        <>
                                          <i className="fa-solid fa-check me-1" /> Selected Room
                                        </>
                                      ) : (
                                        "Select This Room"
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
                            <small className="text-muted d-block">Atoll &amp; Island</small>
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
                              <h6>Atoll</h6>
                              <p>{guesthouse.atoll.name}</p>
                            </div>
                          </div>
                        )}
                        {guesthouse.island?.name && (
                          <div className="location-meta-box">
                            <i className="fa-solid fa-umbrella-beach" />
                            <div>
                              <h6>Island</h6>
                              <p>{guesthouse.island.name}</p>
                            </div>
                          </div>
                        )}
                        {guesthouse.address && (
                          <div className="location-meta-box">
                            <i className="fa-solid fa-location-dot" />
                            <div>
                              <h6>Address</h6>
                              <p>{guesthouse.address}</p>
                            </div>
                          </div>
                        )}
                        {guesthouse.contactNumber && (
                          <div className="location-meta-box">
                            <i className="fa-solid fa-phone" />
                            <div>
                              <h6>Contact Number</h6>
                              <p>{guesthouse.contactNumber}</p>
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
                          {selectedRoom
                            ? `${selectedRoom.roomCategory?.name || "Room"}${
                                selectedRoom.roomNo ? ` (#${selectedRoom.roomNo})` : ""
                              }`
                            : "Starting Rate"}
                        </small>
                        <div className="price-active-rate">
                          ${activeNightlyRate.toLocaleString()} <span>/ night</span>
                        </div>
                      </div>
                      <span className="guesthouse-rating-pill">
                        <i className="fa-solid fa-star" /> {ratingScore}
                      </span>
                    </div>

                    <form onSubmit={(e) => e.preventDefault()}>
                      {/* Selected Room Type */}
                      {roomsList.length > 0 && (
                        <div className="booking-form-group">
                          <label className="booking-form-label">Selected Room</label>
                          <div className="booking-input-wrap">
                            <i className="fa-solid fa-bed" />
                            <select
                              value={selectedRoom ? selectedRoom.id || selectedRoom._id : ""}
                              onChange={(e) => setSelectedRoomId(e.target.value)}
                            >
                              {roomsList.map((rm) => {
                                const rmId = rm.id || rm._id;
                                return (
                                  <option key={rmId} value={rmId}>
                                    {rm.roomCategory?.name || "Room"}
                                    {rm.roomNo ? ` (#${rm.roomNo})` : ""} - $
                                    {Number(rm.pricePerNight || 0).toLocaleString()}/night
                                  </option>
                                );
                              })}
                            </select>
                          </div>
                        </div>
                      )}

                      {/* Dates */}
                      <div className="booking-form-group">
                        <label className="booking-form-label">
                          Stay Dates ({nights} Night{nights > 1 ? "s" : ""})
                        </label>
                        <div className="booking-date-inputs">
                          <div className="booking-input-wrap">
                            <i className="fa-solid fa-calendar-days" />
                            <input
                              type="date"
                              min={todayStr}
                              value={checkIn}
                              onChange={(e) => setCheckIn(e.target.value)}
                            />
                          </div>
                          <div className="booking-input-wrap">
                            <i className="fa-solid fa-calendar-check" />
                            <input
                              type="date"
                              min={checkIn || todayStr}
                              value={checkOut}
                              onChange={(e) => setCheckOut(e.target.value)}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Guests & Rooms */}
                      <div className="booking-form-group">
                        <div className="row g-2">
                          <div className="col-4">
                            <label className="booking-form-label">Rooms</label>
                            <div className="booking-input-wrap">
                              <select
                                value={roomsCount}
                                onChange={(e) => setRoomsCount(Number(e.target.value))}
                              >
                                {[1, 2, 3, 4, 5].map((n) => (
                                  <option key={n} value={n}>
                                    {n}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <div className="col-4">
                            <label className="booking-form-label">Adults</label>
                            <div className="booking-input-wrap">
                              <select
                                value={adultsCount}
                                onChange={(e) => setAdultsCount(Number(e.target.value))}
                              >
                                {[1, 2, 3, 4, 5, 6].map((n) => (
                                  <option key={n} value={n}>
                                    {n}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <div className="col-4">
                            <label className="booking-form-label">Children</label>
                            <div className="booking-input-wrap">
                              <select
                                value={childrenCount}
                                onChange={(e) => setChildrenCount(Number(e.target.value))}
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

                      {/* Price Breakdown from API values */}
                      <div className="booking-price-breakdown">
                        <div className="breakdown-line">
                          <span>
                            ${activeNightlyRate.toLocaleString()} × {nights} night
                            {nights > 1 ? "s" : ""} × {roomsCount} room{roomsCount > 1 ? "s" : ""}
                          </span>
                          <span>${roomBaseTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                        {cleaningFee > 0 && (
                          <div className="breakdown-line">
                            <span>Cleaning Fee</span>
                            <span>${cleaningFee.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </div>
                        )}
                        {taxPercent > 0 && (
                          <div className="breakdown-line">
                            <span>Taxes ({taxPercent}%)</span>
                            <span>${taxAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </div>
                        )}
                        <div className="breakdown-line total">
                          <span>Estimated Total</span>
                          <span>${grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                      </div>

                      <button type="button" className="btn-guesthouse-reserve">
                        <i className="fa-solid fa-bolt" /> Reserve Guesthouse
                      </button>
                    </form>
                  </div>

                  {/* Property Contact Box using API contactNumber */}
                  {guesthouse.contactNumber && (
                    <div className="guesthouse-host-card">
                      <div className="host-card-top">
                        <div className="host-card-details">
                          <h5>{title} Contact</h5>
                          <p>
                            <i className="fa-solid fa-phone me-1 text-teal" />{" "}
                            {guesthouse.contactNumber}
                          </p>
                        </div>
                      </div>
                      <div className="d-flex flex-column gap-2 mt-2">
                        <a href={`tel:${guesthouse.contactNumber}`} className="btn-whatsapp-host">
                          <i className="fa-solid fa-phone" /> Call Property ({guesthouse.contactNumber})
                        </a>
                        {cleanPhone && (
                          <a
                            href={`https://wa.me/${cleanPhone}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-whatsapp-host"
                          >
                            <i className="fa-brands fa-whatsapp fs-5" /> Chat on WhatsApp
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <Footer />
      <FooterCopyRight />
    </>
  );
};

export default GuesthouseDetails;
