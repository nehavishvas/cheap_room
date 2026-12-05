import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';

const HERO_IMAGE = "assets/images/slider-img/maldives-beach-banner.jpg";

const ATOLL_ISLANDS = {
  HaaAlif: ["Baarah", "Dhiddhoo", "Filladhoo", "Hoarafushi", "Ihavandhoo", "Kelaa", "Utheemu", "Vashafaru"],
  HaaDhaalu: ["Hanimaadhoo", "Finey", "Kulhudhuffushi", "Kumundhoo", "Naivaadhoo", "Nolhivaranfaru"],
  Kaafu: ["Male", "Hulhumale", "Maafushi", "Gulhi", "Guraidhoo", "Dhiffushi", "Thulusdhoo"],
  AlifAlif: ["Rasdhoo", "Ukulhas", "Mathiveri", "Thoddoo", "Feridhoo"],
  AlifDhaal: ["Mahibadhoo", "Maamigili", "Dhigurah", "Dhangethi", "Omadhoo"],
  Baa: ["Dharavandhoo", "Eydhafushi", "Fulhadhoo", "Kamadhoo", "Kihaadhoo"]
};

const GuestCounter = ({ rooms, setRooms, adults, setAdults, children, setChildren, t }) => {
  const [showPopup, setShowPopup] = useState(false);
  const popupRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (popupRef.current && !popupRef.current.contains(e.target)) {
        setShowPopup(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const displayValue = `${rooms} ${
    rooms > 1 ? t("roomPlural") : t("roomSingular")
  }, ${adults} ${adults > 1 ? t("adultPlural") : t("adultSingular")}${
    children > 0
      ? `, ${children} ${children > 1 ? t("childPlural") : t("childSingular")}`
      : ""
  }`;

  return (
    <div className="hero-guest-counter-wrap" ref={popupRef}>
      <div
        className="hero-input-field clickable-field"
        onClick={() => setShowPopup(!showPopup)}
      >
        <span className="field-icon">
          <i className="fa-solid fa-user-group" />
        </span>
        <div className="field-content">
          <label className="field-label">{t("guestsAndRooms")}</label>
          <div className="field-value-text">{displayValue}</div>
        </div>
        <span className="field-dropdown-arrow">
          <i className={`fa-solid fa-chevron-down ${showPopup ? "rotate-up" : ""}`} />
        </span>
      </div>

      {showPopup && (
        <div className="hero-guest-popup shadow-lg">
          <div className="guest-popup-header">
            <h6>{t("selectGuestsRooms")}</h6>
            <button
              type="button"
              className="guest-popup-close"
              onClick={() => setShowPopup(false)}
            >
              <i className="fa-solid fa-xmark" />
            </button>
          </div>

          <div className="guest-counter-row">
            <div className="counter-label-wrap">
              <strong>{t("roomsLabel")}</strong>
              <small>{t("min1Room")}</small>
            </div>
            <div className="counter-btn-group">
              <button
                type="button"
                className="counter-btn"
                disabled={rooms <= 1}
                onClick={() => setRooms((r) => Math.max(1, r - 1))}
              >
                -
              </button>
              <span className="counter-number">{rooms}</span>
              <button
                type="button"
                className="counter-btn"
                onClick={() => setRooms((r) => r + 1)}
              >
                +
              </button>
            </div>
          </div>

          <div className="guest-counter-row">
            <div className="counter-label-wrap">
              <strong>{t("adultsLabel")}</strong>
              <small>{t("ages18Plus")}</small>
            </div>
            <div className="counter-btn-group">
              <button
                type="button"
                className="counter-btn"
                disabled={adults <= 1}
                onClick={() => setAdults((a) => Math.max(1, a - 1))}
              >
                -
              </button>
              <span className="counter-number">{adults}</span>
              <button
                type="button"
                className="counter-btn"
                onClick={() => setAdults((a) => a + 1)}
              >
                +
              </button>
            </div>
          </div>

          <div className="guest-counter-row">
            <div className="counter-label-wrap">
              <strong>{t("childrenLabel")}</strong>
              <small>{t("ages0to17")}</small>
            </div>
            <div className="counter-btn-group">
              <button
                type="button"
                className="counter-btn"
                disabled={children <= 0}
                onClick={() => setChildren((c) => Math.max(0, c - 1))}
              >
                -
              </button>
              <span className="counter-number">{children}</span>
              <button
                type="button"
                className="counter-btn"
                onClick={() => setChildren((c) => c + 1)}
              >
                +
              </button>
            </div>
          </div>

          <div className="guest-popup-footer">
            <button
              type="button"
              className="btn-guest-apply"
              onClick={() => setShowPopup(false)}
            >
              {t("apply")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const HeroSection = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();

  // Search Filter State
  const [destination, setDestination] = useState({
    atoll: '',
    island: '',
    roomType: '',
    checkIn: '',
    checkOut: ''
  });

  const [rooms, setRooms] = useState(1);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);

  const handleSelectChange = (e) => {
    const { name, value } = e.target;
    setDestination((prev) => ({
      ...prev,
      [name]: value,
      ...(name === "atoll" ? { island: "" } : {})
    }));
  };

  const handleSearch = (e) => {
    e.preventDefault();
    console.log("Searching with:", { ...destination, rooms, adults, children });
    navigate("/room-list");
  };

  const availableIslands = destination.atoll && ATOLL_ISLANDS[destination.atoll]
    ? ATOLL_ISLANDS[destination.atoll]
    : Object.values(ATOLL_ISLANDS).flat().slice(0, 14);

  // Today's date string for min date in picker
  const todayStr = new Date().toISOString().split('T')[0];

  return (
    <section className="modern-hero-section">
      {/* Single Static Hero Banner */}
      <div className="hero-banner-slider">
        <div
          className="hero-slide-item active"
          style={{
            backgroundImage: `url(${HERO_IMAGE})`,
            transform: "none"
          }}
        >
          <div
            className="hero-slide-overlay"
            style={{
              background:
                "linear-gradient(180deg, rgba(10, 42, 40, 0.25) 0%, rgba(0, 0, 0, 0.45) 100%)"
            }}
          />
          <div className="container hero-slide-content-container">
            <div className="hero-slide-content text-center">
              <span className="hero-slide-badge">
                {t("heroBadge")}
              </span>
              <h1 className="hero-slide-title">
                {t("heroTitle")}
              </h1>
              <p className="hero-slide-subtitle">
                {t("heroSubtitle")}
              </p>

              {/* Trust Highlights */}
              <div className="hero-trust-row">
                <span className="trust-item">
                  <i className="fa-solid fa-circle-check" /> {t("bestPriceGuarantee")}
                </span>
                <span className="trust-dot">•</span>
                <span className="trust-item">
                  <i className="fa-solid fa-bolt" /> {t("instantConfirmation")}
                </span>
                <span className="trust-dot">•</span>
                <span className="trust-item">
                  <i className="fa-solid fa-headset" /> {t("islandSupport247")}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Centered Compact Search Filter Card */}
      <div className="hero-search-wrapper">
        <div className="container">
          <div className="hero-search-card hero-search-compact shadow-lg">
            {/* Filter Form */}
            <form onSubmit={handleSearch} className="hero-search-form">
              {/* Row 1: Atoll, Island, Room Type */}
              <div className="row g-2 align-items-center">
                <div className="col-lg-4 col-md-4 col-12">
                  <div className="hero-input-field">
                    <span className="field-icon">
                      <i className="fa-solid fa-map-location-dot" />
                    </span>
                    <div className="field-content">
                      <label className="field-label">{t("destinationAtoll")}</label>
                      <select
                        name="atoll"
                        className="hero-form-select"
                        value={destination.atoll}
                        onChange={handleSelectChange}
                      >
                        <option value="">{t("allAtolls")}</option>
                        <option value="HaaAlif">Haa Alif Atoll</option>
                        <option value="HaaDhaalu">Haa Dhaalu Atoll</option>
                        <option value="Kaafu">Kaafu Atoll (Malé)</option>
                        <option value="AlifAlif">Alif Alif Atoll</option>
                        <option value="AlifDhaal">Alif Dhaal (Ari)</option>
                        <option value="Baa">Baa Atoll (UNESCO)</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="col-lg-4 col-md-4 col-12">
                  <div className="hero-input-field">
                    <span className="field-icon">
                      <i className="fa-solid fa-umbrella-beach" />
                    </span>
                    <div className="field-content">
                      <label className="field-label">{t("island")}</label>
                      <select
                        name="island"
                        className="hero-form-select"
                        value={destination.island}
                        onChange={handleSelectChange}
                      >
                        <option value="">{t("selectIsland")}</option>
                        {availableIslands.map((isl) => (
                          <option key={isl} value={isl}>
                            {isl}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="col-lg-4 col-md-4 col-12">
                  <div className="hero-input-field">
                    <span className="field-icon">
                      <i className="fa-solid fa-bed" />
                    </span>
                    <div className="field-content">
                      <label className="field-label">{t("roomType")}</label>
                      <select
                        name="roomType"
                        className="hero-form-select"
                        value={destination.roomType}
                        onChange={handleSelectChange}
                      >
                        <option value="">{t("allRoomTypes")}</option>
                        <option value="Single Room">Single Room</option>
                        <option value="Double Room">Double Room</option>
                        <option value="Deluxe Room">Deluxe Room</option>
                        <option value="Water Villa">Water Villa</option>
                        <option value="Beach Villa">Beach Villa</option>
                        <option value="Family Suite">Family Suite</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Row 2: Dates, Guests & Inline Search CTA */}
              <div className="row g-2 align-items-center mt-1">
                <div className="col-lg-5 col-md-6 col-12">
                  <div className="hero-input-field date-split-field">
                    <span className="field-icon">
                      <i className="fa-solid fa-calendar-days" />
                    </span>
                    <div className="field-content-split">
                      <div className="date-sub-box">
                        <label className="field-label">{t("checkIn")}</label>
                        <input
                          type="date"
                          name="checkIn"
                          className="hero-form-date"
                          min={todayStr}
                          value={destination.checkIn}
                          onChange={handleSelectChange}
                        />
                      </div>
                      <span className="date-divider">→</span>
                      <div className="date-sub-box">
                        <label className="field-label">{t("checkOut")}</label>
                        <input
                          type="date"
                          name="checkOut"
                          className="hero-form-date"
                          min={destination.checkIn || todayStr}
                          value={destination.checkOut}
                          onChange={handleSelectChange}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="col-lg-4 col-md-6 col-12">
                  <GuestCounter
                    rooms={rooms}
                    setRooms={setRooms}
                    adults={adults}
                    setAdults={setAdults}
                    children={children}
                    setChildren={setChildren}
                    t={t}
                  />
                </div>

                <div className="col-lg-3 col-md-12 col-12">
                  <button type="submit" className="btn-hero-search btn-hero-search-inline">
                    <i className="fa-solid fa-magnifying-glass" />
                    <span>{t("searchRooms")}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
