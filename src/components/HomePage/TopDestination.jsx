import React, { useState, useEffect } from 'react';
import Slider from "react-slick";
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useCurrency } from '../../context/CurrencyContext';
import { API_BASE_URL, getTopDestinations } from '../../api/guesthouseApi';

import "slick-carousel/slick/slick.css";

const FALLBACK_DEST_IMAGE = 'assets/images/top-destination-img/destination1.jpg';

const resolveDestinationImage = (imgPath) => {
  if (!imgPath || typeof imgPath !== 'string') return FALLBACK_DEST_IMAGE;
  if (/^https?:\/\//i.test(imgPath)) return imgPath;
  const cleanBase = API_BASE_URL.replace(/\/+$/, '');
  const cleanPath = imgPath.replace(/^\/+/, '');
  return `${cleanBase}/${cleanPath}`;
};

const SlickArrowLeft = (props) => {
  const buttonProps = { ...props };
  delete buttonProps.currentSlide;
  delete buttonProps.slideCount;
  return (
    <button
      {...buttonProps}
      className="dest-slick-nav prev"
      aria-label="Previous Destination"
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
      className="dest-slick-nav next"
      aria-label="Next Destination"
      type="button"
    >
      <i className="fa-solid fa-chevron-right" />
    </button>
  );
};

const DestinationCard = ({ destination, t, currencySymbol, isLocal }) => {
  const destId = destination.id || destination._id;
  const imgSrc = resolveDestinationImage(destination.atollImage);
  const countNum = Number(destination.accommodationsCount ?? 0);
  const priceVal = Number(
    isLocal
      ? destination.startingPrice ?? 0
      : destination.touristPrice ?? destination.startingPrice ?? 0
  );
  const islands = Array.isArray(destination.islands) ? destination.islands.slice(0, 3) : [];
  const targetUrl = destId ? `/room-list?atollId=${destId}` : '/room-list';

  return (
    <div className="dest-slide-item">
      <div className="modern-dest-card shadow-sm">
        <div className="dest-img-wrap">
          <img
            src={imgSrc}
            alt={destination.name || "Destination"}
            className="dest-img"
            onError={(e) => {
              e.target.onerror = null;
              e.target.src = FALLBACK_DEST_IMAGE;
            }}
          />
          <div className="dest-img-overlay" />

          {/* Starting Price */}
          {priceVal > 0 && (
            <div className="dest-price-chip">
              <small>{t("fromPrice", "From")}</small>
              <strong>{currencySymbol}{priceVal.toLocaleString()}</strong>
              <small>{t("perNight", "/ night")}</small>
            </div>
          )}
        </div>

        <div className="dest-card-body">
          <div className="dest-meta-count">
            <i className="fa-solid fa-hotel" /> {countNum} {t("accommodationsLabel", "Accommodations")}
          </div>

          <h4 className="dest-name">{destination.name}</h4>

          <div className="dest-highlights-row">
            {islands.map((islandName, i) => (
              <span key={i} className="highlight-tag" title={islandName}>
                • {islandName}
              </span>
            ))}
          </div>

          <div className="dest-card-footer">
            <Link to={targetUrl} className="btn-dest-explore">
              <span>{t("exploreRooms", "Explore Rooms")}</span>
              <i className="fa-solid fa-arrow-right" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

const TopDestinations = () => {
  const { t, lang } = useLanguage();
  const { currencySymbol, isLocal } = useCurrency();
  const [destinations, setDestinations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    getTopDestinations({ lang, limit: 10 })
      .then((res) => {
        if (cancelled) return;
        if (res?.success && Array.isArray(res.data)) {
          setDestinations(res.data);
        } else {
          setDestinations([]);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch top destinations:", err);
        if (!cancelled) setDestinations([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [lang]);

  const count = destinations.length;
  const settings = {
    dots: count > 1,
    infinite: count > 4,
    speed: 600,
    slidesToShow: Math.min(4, Math.max(1, count)),
    slidesToScroll: 1,
    autoplay: count > 4,
    autoplaySpeed: 4000,
    pauseOnHover: true,
    arrows: count > 1,
    prevArrow: <SlickArrowLeft />,
    nextArrow: <SlickArrowRight />,
    responsive: [
      {
        breakpoint: 1200,
        settings: { slidesToShow: Math.min(3, Math.max(1, count)), infinite: count > 3 }
      },
      {
        breakpoint: 991,
        settings: { slidesToShow: Math.min(2, Math.max(1, count)), infinite: count > 2 }
      },
      {
        breakpoint: 576,
        settings: { slidesToShow: 1, arrows: false, infinite: count > 1 }
      }
    ]
  };

  if (!loading && count === 0) {
    return null;
  }

  return (
    <section className="home-destinations-section">
      <div className="container">
        {/* Section Heading */}
        <div className="section-center-header text-center">
          <div className="section-badge-pill">
            <i className="fa-solid fa-map-location-dot" /> {t("exploreAtollsBadge")}
          </div>
          <h2 className="section-main-heading">
            {t("topDestinationsTitle")}
          </h2>
          <p className="section-subtitle">
            {t("topDestinationsSub")}
          </p>
        </div>

        {/* Destinations Carousel */}
        <div className="dest-slider-container">
          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border" style={{ color: "#F29E4C" }} role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
            </div>
          ) : (
            <Slider {...settings}>
              {destinations.map((destination) => (
                <DestinationCard
                  key={destination.id || destination._id}
                  destination={destination}
                  t={t}
                  currencySymbol={currencySymbol}
                  isLocal={isLocal}
                />
              ))}
            </Slider>
          )}
        </div>

        {/* Bottom Destination CTA */}
        <div className="text-center mt-5">
          <Link to="/room-list" className="btn-view-all-dest">
            <span>{t("exploreRooms")}</span>
            <i className="fa-solid fa-arrow-right" />
          </Link>
        </div>
      </div>
    </section>
  );
};

export default TopDestinations;
