import React, { useState, useEffect, useCallback, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import Header from "../Header";
import Footer from "../Footer";
import FooterCopyRight from "../FooterCopyRight";
import { useLanguage } from "../../context/LanguageContext";
import { useCurrency } from "../../context/CurrencyContext";
import { getActivityCategories, getPublicActivities } from "../../api/activitiesApi";
import { getFilterOptions, getIslandsByAtoll } from "../../api/guesthouseApi";
import { API_BASE_URL } from "../../api/apiConfig";

const FALLBACK_ACTIVITY_IMG = "assets/images/aboutsImg/milaidhoo-maldives.jpg";

const resolveActivityImage = (raw) => {
  if (!raw || typeof raw !== "string") return FALLBACK_ACTIVITY_IMG;
  if (raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("data:")) {
    return raw;
  }
  const cleanBase = API_BASE_URL.replace(/\/$/, "");
  const cleanPath = raw.startsWith("/") ? raw : `/${raw}`;
  return `${cleanBase}${cleanPath}`;
};

const getCategoryIconClass = (name = "") => {
  const n = String(name).toLowerCase();
  if (n.includes("snorkel") || n.includes("scuba") || n.includes("div")) return "fa-water";
  if (n.includes("fish")) return "fa-fish";
  if (n.includes("boat") || n.includes("cruise") || n.includes("glass")) return "fa-ship";
  if (n.includes("jet") || n.includes("wake") || n.includes("wind") || n.includes("surf") || n.includes("kite") || n.includes("paddle") || n.includes("kayak")) return "fa-person-swimming";
  if (n.includes("horse")) return "fa-horse";
  if (n.includes("bonfire") || n.includes("bbq") || n.includes("fire")) return "fa-fire";
  if (n.includes("dolphin") || n.includes("whale")) return "fa-water";
  if (n.includes("cook") || n.includes("food") || n.includes("picnic")) return "fa-utensils";
  if (n.includes("star")) return "fa-moon";
  if (n.includes("photo")) return "fa-camera";
  if (n.includes("cultural") || n.includes("boduberu") || n.includes("music")) return "fa-music";
  if (n.includes("walk") || n.includes("tour") || n.includes("hopping")) return "fa-route";
  if (n.includes("zip") || n.includes("para")) return "fa-wind";
  if (n.includes("sandbank") || n.includes("beach") || n.includes("island")) return "fa-umbrella-beach";
  return "fa-compass";
};

const Activities = () => {
  const { lang, t } = useLanguage();
  const { rateType } = useCurrency();
  const navigate = useNavigate();
  const categoryTrackRef = useRef(null);
  const [showAllCategories, setShowAllCategories] = useState(false);

  const scrollCategories = (dir) => {
    if (!categoryTrackRef.current) return;
    categoryTrackRef.current.scrollBy({
      left: dir === "left" ? -420 : 420,
      behavior: "smooth",
    });
  };

  // Filter states
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedAtoll, setSelectedAtoll] = useState("");
  const [selectedIsland, setSelectedIsland] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [dateFilterMode, setDateFilterMode] = useState("exact"); // "exact" | "range"
  const [exactDate, setExactDate] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const todayStr = new Date().toISOString().split("T")[0];

  // Dropdown & Category pills options
  const [atollsList, setAtollsList] = useState([]);
  const [islandsList, setIslandsList] = useState([]);
  const [islandsLoading, setIslandsLoading] = useState(false);
  const [categoriesList, setCategoriesList] = useState([]);

  // Data & pagination states
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    limit: 10,
  });

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchInput.trim();
      setDebouncedSearch((prev) => {
        if (prev !== trimmed) setPage(1);
        return trimmed;
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // API #56: Fetch Activity Categories for top pill tabs
  useEffect(() => {
    let isCancelled = false;
    getActivityCategories(lang)
      .then((res) => {
        if (isCancelled) return;
        const cats = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res?.categories)
            ? res.categories
            : [];
        setCategoriesList(cats.filter((c) => c.status !== false));
      })
      .catch(() => {
        if (!isCancelled) setCategoriesList([]);
      });
    return () => {
      isCancelled = true;
    };
  }, [lang]);

  // Fetch Atolls from public filter-options API
  useEffect(() => {
    let isCancelled = false;
    getFilterOptions(lang)
      .then((res) => {
        if (isCancelled) return;
        const atolls = res?.data?.atolls || res?.atolls || [];
        setAtollsList(Array.isArray(atolls) ? atolls : []);
      })
      .catch(() => {
        if (!isCancelled) setAtollsList([]);
      });
    return () => {
      isCancelled = true;
    };
  }, [lang]);

  // Fetch Islands when an Atoll is selected
  useEffect(() => {
    if (!selectedAtoll) {
      setIslandsList([]);
      return;
    }

    let isCancelled = false;
    setIslandsLoading(true);
    getIslandsByAtoll(selectedAtoll, lang)
      .then((res) => {
        if (isCancelled) return;
        const isl = Array.isArray(res?.data?.islands)
          ? res.data.islands
          : Array.isArray(res?.data)
            ? res.data
            : [];
        setIslandsList(isl);
      })
      .catch(() => {
        if (!isCancelled) setIslandsList([]);
      })
      .finally(() => {
        if (!isCancelled) setIslandsLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [selectedAtoll, lang]);

  // API #57: Fetch Activities from /api/public/activities
  const fetchActivities = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const res = await getPublicActivities({
        category: selectedCategory,
        atoll: selectedAtoll,
        island: selectedIsland,
        rateType,
        minPrice,
        maxPrice,
        ...(dateFilterMode === "exact" && exactDate ? { date: exactDate } : {}),
        ...(dateFilterMode === "range" && startDate ? { startDate } : {}),
        ...(dateFilterMode === "range" && endDate ? { endDate } : {}),
        search: debouncedSearch,
        page,
        limit,
        lang,
      });

      if (res?.success) {
        const list = Array.isArray(res.data)
          ? res.data
          : Array.isArray(res.activities)
            ? res.activities
            : [];
        setActivities(list);

        const totalItems = Number(
          res.pagination?.total ??
          res.pagination?.totalItems ??
          res.total ??
          res.count ??
          list.length
        );
        const limitNum = Number(res.pagination?.limit ?? res.limit ?? limit);
        const totalPages = Number(
          res.pagination?.totalPages ??
          res.totalPages ??
          (Math.ceil(totalItems / limitNum) || 1)
        );
        const currentPage = Number(
          res.pagination?.currentPage ?? res.pagination?.page ?? res.page ?? page
        );

        setPagination({
          currentPage,
          totalPages: Math.max(1, totalPages),
          totalItems,
          limit: limitNum,
        });
      } else {
        setActivities([]);
        setError(res?.message || "Failed to load activities.");
      }
    } catch (err) {
      console.error("Fetch activities error:", err);
      setActivities([]);
      setError(
        err.response?.data?.message || err.message || "Failed to load activities."
      );
    } finally {
      setLoading(false);
    }
  }, [
    selectedCategory,
    selectedAtoll,
    selectedIsland,
    rateType,
    minPrice,
    maxPrice,
    dateFilterMode,
    exactDate,
    startDate,
    endDate,
    debouncedSearch,
    page,
    limit,
    lang,
  ]);

  useEffect(() => {
    fetchActivities();
  }, [fetchActivities]);

  const handleClearFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setSelectedAtoll("");
    setSelectedIsland("");
    setSelectedCategory("");
    setMinPrice("");
    setMaxPrice("");
    setExactDate("");
    setStartDate("");
    setEndDate("");
    setPage(1);
  };

  const getActivityImage = (item) => {
    const raw =
      item.primaryImage ||
      item.image ||
      (Array.isArray(item.images) && item.images.length > 0 ? item.images[0] : "") ||
      (Array.isArray(item.photos) && item.photos.length > 0 ? item.photos[0] : "");
    return resolveActivityImage(raw);
  };

  const getActivityPrice = (item) => {
    if (rateType === "local") {
      return (
        item.startingLocalPrice ??
        item.localPrice ??
        item.localRate ??
        item.price?.local ??
        item.startingPrice ??
        item.price ??
        0
      );
    }
    return (
      item.startingTouristPrice ??
      item.touristPrice ??
      item.touristRate ??
      item.price?.tourist ??
      item.startingPrice ??
      item.price ??
      0
    );
  };

  const getActivityLocation = (item) => {
    const islandName =
      typeof item.island === "object" ? item.island?.name : item.islandName;
    const atollName =
      typeof item.atoll === "object" ? item.atoll?.name : item.atollName;
    if (islandName && atollName) return `${islandName}, ${atollName}`;
    return islandName || atollName || item.address || "Maldives";
  };

  const getActivityCategoryName = (item) => {
    if (typeof item.category === "object" && item.category?.name) {
      return item.category.name;
    }
    return item.categoryName || (typeof item.category === "string" ? item.category : "");
  };

  const hasActiveFilters = Boolean(
    debouncedSearch ||
    selectedAtoll ||
    selectedIsland ||
    selectedCategory ||
    minPrice ||
    maxPrice ||
    exactDate ||
    startDate ||
    endDate
  );

  const activeCategoryObj = categoriesList.find(
    (c) => String(c.id || c._id) === String(selectedCategory)
  );

  return (
    <>
      <Header />

      {/* Compact Image Breadcrumbs Section (matching RoomListFilter) */}
      <section className="breadcrumbs-main-info-area">
        <div className="container">
          <div className="row">
            <div className="col-xl-12 col-lg-12 col-md-12">
              <div className="breadcrumbs-main-content">
                <h2>{activeCategoryObj?.name || t("navActivities", "Activities")}</h2>
                <ul>
                  <li>
                    <Link to="/">{t("navHome", "Home")}</Link>
                  </li>
                  <li>
                    <i className="fas fa-angle-right" />
                  </li>
                  <li>{t("navActivities", "Activities")}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <section
        className="room-list-flter-info-area mt-4 pb-5"
        style={{ backgroundColor: "#f8fafc", minHeight: "65vh" }}
      >
        <div className="container pt-3">
          {/* Explore Popular Categories Carousel (from /api/public/activity-categories) */}
          <div className="act-cat-section">
            <div className="act-cat-header">
              <h3 className="act-cat-heading">
                <strong>{lang === "cn" ? "探索" : "Explore"}</strong>{" "}
                {lang === "cn" ? "热门活动分类" : "popular categories"}
              </h3>

              <div className="act-cat-controls">
                {categoriesList.length > 5 && (
                  <button
                    type="button"
                    className="act-cat-view-btn"
                    onClick={() => setShowAllCategories((prev) => !prev)}
                  >
                    {showAllCategories
                      ? lang === "cn"
                        ? "收起"
                        : "Show Less"
                      : lang === "cn"
                      ? "查看全部"
                      : "View More"}
                  </button>
                )}
                {!showAllCategories && (
                  <>
                    <button
                      type="button"
                      className="act-cat-arrow-btn"
                      onClick={() => scrollCategories("left")}
                      aria-label="Scroll categories left"
                    >
                      <i className="fa-solid fa-chevron-left" />
                    </button>
                    <button
                      type="button"
                      className="act-cat-arrow-btn"
                      onClick={() => scrollCategories("right")}
                      aria-label="Scroll categories right"
                    >
                      <i className="fa-solid fa-chevron-right" />
                    </button>
                  </>
                )}
              </div>
            </div>

            <div
              ref={categoryTrackRef}
              className={showAllCategories ? "act-cat-grid" : "act-cat-track"}
            >
              {/* Default Active: All Activities */}
              <button
                type="button"
                className={`act-cat-card ${selectedCategory === "" ? "active" : ""}`}
                onClick={() => {
                  setSelectedCategory("");
                  setPage(1);
                }}
              >
                <div className="act-cat-text">
                  <span className="act-cat-name">{t("allActivities")}</span>
                  <span className="act-cat-meta">
                    {pagination.totalItems > 0 && selectedCategory === ""
                      ? `(${pagination.totalItems})`
                      : `${categoriesList.length} ${lang === "cn" ? "个分类" : "categories"}`}
                  </span>
                </div>
                <span className="act-cat-icon-box">
                  <i className="fa-solid fa-layer-group" />
                </span>
              </button>

              {categoriesList.map((cat) => {
                const catId = String(cat.id || cat._id);
                const isSelected = String(selectedCategory) === catId;
                const countBadge = cat.activityCount ?? cat.count;

                return (
                  <button
                    key={catId}
                    type="button"
                    className={`act-cat-card ${isSelected ? "active" : ""}`}
                    onClick={() => {
                      setSelectedCategory(isSelected ? "" : catId);
                      setPage(1);
                    }}
                  >
                    <div className="act-cat-text">
                      <span className="act-cat-name">{cat.name}</span>
                      <span className="act-cat-meta">
                        {countBadge !== undefined && countBadge !== null
                          ? `(${countBadge})`
                          : lang === "cn"
                          ? "探索体验"
                          : "Explore"}
                      </span>
                    </div>
                    <span className="act-cat-icon-box">
                      <i className={`fa-solid ${getCategoryIconClass(cat.name)}`} />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="row g-4">
            {/* LEFT SIDEBAR: Filters */}
            <div className="col-xl-3 col-lg-4 col-md-12">
              <div
                className="bg-white rounded-4 border shadow-sm p-4 sticky-top"
                style={{ top: "95px", zIndex: 10 }}
              >
                <div className="d-flex justify-content-between align-items-center mb-3 pb-3 border-bottom">
                  <h5 className="fw-bold mb-0" style={{ color: "#1e293b", fontSize: "17px" }}>
                    <i className="fa-solid fa-sliders me-2" style={{ color: "#F29E4C" }} />
                    {t("filtersTitle")}
                  </h5>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold"
                      style={{ color: "#F29E4C" }}
                      onClick={handleClearFilters}
                    >
                      {t("resetAll")}
                    </button>
                  )}
                </div>

                {/* Search */}
                <div className="mb-4">
                  <label className="form-label fw-semibold small text-dark mb-2">
                    {t("searchActivity")}
                  </label>
                  <div className="input-group">
                    <span className="input-group-text bg-white border-end-0 text-muted">
                      <i className="fa-solid fa-magnifying-glass" />
                    </span>
                    <input
                      type="text"
                      className="form-control border-start-0"
                      placeholder={t("searchActivityPlaceholder")}
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                    />
                  </div>
                </div>

                {/* Rate Type (Auto-detected from user country) */}
                {/* <div className="mb-4">
                  <label className="form-label fw-semibold small text-dark mb-2">
                    {t("currencyAndRate")}
                  </label>
                  <div
                    className="p-2 px-3 rounded-3 small fw-semibold d-flex align-items-center justify-content-between"
                    style={{
                      backgroundColor: "#fff7ed",
                      color: "#c2410c",
                      border: "1px solid #fed7aa",
                    }}
                  >
                    <span>{rateType === "local" ? t("localRate") : t("touristRate")}</span>
                    <span>{rateType === "local" ? "MVR" : "USD ($)"}</span>
                  </div>
                </div> */}

                {/* Atoll */}
                <div className="mb-4">
                  <label className="form-label fw-semibold small text-dark mb-2">
                    {t("atollLabel")}
                  </label>
                  <select
                    className="form-select"
                    value={selectedAtoll}
                    onChange={(e) => {
                      setSelectedAtoll(e.target.value);
                      setSelectedIsland("");
                      setPage(1);
                    }}
                  >
                    <option value="">{t("allAtolls")}</option>
                    {atollsList.map((atoll) => {
                      const id = atoll.id || atoll._id;
                      return (
                        <option key={id} value={id}>
                          {atoll.name}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Island */}
                <div className="mb-4">
                  <label className="form-label fw-semibold small text-dark mb-2">
                    {t("island")}
                  </label>
                  <select
                    className="form-select"
                    value={selectedIsland}
                    disabled={!selectedAtoll || islandsLoading}
                    onChange={(e) => {
                      setSelectedIsland(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">
                      {islandsLoading
                        ? t("loadingIslands")
                        : !selectedAtoll
                          ? t("selectAtollFirst")
                          : t("allIslands")}
                    </option>
                    {islandsList.map((isl) => {
                      const id = isl.id || isl._id;
                      return (
                        <option key={id} value={id}>
                          {isl.name}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Price Range */}
                <div className="mb-4">
                  <label className="form-label fw-semibold small text-dark mb-2">
                    {t("priceRange")} ({rateType === "local" ? "MVR" : "USD"})
                  </label>
                  <div className="d-flex gap-2">
                    <input
                      type="number"
                      min="0"
                      className="form-control"
                      placeholder={t("minLabel")}
                      value={minPrice}
                      onChange={(e) => {
                        setMinPrice(e.target.value);
                        setPage(1);
                      }}  
                    />
                    <input
                      type="number"
                      min="0"
                      className="form-control"
                      placeholder={t("maxLabel")}
                      value={maxPrice}
                      onChange={(e) => {
                        setMaxPrice(e.target.value);
                        setPage(1);
                      }}
                    />
                  </div>
                </div>

                {/* Date / Date Range Filter */}
                <div>
                  <label className="form-label fw-semibold small text-dark mb-2">
                    {t("dateFilterLabel")}
                  </label>
                  <div className="d-flex gap-2 mb-2">
                    <button
                      type="button"
                      className="btn btn-sm flex-fill rounded-3 fw-semibold"
                      style={{
                        backgroundColor:
                          dateFilterMode === "exact" ? "#F29E4C" : "#f8fafc",
                        color: dateFilterMode === "exact" ? "#ffffff" : "#475569",
                        border: "1px solid #e2e8f0",
                      }}
                      onClick={() => {
                        setDateFilterMode("exact");
                        setStartDate("");
                        setEndDate("");
                        setPage(1);
                      }}
                    >
                      {t("exactDateLabel")}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm flex-fill rounded-3 fw-semibold"
                      style={{
                        backgroundColor:
                          dateFilterMode === "range" ? "#F29E4C" : "#f8fafc",
                        color: dateFilterMode === "range" ? "#ffffff" : "#475569",
                        border: "1px solid #e2e8f0",
                      }}
                      onClick={() => {
                        setDateFilterMode("range");
                        setExactDate("");
                        setPage(1);
                      }}
                    >
                      {t("dateRangeLabel")}
                    </button>
                  </div>

                  {dateFilterMode === "exact" ? (
                    <input
                      type="date"
                      className="form-control"
                      min={todayStr}
                      value={exactDate}
                      onChange={(e) => {
                        setExactDate(e.target.value);
                        setPage(1);
                      }}
                    />
                  ) : (
                    <div className="d-flex flex-column gap-2">
                      <div>
                        <small className="text-muted d-block mb-1">
                          {t("startDateLabel")}
                        </small>
                        <input
                          type="date"
                          className="form-control form-control-sm"
                          min={todayStr}
                          value={startDate}
                          onChange={(e) => {
                            const val = e.target.value;
                            setStartDate(val);
                            if (endDate && val && endDate < val) {
                              setEndDate("");
                            }
                            setPage(1);
                          }}
                        />
                      </div>
                      <div>
                        <small className="text-muted d-block mb-1">
                          {t("endDateLabel")}
                        </small>
                        <input
                          type="date"
                          className="form-control form-control-sm"
                          min={startDate || todayStr}
                          value={endDate}
                          onChange={(e) => {
                            setEndDate(e.target.value);
                            setPage(1);
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* RIGHT CONTENT: Spacious Horizontal Activity Cards (matching Guesthouse List) */}
            <div className="col-xl-9 col-lg-8 col-md-12">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4 bg-white p-3 px-4 rounded-4 border shadow-sm">
                <div>
                  <h4 className="fw-bold mb-0" style={{ color: "#1e293b", fontSize: "20px" }}>
                    {activeCategoryObj?.name || t("availableActivities")}
                  </h4>
                  <p className="text-muted mb-0 small">
                    {loading
                      ? t("loadingActivities")
                      : `${pagination.totalItems} ${pagination.totalItems === 1
                        ? t("activitySingular")
                        : t("activitiesPlural")
                      } ${t("foundWord")}`}
                  </p>
                </div>

                <div className="d-flex align-items-center gap-2">
                  <span className="small text-muted">{t("showLabel")}</span>
                  <select
                    className="form-select form-select-sm"
                    style={{ width: "80px" }}
                    value={limit}
                    onChange={(e) => {
                      setLimit(Number(e.target.value));
                      setPage(1);
                    }}
                  >
                    <option value={4}>4</option>
                    <option value={6}>6</option>
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                  </select>
                </div>
              </div>

              {loading ? (
                <div className="bg-white rounded-4 border p-5 text-center shadow-sm">
                  <div
                    className="spinner-border"
                    style={{ color: "#F29E4C", width: "2.5rem", height: "2.5rem" }}
                    role="status"
                  >
                    <span className="visually-hidden">Loading...</span>
                  </div>
                  <p className="text-muted mt-3 mb-0">{t("fetchingActivities")}</p>
                </div>
              ) : error ? (
                <div className="bg-white rounded-4 border p-5 text-center shadow-sm">
                  <i
                    className="fa-solid fa-circle-exclamation mb-3"
                    style={{ fontSize: "2.2rem", color: "#ef4444" }}
                  />
                  <h5 className="fw-bold" style={{ color: "#1e293b" }}>
                    {t("unableLoadActivities")}
                  </h5>
                  <p className="text-muted mb-3">{error}</p>
                  <button
                    type="button"
                    className="btn text-white px-4 rounded-pill"
                    style={{ backgroundColor: "#F29E4C" }}
                    onClick={fetchActivities}
                  >
                    {t("tryAgain")}
                  </button>
                </div>
              ) : activities.length === 0 ? (
                <div className="bg-white rounded-4 border p-5 text-center shadow-sm">
                  <i
                    className="fa-solid fa-compass mb-3"
                    style={{ fontSize: "2.5rem", color: "#F29E4C" }}
                  />
                  <h5 className="fw-bold" style={{ color: "#1e293b" }}>
                    {t("noActivitiesFound")}
                  </h5>
                  <p className="text-muted mb-3">
                    {t("noActivitiesFoundSub")}
                  </p>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      className="btn text-white px-4 rounded-pill"
                      style={{ backgroundColor: "#F29E4C" }}
                      onClick={handleClearFilters}
                    >
                      {t("clearAllFilters")}
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <div className="d-flex flex-column gap-4">
                    {activities.map((item) => {
                      const id = item.id || item._id;
                      const title = item.name || item.title || "Island Activity";
                      const categoryName = getActivityCategoryName(item);
                      const locationText = getActivityLocation(item);
                      const priceVal = getActivityPrice(item);
                      const currencySymbol = rateType === "local" ? "MVR " : "$";
                      const pkgCount = item.packageCount ?? 0;

                      return (
                        <div
                          className="card border rounded-4 shadow-sm overflow-hidden"
                          style={{ cursor: "pointer", transition: "transform 0.2s ease" }}
                          key={id}
                          onClick={() => navigate(`/activity-details?id=${id}`)}
                        >
                          <div className="row g-0 align-items-stretch">
                            {/* Left Image */}
                            <div
                              className="col-md-4 position-relative"
                              style={{ minHeight: "230px", overflow: "hidden" }}
                            >
                              <img
                                src={getActivityImage(item)}
                                alt={title}
                                style={{
                                  position: "absolute",
                                  inset: 0,
                                  width: "100%",
                                  height: "100%",
                                  objectFit: "cover",
                                  objectPosition: "center",
                                  display: "block",
                                }}
                                onError={(e) => {
                                  e.currentTarget.onerror = null;
                                  e.currentTarget.src = FALLBACK_ACTIVITY_IMG;
                                }}
                              />
                              {categoryName && (
                                <span
                                  className="badge position-absolute top-0 start-0 m-3 px-3 py-2 rounded-pill"
                                  style={{
                                    backgroundColor: "rgba(15, 23, 42, 0.82)",
                                    fontSize: "12px",
                                    fontWeight: 600,
                                  }}
                                >
                                  {categoryName}
                                </span>
                              )}
                            </div>

                            {/* Right Content */}
                            <div className="col-md-8 d-flex flex-column p-3 p-md-4">
                              <div className="d-flex flex-column flex-md-row justify-content-between align-items-start gap-2 gap-md-3 mb-2">
                                <div className="flex-grow-1 min-w-0">
                                  <div className="small text-muted mb-1">
                                    <i
                                      className="fa-solid fa-location-dot me-1"
                                      style={{ color: "#F29E4C" }}
                                    />
                                    {locationText}
                                  </div>
                                  <h4
                                    className="fw-bold mb-1"
                                    style={{
                                      color: "#1e293b",
                                      fontSize: "19px",
                                      lineHeight: 1.3,
                                    }}
                                  >
                                    {title}
                                  </h4>
                                  {item.address && (
                                    <p className="text-muted small mb-0">
                                      {item.address}
                                    </p>
                                  )}
                                </div>

                                <div
                                  className="flex-shrink-0 text-md-end"
                                  style={{ whiteSpace: "nowrap" }}
                                >
                                  <div className="small text-muted" style={{ fontSize: "12px" }}>
                                    {t("startingFrom")}
                                  </div>
                                  <div
                                    className="fw-bold"
                                    style={{
                                      color: "#F29E4C",
                                      fontSize: "22px",
                                      lineHeight: 1.15,
                                    }}
                                  >
                                    {currencySymbol}
                                    {priceVal}
                                  </div>
                                </div>
                              </div>

                              {item.description && (
                                <p
                                  className="text-secondary mt-2 mb-3"
                                  style={{
                                    fontSize: "14px",
                                    lineHeight: 1.6,
                                    display: "-webkit-box",
                                    WebkitLineClamp: 2,
                                    WebkitBoxOrient: "vertical",
                                    overflow: "hidden",
                                  }}
                                >
                                  {item.description}
                                </p>
                              )}

                              <div className="mt-auto pt-3 border-top d-flex flex-wrap justify-content-between align-items-center gap-2">
                                <div className="d-flex flex-wrap gap-2">
                                  {pkgCount > 0 && (
                                    <span
                                      className="badge rounded-pill px-3 py-2"
                                      style={{
                                        backgroundColor: "#fff7ed",
                                        color: "#ea580c",
                                        border: "1px solid #fed7aa",
                                        fontSize: "12px",
                                      }}
                                    >
                                      <i className="fa-solid fa-box-open me-1" />
                                      {pkgCount}{" "}
                                      {pkgCount === 1
                                        ? t("packageSingular")
                                        : t("packagesPlural")}{" "}
                                      {t("availableWord")}
                                    </span>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  className="btn text-white rounded-pill px-4 py-2 fw-semibold"
                                  style={{ backgroundColor: "#F29E4C", fontSize: "14px" }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    navigate(`/activity-details?id=${id}`);
                                  }}
                                >
                                  {t("viewDetailsAndBook")}
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Pagination */}
                  {pagination.totalPages > 1 && (
                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mt-4 bg-white p-3 rounded-4 border shadow-sm">
                      <span className="small text-muted">
                        {t("pageWord")} {pagination.currentPage} {t("of")}{" "}
                        {pagination.totalPages}
                      </span>
                      <nav aria-label="Activities pagination">
                        <ul className="pagination pagination-sm mb-0 gap-1">
                          <li
                            className={`page-item ${pagination.currentPage <= 1 ? "disabled" : ""
                              }`}
                          >
                            <button
                              type="button"
                              className="page-link rounded-3"
                              onClick={() => setPage((p) => Math.max(1, p - 1))}
                              disabled={pagination.currentPage <= 1}
                            >
                              {t("prevWord")}
                            </button>
                          </li>
                          {Array.from(
                            { length: pagination.totalPages },
                            (_, idx) => idx + 1
                          ).map((pageNum) => (
                            <li
                              key={pageNum}
                              className={`page-item ${pagination.currentPage === pageNum ? "active" : ""
                                }`}
                            >
                              <button
                                type="button"
                                className="page-link rounded-3"
                                style={
                                  pagination.currentPage === pageNum
                                    ? {
                                      backgroundColor: "#F29E4C",
                                      borderColor: "#F29E4C",
                                      color: "#fff",
                                    }
                                    : {}
                                }
                                onClick={() => setPage(pageNum)}
                              >
                                {pageNum}
                              </button>
                            </li>
                          ))}
                          <li
                            className={`page-item ${pagination.currentPage >= pagination.totalPages
                              ? "disabled"
                              : ""
                              }`}
                          >
                            <button
                              type="button"
                              className="page-link rounded-3"
                              onClick={() =>
                                setPage((p) =>
                                  Math.min(pagination.totalPages, p + 1)
                                )
                              }
                              disabled={
                                pagination.currentPage >= pagination.totalPages
                              }
                            >
                              {t("nextWord")}
                            </button>
                          </li>
                        </ul>
                      </nav>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <Footer />
      <FooterCopyRight />
    </>
  );
};

export default Activities;
