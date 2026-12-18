import React, { useState, useEffect } from "react";
import Slider from "react-slick";
import { Link } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";
import { useCurrency } from "../../context/CurrencyContext";
import { getPublicPromos } from "../../api/promoApi";
import { API_BASE_URL } from "../../api/apiConfig";

import "slick-carousel/slick/slick.css";

const FALLBACK_PROMO_IMG = "assets/images/promotion-img/accommodation-promotions1.jpg";

const resolvePromoImage = (raw) => {
  if (!raw || typeof raw !== "string") return FALLBACK_PROMO_IMG;
  if (raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("data:")) {
    return raw;
  }
  const cleanBase = API_BASE_URL.replace(/\/$/, "");
  const cleanPath = raw.startsWith("/") ? raw : `/${raw}`;
  return `${cleanBase}${cleanPath}`;
};

const SlickArrowLeft = (props) => {
  const buttonProps = { ...props };
  delete buttonProps.currentSlide;
  delete buttonProps.slideCount;
  return (
    <button
      {...buttonProps}
      className="promo-slick-nav prev"
      aria-label="Previous Offer"
      type="button"
    >
      <i className="fa-solid fa-chevron-left" />
    </button>
  );
};

const SlickArrowRight = (props) => {
  const buttonProps = { ...props };
  delete buttonProps.currentSlide;
  delete buttonProps.slideCount;
  return (
    <button
      {...buttonProps}
      className="promo-slick-nav next"
      aria-label="Next Offer"
      type="button"
    >
      <i className="fa-solid fa-chevron-right" />
    </button>
  );
};

const AccommodationPromotions = () => {
  const { lang, t } = useLanguage();
  const { currencySymbol } = useCurrency();
  const [promos, setPromos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    let isCancelled = false;
    setLoading(true);
    getPublicPromos()
      .then((res) => {
        if (isCancelled) return;
        const list = Array.isArray(res?.data) ? res.data : [];
        setPromos(list);
      })
      .catch(() => {
        if (!isCancelled) setPromos([]);
      })
      .finally(() => {
        if (!isCancelled) setLoading(false);
      });
    return () => {
      isCancelled = true;
    };
  }, []);

  const handleCopyCode = (promoId, code) => {
    if (!code) return;
    navigator.clipboard?.writeText(code);
    setCopiedId(promoId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const renderPromoCard = (offer) => {
    const offerId = offer.id || offer._id;
    const isPercent =
      String(offer.discountType || "").toLowerCase() === "percentage" ||
      String(offer.discountType || "").toLowerCase() === "percent";
    const badgeLabel = isPercent
      ? `SAVE ${offer.discountValue}%`
      : `SAVE ${currencySymbol}${offer.discountValue}`;
    const validUntil = offer.endDate
      ? new Date(offer.endDate).toLocaleDateString(undefined, {
          year: "numeric",
          month: "short",
          day: "numeric",
        })
      : "";
    const remainingText =
      offer.remainingUsage !== undefined && offer.remainingUsage !== null
        ? `${offer.remainingUsage} ${lang === "cn" ? "次剩余" : "left"}`
        : "";

    return (
      <div className="promo-offer-card shadow-sm h-100">
        {/* Banner Image */}
        <div className="promo-thumb-wrap">
          <img
            src={resolvePromoImage(offer.promoImage)}
            alt={offer.code || "Promo Offer"}
            className="promo-thumb-img"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = FALLBACK_PROMO_IMG;
            }}
          />
          <span className="promo-badge badge-discount">{badgeLabel}</span>
        </div>

        {/* Body Content */}
        <div className="promo-card-body">
          <h4 className="promo-card-title">
            {offer.title ||
              (isPercent
                ? `${offer.discountValue}% Off Your Stay & Activities`
                : `${currencySymbol}${offer.discountValue} Off Your Booking`)}
          </h4>
          <p className="promo-card-desc">
            {offer.description ||
              (remainingText
                ? `${
                    lang === "cn" ? "有效优惠码 • " : "Active promo code • "
                  }${remainingText}`
                : lang === "cn"
                ? "适用于民宿与海岛活动预订。"
                : "Valid on Guesthouse & Activity bookings.")}
          </p>

          <div className="promo-code-row">
            <div
              className="promo-coupon-box"
              style={{ cursor: "pointer" }}
              onClick={() => handleCopyCode(offerId, offer.code)}
              title="Click to copy promo code"
            >
              <small>{t("promoCodeLabel")}</small>
              <strong>
                {offer.code}{" "}
                <i
                  className={`fa-solid ${
                    copiedId === offerId ? "fa-check text-success" : "fa-copy"
                  } ms-1`}
                  style={{ fontSize: "11px" }}
                />
              </strong>
            </div>
            {validUntil && (
              <span className="promo-validity-text">
                {lang === "cn" ? "有效期至 " : "Valid till "}
                {validUntil}
              </span>
            )}
          </div>

          <div className="promo-card-footer">
            <Link to="/room-list" className="btn-claim-offer">
              <span>{t("claimOffer")}</span>
              <i className="fa-solid fa-arrow-right" />
            </Link>
          </div>
        </div>
      </div>
    );
  };

  if (!loading && promos.length === 0) {
    return null;
  }

  const settings = {
    dots: true,
    infinite: promos.length > 3,
    speed: 600,
    slidesToShow: Math.min(3, Math.max(1, promos.length)),
    slidesToScroll: 1,
    autoplay: promos.length > 3,
    autoplaySpeed: 4500,
    pauseOnHover: true,
    arrows: promos.length > 3,
    prevArrow: <SlickArrowLeft />,
    nextArrow: <SlickArrowRight />,
    responsive: [
      {
        breakpoint: 1024,
        settings: {
          slidesToShow: Math.min(2, Math.max(1, promos.length)),
        },
      },
      {
        breakpoint: 768,
        settings: {
          slidesToShow: 1,
          arrows: false,
        },
      },
    ],
  };

  return (
    <section className="home-promotions-section">
      <div className="container">
        {/* Section Heading */}
        <div className="section-center-header text-center">
          <div className="section-badge-pill">
            <i className="fa-solid fa-tag" /> {t("exclusiveDeals")}
          </div>
          <h2 className="section-main-heading">{t("offersNextStay")}</h2>
          <p className="section-subtitle">{t("offersNextStaySub")}</p>
        </div>

        {loading ? (
          <div className="text-center py-4">
            <div className="spinner-border text-warning" role="status">
              <span className="visually-hidden">Loading...</span>
            </div>
          </div>
        ) : promos.length <= 2 ? (
          <div className="row g-4 justify-content-center">
            {promos.map((offer) => (
              <div
                key={offer.id || offer._id}
                className="col-lg-4 col-md-6 col-12"
              >
                {renderPromoCard(offer)}
              </div>
            ))}
          </div>
        ) : (
          <div className="promo-slider-container">
            <Slider {...settings}>
              {promos.map((offer) => (
                <div key={offer.id || offer._id} className="promo-slide-item">
                  {renderPromoCard(offer)}
                </div>
              ))}
            </Slider>
          </div>
        )}
      </div>
    </section>
  );
};

export default AccommodationPromotions;
