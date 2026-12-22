import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useCurrency } from '../../context/CurrencyContext';
import { getCookie } from '../../utils/cookieUtils';
import {
  getRecommendedGuestHouses,
  getFilterOptions,
  getFavoritesList,
  toggleFavoriteGuestHouse,
} from '../../api/guesthouseApi';

const getAuthToken = () => {
  const token = getCookie("token") || localStorage.getItem("token");
  return token && token !== "undefined" && token !== "null" ? token : null;
};

const RoomCard = ({ item, t, currencySymbol, isLocal, isLiked, onToggleFavorite, favLoading }) => {
  const itemId = item.id || item._id;
  const imgSrc =
    item.primaryImage ||
    (Array.isArray(item.guestHouseImage) && item.guestHouseImage[0]) ||
    "assets/images/room-img/room-1.jpg";
  const priceVal = Number(
    isLocal
      ? item.startingPrice ?? item.highlightedRoom?.pricePerNight ?? 0
      : item.touristPrice ??
          item.highlightedRoom?.touristPricePerNight ??
          item.startingPrice ??
          item.highlightedRoom?.pricePerNight ??
          0
  );
  const ratingVal = item.rating ?? "0.0";
  const reviewsCount = Number(item.totalReviews ?? item.reviews ?? 0);
  const locationLabel =
    [item.island?.name, item.atoll?.name].filter(Boolean).join(", ") ||
    item.address ||
    "";
  const highlighted = item.highlightedRoom || {};
  const facilities = Array.isArray(item.facilities) ? item.facilities.slice(0, 2) : [];

  return (
    <div className="col-xl-4 col-lg-4 col-md-6 col-sm-12">
      <div className="modern-room-card shadow-sm">
        {/* Card Thumbnail */}
        <div className="room-card-thumb-wrap">
          <img
            src={imgSrc}
            alt={item.name || "Guesthouse"}
            className="room-card-img"
            onError={(e) => {
              e.target.onerror = null;
              e.target.src = "assets/images/room-img/room-1.jpg";
            }}
          />

          {/* Floating Badge */}
          {item.badge && (
            <span className="room-card-badge">{item.badge}</span>
          )}

          {/* Wishlist Button */}
          <button
            type="button"
            className={`room-wishlist-btn ${isLiked ? "liked" : ""}`}
            onClick={() => onToggleFavorite(itemId)}
            disabled={favLoading}
            aria-label={isLiked ? t("removeFromFavorites") : t("addToFavorites")}
          >
            <i className={`fa-${isLiked ? "solid" : "regular"} fa-heart`} />
          </button>

          {/* Price Tag */}
          <div className="room-card-price-tag">
            <span className="price-amount">{currencySymbol}{priceVal.toLocaleString()}</span>
            <small className="price-unit">{t("perNight")}</small>
          </div>
        </div>

        {/* Card Body */}
        <div className="room-card-body">
          {/* Rating & Location */}
          <div className="room-card-top-meta">
            <div className="room-rating-wrap">
              <i className="fa-solid fa-star" />
              <strong>{ratingVal}</strong>
              <small>({reviewsCount} {t("reviewsWord")})</small>
            </div>
            {locationLabel && (
              <span className="room-location-text text-truncate" style={{ maxWidth: "48%" }}>
                <i className="fa-solid fa-location-dot" /> {locationLabel}
              </span>
            )}
          </div>

          {/* Title */}
          <h4 className="room-card-title">
            <Link to={`/guesthouse-details?id=${itemId}`}>{item.name}</Link>
          </h4>

          {/* Amenities / Highlighted Room Pills */}
          <div className="room-amenities-row">
            {(highlighted.guestsText || highlighted.capacity) && (
              <span className="amenity-pill">
                <i className="fa-solid fa-users" />{" "}
                {highlighted.guestsText || `${highlighted.capacity} Guests`}
              </span>
            )}
            {highlighted.bedType && (
              <span className="amenity-pill">
                <i className="fa-solid fa-bed" /> {highlighted.bedType}
              </span>
            )}
            {highlighted.roomType && (
              <span className="amenity-pill">
                <i className="fa-solid fa-door-open" /> {highlighted.roomType}
              </span>
            )}
            {facilities.map((fac) => (
              <span className="amenity-pill" key={fac.id || fac.name}>
                <i className="fa-solid fa-check" /> {fac.name}
              </span>
            ))}
          </div>

          {/* Action Buttons */}
          <div className="room-card-actions">
            <Link
              to={`/guesthouse-details?id=${itemId}`}
              className="btn-room-action outline"
            >
              {t("viewDetails")}
            </Link>
            <Link
              to={`/guesthouse-details?id=${itemId}`}
              className="btn-room-action primary"
            >
              {t("bookNow")}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

const RoomRecommendation = () => {
  const { lang, t } = useLanguage();
  const { currencySymbol, isLocal } = useCurrency();
  const navigate = useNavigate();

  const [atollTabs, setAtollTabs] = useState([]);
  const [activeAtollId, setActiveAtollId] = useState("all");
  const [recommendedList, setRecommendedList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [wishlistMap, setWishlistMap] = useState({});
  const [favLoadingMap, setFavLoadingMap] = useState({});

  // Fetch Atoll tabs from public filter-options API
  useEffect(() => {
    let isCancelled = false;
    getFilterOptions(lang)
      .then((res) => {
        if (isCancelled) return;
        const atolls = res?.data?.atolls || res?.atolls || [];
        if (Array.isArray(atolls)) {
          setAtollTabs(atolls.filter((a) => a.status !== false).slice(0, 6));
        }
      })
      .catch(() => {});
    return () => {
      isCancelled = true;
    };
  }, [lang]);

  // Sync user's wishlist when logged in
  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setWishlistMap({});
      return;
    }

    let isCancelled = false;
    getFavoritesList(token)
      .then((res) => {
        if (isCancelled) return;
        if (res?.success && Array.isArray(res.data)) {
          const map = {};
          res.data.forEach((item) => {
            const id = item.id || item._id;
            if (id) map[id] = true;
          });
          setWishlistMap(map);
        }
      })
      .catch(() => {});

    return () => {
      isCancelled = true;
    };
  }, []);

  // Fetch top 6 recommended guesthouses by rating & reviews (with optional atollId)
  const fetchRecommended = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getRecommendedGuestHouses({
        lang,
        limit: 6,
        ...(activeAtollId !== "all" ? { atollId: activeAtollId } : {}),
      });
      if (res?.success && Array.isArray(res.data)) {
        setRecommendedList(res.data);
      } else {
        setRecommendedList([]);
      }
    } catch (err) {
      console.error("Recommended guesthouses error:", err);
      setRecommendedList([]);
    } finally {
      setLoading(false);
    }
  }, [lang, activeAtollId]);

  useEffect(() => {
    fetchRecommended();
  }, [fetchRecommended]);

  const handleToggleFavorite = async (itemId) => {
    const token = getAuthToken();
    if (!token) {
      navigate("/login");
      return;
    }
    if (!itemId || favLoadingMap[itemId]) return;

    try {
      setFavLoadingMap((prev) => ({ ...prev, [itemId]: true }));
      const res = await toggleFavoriteGuestHouse(itemId, token);
      if (res?.success) {
        const msgLower = (res?.message || "").toLowerCase();
        const nextVal =
          res?.isFavorite ??
          res?.isFavorited ??
          res?.added ??
          res?.data?.isFavorite ??
          (msgLower.includes("removed")
            ? false
            : msgLower.includes("added")
            ? true
            : !wishlistMap[itemId]);

        setWishlistMap((prev) => ({
          ...prev,
          [itemId]: Boolean(nextVal),
        }));
      }
    } catch (err) {
      console.error("Wishlist toggle error:", err);
    } finally {
      setFavLoadingMap((prev) => ({ ...prev, [itemId]: false }));
    }
  };

  return (
    <section className="home-rooms-recommend-section">
      <div className="container">
        {/* Section Header */}
        <div className="section-center-header text-center">
          <div className="section-badge-pill">
            <i className="fa-solid fa-award" /> {t("handpickedStays")}
          </div>
          <h2 className="section-main-heading">
            {t("roomsRecommendedTitle")}
          </h2>
          <p className="section-subtitle">
            {t("roomsRecommendedSubtitle")}
          </p>
        </div>

        {/* Dynamic Atoll Tab Filters */}
        <div className="rooms-tab-filter-wrap">
          <div className="rooms-tab-pill-list">
            <button
              type="button"
              className={`rooms-tab-pill ${activeAtollId === "all" ? "active" : ""}`}
              onClick={() => setActiveAtollId("all")}
            >
              {t("allRecommended")}
            </button>
            {atollTabs.map((atoll) => {
              const atollId = atoll.id || atoll._id;
              return (
                <button
                  key={atollId}
                  type="button"
                  className={`rooms-tab-pill ${activeAtollId === atollId ? "active" : ""}`}
                  onClick={() => setActiveAtollId(atollId)}
                >
                  {atoll.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Recommended Guesthouses Grid */}
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-warning" role="status">
              <span className="visually-hidden">Loading...</span>
            </div>
          </div>
        ) : recommendedList.length === 0 ? (
          <div className="text-center py-5">
            <p className="text-muted mb-0">{t("noGuesthousesFound")}</p>
          </div>
        ) : (
          <div className="row g-4">
            {recommendedList.map((item) => {
              const id = item.id || item._id;
              return (
                <RoomCard
                  key={id}
                  item={item}
                  t={t}
                  currencySymbol={currencySymbol}
                  isLocal={isLocal}
                  isLiked={Boolean(wishlistMap[id])}
                  favLoading={Boolean(favLoadingMap[id])}
                  onToggleFavorite={handleToggleFavorite}
                />
              );
            })}
          </div>
        )}

        {/* Bottom CTA Button */}
        <div className="text-center mt-5">
          <Link to="/room-list" className="btn-view-all-rooms">
            <span>{t("exploreAllRooms")}</span>
            <i className="fa-solid fa-arrow-right" />
          </Link>
        </div>
      </div>
    </section>
  );
};

export default RoomRecommendation;
