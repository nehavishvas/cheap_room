import React, { useState, useRef, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import Swal from "sweetalert2";
import Header from "../Header";
import Footer from "../Footer";
import FooterCopyRight from "../FooterCopyRight";
import { getCookie } from "../../utils/cookieUtils";
import {
    getGuestHouses,
    getFilterOptions,
    getIslandsByAtoll,
    toggleFavoriteGuestHouse,
    getFavoritesList
} from "../../api/guesthouseApi";

const SORT_OPTIONS = [
    { label: "Newest / Top picks", value: "newest" },
    { label: "Price (low to high)", value: "lowest" },
    { label: "Price (high to low)", value: "highest" },
    { label: "Guest rating", value: "rating" }
];

const MAX_PRICE_LIMIT = 50000;

const RoomList = () => {
    // --- State: API Data, Loading & Error ---
    const [guesthouses, setGuesthouses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [lang] = useState("en"); // Prepared for future en/cn header switcher
    const [searchSummary, setSearchSummary] = useState(null);
    const [totalItems, setTotalItems] = useState(0);
    const [totalPages, setTotalPages] = useState(1);

    // --- State: Top Search & Query Params ---
    const [topSearchQuery, setTopSearchQuery] = useState("");
    const [checkIn, setCheckIn] = useState("");
    const [checkOut, setCheckOut] = useState("");
    const [rooms, setRooms] = useState(1);
    const [adults, setAdults] = useState(2);
    const [children, setChildren] = useState(0);

    // --- State: Price Range ---
    const [minPrice, setMinPrice] = useState(0);
    const [maxPrice, setMaxPrice] = useState(MAX_PRICE_LIMIT);

    // --- State: Sort & Pagination ---
    const [selectedSort, setSelectedSort] = useState("newest");
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    // --- State: Atolls & Islands API Filter Options ---
    const [atollsList, setAtollsList] = useState([]);
    const [atollsLoading, setAtollsLoading] = useState(false);
    const [selectedAtoll, setSelectedAtoll] = useState(null);
    const [islandsList, setIslandsList] = useState([]);
    const [islandsLoading, setIslandsLoading] = useState(false);

    // --- State: Client-side Sidebar Refinements ---
    const [sideSearchQuery, setSideSearchQuery] = useState("");
    const [selectedFilters, setSelectedFilters] = useState({
        islands: [],
        bedTypes: [],
        facilities: []
    });

    // --- State: Collapsible Sections ---
    const [collapsed, setCollapsed] = useState({
        atolls: true,
        islands: true,
        facilities: true
    });

    const [sectionOpen, setSectionOpen] = useState({
        price: true,
        atoll: true,
        island: true,
        bed: true,
        facilities: true
    });

    // --- State: UI Controls ---
    const [isGuestOpen, setIsGuestOpen] = useState(false);
    const guestPopupRef = useRef(null);
    const [isSortOpen, setIsSortOpen] = useState(false);
    const sortDropdownRef = useRef(null);
    const [viewMode, setViewMode] = useState("list");
    const [wishlist, setWishlist] = useState({});
    const [favoriteLoading, setFavoriteLoading] = useState({});

    const toggleCollapse = (key) => {
        setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    const toggleSection = (key) => {
        setSectionOpen((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    const toggleWishlist = async (id) => {
        const token = getCookie("token") || localStorage.getItem("token");
        if (!token || token === "undefined" || token === "null") {
            Swal.fire({
                icon: "info",
                title: "Sign In Required",
                text: "Please sign in to add or remove favorites.",
                confirmButtonColor: "#F29E4C"
            });
            return;
        }

        if (favoriteLoading[id]) return;

        try {
            setFavoriteLoading((prev) => ({ ...prev, [id]: true }));
            const res = await toggleFavoriteGuestHouse(id, token);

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
                    : !wishlist[id]);

            setWishlist((prev) => ({ ...prev, [id]: Boolean(nextState) }));

            Swal.fire({
                toast: true,
                position: "top-end",
                icon: "success",
                title: res?.message || (nextState ? "Added to favorites" : "Removed from favorites"),
                timer: 1800,
                showConfirmButton: false
            });
        } catch (err) {
            console.error("Favorite toggle error:", err);
            Swal.fire({
                icon: "error",
                title: "Action Failed",
                text: err.response?.data?.message || err.message || "Unable to update favorite.",
                confirmButtonColor: "#F29E4C"
            });
        } finally {
            setFavoriteLoading((prev) => ({ ...prev, [id]: false }));
        }
    };

    // Close popups when clicking outside
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (guestPopupRef.current && !guestPopupRef.current.contains(e.target)) {
                setIsGuestOpen(false);
            }
            if (sortDropdownRef.current && !sortDropdownRef.current.contains(e.target)) {
                setIsSortOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // Fetch guesthouses from API
    const fetchGuesthousesList = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const params = {
                lang,
                page: currentPage,
                limit: itemsPerPage,
                sort: selectedSort,
                rooms,
                adults,
                children,
                guests: adults + children
            };

            if (topSearchQuery.trim()) {
                params.destination = topSearchQuery.trim();
            }
            if (checkIn) {
                params.checkIn = checkIn;
            }
            if (checkOut) {
                params.checkOut = checkOut;
            }
            if (minPrice > 0) {
                params.minPrice = minPrice;
            }
            if (maxPrice < MAX_PRICE_LIMIT) {
                params.maxPrice = maxPrice;
            }

            const res = await getGuestHouses(params);

            if (res?.success) {
                const list = Array.isArray(res.data) ? res.data : [];
                setGuesthouses(list);
                setSearchSummary(res.searchSummary || null);
                setTotalItems(res.pagination?.totalItems ?? res.total ?? list.length);
                setTotalPages(res.pagination?.totalPages ?? res.totalPages ?? 1);

                // Sync initial favorite flags if provided by API (never overwrite saved favorites with false)
                setWishlist((prev) => {
                    const next = { ...prev };
                    list.forEach((item) => {
                        const itemId = item.id || item._id;
                        const apiFav =
                            item.isFavourite ??
                            item.isFavorite ??
                            item.isFavorited ??
                            item.isWishlisted;
                        if (itemId && apiFav) {
                            next[itemId] = true;
                        }
                    });
                    return next;
                });
            } else {
                setGuesthouses([]);
                setError(res?.message || "Unable to fetch guesthouses.");
            }
        } catch (err) {
            console.error("Error fetching guesthouses:", err);
            setGuesthouses([]);
            setError(
                err.response?.data?.message ||
                    err.message ||
                    "Failed to load guesthouses. Please check your connection."
            );
        } finally {
            setLoading(false);
        }
    }, [
        lang,
        currentPage,
        itemsPerPage,
        selectedSort,
        rooms,
        adults,
        children,
        topSearchQuery,
        checkIn,
        checkOut,
        minPrice,
        maxPrice
    ]);

    // Debounced fetch when filters/search/sort/page change
    useEffect(() => {
        const timer = setTimeout(() => {
            fetchGuesthousesList();
        }, 300);
        return () => clearTimeout(timer);
    }, [fetchGuesthousesList]);

    // Fetch saved customer favorites so heart icons stay filled after refresh
    useEffect(() => {
        const loadFavorites = async () => {
            const token = getCookie("token") || localStorage.getItem("token");
            if (!token || token === "undefined" || token === "null") return;

            try {
                const res = await getFavoritesList(token);
                if (res?.success && Array.isArray(res.data)) {
                    const savedMap = {};
                    res.data.forEach((fav) => {
                        const favId = fav.id || fav._id;
                        if (favId) {
                            savedMap[favId] =
                                fav.isFavourite !== undefined
                                    ? Boolean(fav.isFavourite)
                                    : fav.isFavorite !== undefined
                                    ? Boolean(fav.isFavorite)
                                    : true;
                        }
                    });
                    setWishlist((prev) => ({ ...prev, ...savedMap }));
                }
            } catch (err) {
                console.error("Error fetching favorites list:", err);
            }
        };

        loadFavorites();
    }, []);

    // Fetch Atolls list from filter-options API
    useEffect(() => {
        const loadAtolls = async () => {
            try {
                setAtollsLoading(true);
                const res = await getFilterOptions(lang);
                if (res?.success) {
                    setAtollsList(Array.isArray(res.data?.atolls) ? res.data.atolls : []);
                } else {
                    setAtollsList([]);
                }
            } catch (err) {
                console.error("Error fetching atolls:", err);
                setAtollsList([]);
            } finally {
                setAtollsLoading(false);
            }
        };
        loadAtolls();
    }, [lang]);

    // Select Atoll -> Fetch Islands by atollId (does NOT filter guesthouses yet)
    const handleSelectAtoll = async (atoll) => {
        const atollId = atoll.id || atoll._id;
        const currentId = selectedAtoll?.id || selectedAtoll?._id;

        // Clear selected islands whenever atoll changes
        setSelectedFilters((prev) => ({ ...prev, islands: [] }));

        // If same atoll clicked again, deselect it
        if (currentId === atollId) {
            setSelectedAtoll(null);
            setIslandsList([]);
            return;
        }

        setSelectedAtoll(atoll);
        try {
            setIslandsLoading(true);
            const res = await getIslandsByAtoll(atollId, lang);
            if (res?.success) {
                setIslandsList(Array.isArray(res.data) ? res.data : []);
            } else {
                setIslandsList([]);
            }
        } catch (err) {
            console.error("Error fetching islands:", err);
            setIslandsList([]);
        } finally {
            setIslandsLoading(false);
        }
    };

    // Helper: Merge & deduplicate facilities + amenities for a guesthouse
    const getCombinedFacilities = (item) => {
        const raw = [...(item.facilities || []), ...(item.amenities || [])];
        const map = new Map();
        raw.forEach((f) => {
            if (f && f.name && !map.has(f.name)) {
                map.set(f.name, f);
            }
        });
        return Array.from(map.values());
    };

    // Derive dynamic Bed Type & Facility options from API guesthouses
    const dynamicBedTypes = Array.from(
        new Set(guesthouses.map((g) => g.highlightedRoom?.bedType).filter(Boolean))
    );
    const dynamicFacilities = Array.from(
        new Set(
            guesthouses.flatMap((g) => getCombinedFacilities(g).map((f) => f.name))
        )
    );

    const handleCheckboxChange = (category, value) => {
        setSelectedFilters((prev) => {
            const list = prev[category] || [];
            const nextList = list.includes(value)
                ? list.filter((item) => item !== value)
                : [...list, value];
            return { ...prev, [category]: nextList };
        });
    };

    const removeFilter = (category, value) => {
        setSelectedFilters((prev) => ({
            ...prev,
            [category]: (prev[category] || []).filter((item) => item !== value)
        }));
    };

    // Check if any filter is active
    const hasActiveFilters =
        minPrice > 0 ||
        maxPrice < MAX_PRICE_LIMIT ||
        sideSearchQuery.trim() !== "" ||
        topSearchQuery.trim() !== "" ||
        checkIn !== "" ||
        checkOut !== "" ||
        selectedFilters.islands.length > 0 ||
        selectedFilters.bedTypes.length > 0 ||
        selectedFilters.facilities.length > 0;

    // Reset all filters
    const handleResetAll = () => {
        setMinPrice(0);
        setMaxPrice(MAX_PRICE_LIMIT);
        setSideSearchQuery("");
        setTopSearchQuery("");
        setCheckIn("");
        setCheckOut("");
        setRooms(1);
        setAdults(2);
        setChildren(0);
        setSelectedAtoll(null);
        setIslandsList([]);
        setSelectedFilters({
            islands: [],
            bedTypes: [],
            facilities: []
        });
        setSelectedSort("newest");
        setCurrentPage(1);
    };

    // Helper: Star rendering with fractional decimal fill support
    const renderStars = (ratingValue) => {
        const numericRating = Math.max(0, Math.min(5, Number(ratingValue) || 0));
        const stars = [];

        for (let i = 1; i <= 5; i++) {
            const fillPercent = Math.round(
                Math.max(0, Math.min(1, numericRating - (i - 1))) * 100
            );

            if (fillPercent >= 100) {
                stars.push(<i key={i} className="fa-solid fa-star" />);
            } else if (fillPercent <= 0) {
                stars.push(<i key={i} className="fa-regular fa-star" />);
            } else {
                stars.push(
                    <span
                        key={i}
                        style={{
                            position: "relative",
                            display: "inline-block",
                            lineHeight: 1,
                            letterSpacing: 0,
                            marginRight: i < 5 ? "1px" : 0
                        }}
                    >
                        <i className="fa-regular fa-star" />
                        <span
                            style={{
                                position: "absolute",
                                top: 0,
                                left: 0,
                                width: `${fillPercent}%`,
                                overflow: "hidden",
                                whiteSpace: "nowrap",
                                lineHeight: 1
                            }}
                        >
                            <i className="fa-solid fa-star" />
                        </span>
                    </span>
                );
            }
        }
        return stars;
    };

    // Client-side refinements on API response
    const filteredRooms = guesthouses.filter((item) => {
        const q = sideSearchQuery.toLowerCase().trim();
        if (q) {
            const name = (item.name || item.name_en || "").toLowerCase();
            const loc = (item.locationDisplay || item.address || "").toLowerCase();
            const atoll = (item.atoll?.name || "").toLowerCase();
            const island = (item.island?.name || "").toLowerCase();
            const roomType = (item.highlightedRoom?.roomType || "").toLowerCase();
            if (
                !name.includes(q) &&
                !loc.includes(q) &&
                !atoll.includes(q) &&
                !island.includes(q) &&
                !roomType.includes(q)
            ) {
                return false;
            }
        }

        // Filter ONLY when Island(s) are selected (selecting Atoll alone does not filter)
        if (selectedFilters.islands.length > 0) {
            const itemIslandName = (item.island?.name || "").toLowerCase();
            const matchesIsland = selectedFilters.islands.some(
                (islName) => islName.toLowerCase() === itemIslandName
            );
            if (!matchesIsland) return false;
        }

        if (
            selectedFilters.bedTypes.length > 0 &&
            !selectedFilters.bedTypes.includes(item.highlightedRoom?.bedType)
        ) {
            return false;
        }

        if (selectedFilters.facilities.length > 0) {
            const itemFacilityNames = getCombinedFacilities(item).map((f) => f.name);
            const hasAllSelected = selectedFilters.facilities.every((fName) =>
                itemFacilityNames.includes(fName)
            );
            if (!hasAllSelected) return false;
        }

        return true;
    });

    const selectedSortLabel =
        SORT_OPTIONS.find((opt) => opt.value === selectedSort)?.label || "Newest / Top picks";

    const todayStr = new Date().toISOString().split("T")[0];

    return (
        <>
            <Header />

            {/* Compact Image Breadcrumbs Section */}
            <section className="breadcrumbs-main-info-area">
                <div className="container">
                    <div className="row">
                        <div className="col-xl-12 col-lg-12 col-md-12">
                            <div className="breadcrumbs-main-content">
                                <h2>Guesthouse List</h2>
                                <ul>
                                    <li>
                                        <Link to="/">Home</Link>
                                    </li>
                                    <li>
                                        <i className="fas fa-angle-right" />
                                    </li>
                                    <li>Guesthouse List</li>
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Main Content Area */}
            <section className="room-list-flter-info-area mt-5">
                <div className="container">
                    {/* Top Search & Filter Strip */}
                    <div className="room-top-filter-bar">
                        <div className="row g-3 align-items-center">
                            {/* Destination / Keyword */}
                            <div className="col-xl-3 col-lg-3 col-md-6 col-12">
                                <div className="room-top-field">
                                    <label className="room-top-label" htmlFor="topRoomSearch">
                                        Island, Atoll, or Guesthouse
                                    </label>
                                    <div className="room-top-input-wrap">
                                        <i className="fa-solid fa-location-dot field-icon" />
                                        <input
                                            type="text"
                                            className="form-control"
                                            id="topRoomSearch"
                                            placeholder="Search island, atoll, name..."
                                            value={topSearchQuery}
                                            onChange={(e) => {
                                                setTopSearchQuery(e.target.value);
                                                setCurrentPage(1);
                                            }}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Check-in */}
                            <div className="col-xl-2 col-lg-2 col-md-6 col-12">
                                <div className="room-top-field">
                                    <label className="room-top-label" htmlFor="topCheckIn">
                                        Check-in
                                    </label>
                                    <div className="room-top-input-wrap">
                                        <i className="fa-regular fa-calendar-days field-icon" />
                                        <input
                                            type="date"
                                            className="form-control"
                                            id="topCheckIn"
                                            min={todayStr}
                                            value={checkIn}
                                            onChange={(e) => {
                                                setCheckIn(e.target.value);
                                                setCurrentPage(1);
                                            }}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Check-out */}
                            <div className="col-xl-2 col-lg-2 col-md-6 col-12">
                                <div className="room-top-field">
                                    <label className="room-top-label" htmlFor="topCheckOut">
                                        Check-out
                                    </label>
                                    <div className="room-top-input-wrap">
                                        <i className="fa-regular fa-calendar-check field-icon" />
                                        <input
                                            type="date"
                                            className="form-control"
                                            id="topCheckOut"
                                            min={checkIn || todayStr}
                                            value={checkOut}
                                            onChange={(e) => {
                                                setCheckOut(e.target.value);
                                                setCurrentPage(1);
                                            }}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Guests & Rooms */}
                            <div className="col-xl-3 col-lg-3 col-md-6 col-12" ref={guestPopupRef}>
                                <div className="room-top-field position-relative">
                                    <label className="room-top-label">Guests &amp; Rooms</label>
                                    <div className="room-top-input-wrap">
                                        <i className="fa-solid fa-user-group field-icon" />
                                        <button
                                            type="button"
                                            className="room-guest-btn"
                                            onClick={() => setIsGuestOpen(!isGuestOpen)}
                                        >
                                            {rooms} Room{rooms > 1 ? "s" : ""}, {adults + children} Guest
                                            {adults + children > 1 ? "s" : ""}
                                        </button>
                                    </div>

                                    {/* Guests Popup */}
                                    {isGuestOpen && (
                                        <div className="room-guest-popup">
                                            <div className="room-guest-row">
                                                <div>
                                                    <label>Rooms</label>
                                                    <small>Number of rooms</small>
                                                </div>
                                                <div className="room-counter-controls">
                                                    <button
                                                        type="button"
                                                        disabled={rooms <= 1}
                                                        onClick={() => {
                                                            setRooms(Math.max(1, rooms - 1));
                                                            setCurrentPage(1);
                                                        }}
                                                    >
                                                        -
                                                    </button>
                                                    <span className="counter-value">{rooms}</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setRooms(rooms + 1);
                                                            setCurrentPage(1);
                                                        }}
                                                    >
                                                        +
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="room-guest-row">
                                                <div>
                                                    <label>Adults</label>
                                                    <small>Ages 18 or above</small>
                                                </div>
                                                <div className="room-counter-controls">
                                                    <button
                                                        type="button"
                                                        disabled={adults <= 1}
                                                        onClick={() => {
                                                            setAdults(Math.max(1, adults - 1));
                                                            setCurrentPage(1);
                                                        }}
                                                    >
                                                        -
                                                    </button>
                                                    <span className="counter-value">{adults}</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setAdults(adults + 1);
                                                            setCurrentPage(1);
                                                        }}
                                                    >
                                                        +
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="room-guest-row">
                                                <div>
                                                    <label>Children</label>
                                                    <small>Ages 0 to 17</small>
                                                </div>
                                                <div className="room-counter-controls">
                                                    <button
                                                        type="button"
                                                        disabled={children <= 0}
                                                        onClick={() => {
                                                            setChildren(Math.max(0, children - 1));
                                                            setCurrentPage(1);
                                                        }}
                                                    >
                                                        -
                                                    </button>
                                                    <span className="counter-value">{children}</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setChildren(children + 1);
                                                            setCurrentPage(1);
                                                        }}
                                                    >
                                                        +
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Search Button */}
                            <div className="col-xl-2 col-lg-2 col-md-12 col-12">
                                <button
                                    type="button"
                                    className="room-top-search-btn"
                                    onClick={() => {
                                        setCurrentPage(1);
                                        fetchGuesthousesList();
                                    }}
                                >
                                    <i className="fa-solid fa-magnifying-glass" /> Search
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Main Layout: Left Sidebar + Right Results */}
                    <div className="row">
                        {/* Left Column: Filter Sidebar */}
                        <div className="col-xl-3 col-lg-4 col-md-12 mb-4">
                            <div className="room-filter-sidebar">
                                {/* Header */}
                                <div className="filter-sidebar-header">
                                    <h3>
                                        <i className="fa-solid fa-sliders" /> Filter Results
                                    </h3>
                                    {hasActiveFilters && (
                                        <button
                                            type="button"
                                            className="filter-reset-link"
                                            onClick={handleResetAll}
                                        >
                                            Reset All
                                        </button>
                                    )}
                                </div>

                                {/* Quick Search within loaded results */}
                                <div className="filter-quick-search">
                                    <i className="fa-solid fa-magnifying-glass search-icon" />
                                    <input
                                        type="text"
                                        placeholder="Quick filter loaded list..."
                                        value={sideSearchQuery}
                                        onChange={(e) => setSideSearchQuery(e.target.value)}
                                    />
                                </div>

                                <div className="filter-divider" />

                                {/* Price Budget Range Slider */}
                                <div className="filter-budget-group">
                                    <div
                                        className={`filter-group-header ${sectionOpen.price ? "open" : ""}`}
                                        onClick={() => toggleSection("price")}
                                    >
                                        <h4>Your Budget (Per Night)</h4>
                                        <i className="fa-solid fa-chevron-down toggle-icon" />
                                    </div>

                                    {sectionOpen.price && (
                                        <>
                                            <div className="range-slider-wrapper">
                                                <div className="slider-track" />
                                                <div
                                                    className="slider-range"
                                                    style={{
                                                        left: `${(minPrice / MAX_PRICE_LIMIT) * 100}%`,
                                                        width: `${((maxPrice - minPrice) / MAX_PRICE_LIMIT) * 100}%`
                                                    }}
                                                />
                                                <input
                                                    type="range"
                                                    min={0}
                                                    max={MAX_PRICE_LIMIT}
                                                    value={minPrice}
                                                    step={100}
                                                    onChange={(e) => {
                                                        const val = Math.min(Number(e.target.value), maxPrice - 500);
                                                        setMinPrice(val);
                                                        setCurrentPage(1);
                                                    }}
                                                />
                                                <input
                                                    type="range"
                                                    min={0}
                                                    max={MAX_PRICE_LIMIT}
                                                    value={maxPrice}
                                                    step={100}
                                                    onChange={(e) => {
                                                        const val = Math.max(Number(e.target.value), minPrice + 500);
                                                        setMaxPrice(val);
                                                        setCurrentPage(1);
                                                    }}
                                                />
                                            </div>

                                            <div className="budget-inputs-row">
                                                <div className="budget-input-box">
                                                    <label>Min</label>
                                                    <div className="budget-prefix-val">
                                                        <span>$</span>
                                                        <input
                                                            type="text"
                                                            value={minPrice.toLocaleString()}
                                                            onChange={(e) => {
                                                                const num = Number(e.target.value.replace(/,/g, "")) || 0;
                                                                if (num <= maxPrice - 500) {
                                                                    setMinPrice(num);
                                                                    setCurrentPage(1);
                                                                }
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                                <span className="budget-separator">-</span>
                                                <div className="budget-input-box">
                                                    <label>Max</label>
                                                    <div className="budget-prefix-val">
                                                        <span>$</span>
                                                        <input
                                                            type="text"
                                                            value={maxPrice.toLocaleString()}
                                                            onChange={(e) => {
                                                                const num = Number(e.target.value.replace(/,/g, "")) || 0;
                                                                if (num >= minPrice + 500 && num <= MAX_PRICE_LIMIT) {
                                                                    setMaxPrice(num);
                                                                    setCurrentPage(1);
                                                                }
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </>
                                    )}
                                </div>

                                {/* Atolls Filter (from filter-options API) */}
                                <div className="filter-divider" />
                                <div className="filter-group-section">
                                    <div
                                        className={`filter-group-header ${sectionOpen.atoll ? "open" : ""}`}
                                        onClick={() => toggleSection("atoll")}
                                    >
                                        <h4>Atolls</h4>
                                        <i className="fa-solid fa-chevron-down toggle-icon" />
                                    </div>
                                    {sectionOpen.atoll && (
                                        <div>
                                            {atollsLoading ? (
                                                <p className="filter-helper-msg">Loading atolls...</p>
                                            ) : atollsList.length === 0 ? (
                                                <p className="filter-helper-msg">No atolls available.</p>
                                            ) : (
                                                <>
                                                    <ul className="filter-options-list">
                                                        {(collapsed.atolls ? atollsList.slice(0, 5) : atollsList).map(
                                                            (atoll) => {
                                                                const atollId = atoll.id || atoll._id;
                                                                const atollName =
                                                                    (lang === "cn" ? atoll.name_cn : atoll.name_en) ||
                                                                    atoll.name;
                                                                const isChecked =
                                                                    (selectedAtoll?.id || selectedAtoll?._id) ===
                                                                    atollId;

                                                                return (
                                                                    <li key={atollId} className="filter-option-item">
                                                                        <label className="filter-custom-checkbox">
                                                                            <input
                                                                                type="checkbox"
                                                                                checked={isChecked}
                                                                                onChange={() =>
                                                                                    handleSelectAtoll(atoll)
                                                                                }
                                                                            />
                                                                            <span className="filter-option-label">
                                                                                {atollName}
                                                                            </span>
                                                                        </label>
                                                                    </li>
                                                                );
                                                            }
                                                        )}
                                                    </ul>
                                                    {atollsList.length > 5 && (
                                                        <button
                                                            type="button"
                                                            className="filter-show-toggle-btn"
                                                            onClick={() => toggleCollapse("atolls")}
                                                        >
                                                            {collapsed.atolls
                                                                ? `Show More (${atollsList.length - 5})`
                                                                : "Show Less"}
                                                            <i
                                                                className={`fa-solid fa-chevron-${
                                                                    collapsed.atolls ? "down" : "up"
                                                                }`}
                                                            />
                                                        </button>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Islands Filter (fetched by selected atollId) */}
                                <div className="filter-divider" />
                                <div className="filter-group-section">
                                    <div
                                        className={`filter-group-header ${sectionOpen.island ? "open" : ""}`}
                                        onClick={() => toggleSection("island")}
                                    >
                                        <h4>Islands</h4>
                                        <i className="fa-solid fa-chevron-down toggle-icon" />
                                    </div>
                                    {sectionOpen.island && (
                                        <div>
                                            {!selectedAtoll ? (
                                                <p className="filter-helper-msg">
                                                    Select an atoll above to view islands.
                                                </p>
                                            ) : islandsLoading ? (
                                                <p className="filter-helper-msg">Loading islands...</p>
                                            ) : islandsList.length === 0 ? (
                                                <p className="filter-helper-msg">
                                                    No islands found for {selectedAtoll.name}.
                                                </p>
                                            ) : (
                                                <>
                                                    <ul className="filter-options-list">
                                                        {(collapsed.islands
                                                            ? islandsList.slice(0, 5)
                                                            : islandsList
                                                        ).map((island) => {
                                                            const islandId = island.id || island._id;
                                                            const islandName =
                                                                (lang === "cn" ? island.name_cn : island.name_en) ||
                                                                island.name;

                                                            return (
                                                                <li key={islandId} className="filter-option-item">
                                                                    <label className="filter-custom-checkbox">
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={selectedFilters.islands.includes(
                                                                                island.name
                                                                            )}
                                                                            onChange={() =>
                                                                                handleCheckboxChange(
                                                                                    "islands",
                                                                                    island.name
                                                                                )
                                                                            }
                                                                        />
                                                                        <span className="filter-option-label">
                                                                            {islandName}
                                                                        </span>
                                                                    </label>
                                                                </li>
                                                            );
                                                        })}
                                                    </ul>
                                                    {islandsList.length > 5 && (
                                                        <button
                                                            type="button"
                                                            className="filter-show-toggle-btn"
                                                            onClick={() => toggleCollapse("islands")}
                                                        >
                                                            {collapsed.islands
                                                                ? `Show More (${islandsList.length - 5})`
                                                                : "Show Less"}
                                                            <i
                                                                className={`fa-solid fa-chevron-${
                                                                    collapsed.islands ? "down" : "up"
                                                                }`}
                                                            />
                                                        </button>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Dynamic Bed Type Filter */}
                                {dynamicBedTypes.length > 0 && (
                                    <>
                                        <div className="filter-divider" />
                                        <div className="filter-group-section">
                                            <div
                                                className={`filter-group-header ${sectionOpen.bed ? "open" : ""}`}
                                                onClick={() => toggleSection("bed")}
                                            >
                                                <h4>Bed Type</h4>
                                                <i className="fa-solid fa-chevron-down toggle-icon" />
                                            </div>
                                            {sectionOpen.bed && (
                                                <ul className="filter-options-list">
                                                    {dynamicBedTypes.map((bedName) => (
                                                        <li key={bedName} className="filter-option-item">
                                                            <label className="filter-custom-checkbox">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={selectedFilters.bedTypes.includes(bedName)}
                                                                    onChange={() =>
                                                                        handleCheckboxChange("bedTypes", bedName)
                                                                    }
                                                                />
                                                                <span className="filter-option-label">{bedName}</span>
                                                            </label>
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                        </div>
                                    </>
                                )}

                                {/* Dynamic Facilities & Amenities Filter */}
                                {dynamicFacilities.length > 0 && (
                                    <>
                                        <div className="filter-divider" />
                                        <div className="filter-group-section">
                                            <div
                                                className={`filter-group-header ${sectionOpen.facilities ? "open" : ""}`}
                                                onClick={() => toggleSection("facilities")}
                                            >
                                                <h4>Facilities &amp; Amenities</h4>
                                                <i className="fa-solid fa-chevron-down toggle-icon" />
                                            </div>
                                            {sectionOpen.facilities && (
                                                <div>
                                                    <ul className="filter-options-list">
                                                        {(collapsed.facilities
                                                            ? dynamicFacilities.slice(0, 6)
                                                            : dynamicFacilities
                                                        ).map((fName) => (
                                                            <li key={fName} className="filter-option-item">
                                                                <label className="filter-custom-checkbox">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={selectedFilters.facilities.includes(fName)}
                                                                        onChange={() =>
                                                                            handleCheckboxChange("facilities", fName)
                                                                        }
                                                                    />
                                                                    <span className="filter-option-label">{fName}</span>
                                                                </label>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                    {dynamicFacilities.length > 6 && (
                                                        <button
                                                            type="button"
                                                            className="filter-show-toggle-btn"
                                                            onClick={() => toggleCollapse("facilities")}
                                                        >
                                                            {collapsed.facilities
                                                                ? `Show More (${dynamicFacilities.length - 6})`
                                                                : "Show Less"}
                                                            <i
                                                                className={`fa-solid fa-chevron-${
                                                                    collapsed.facilities ? "down" : "up"
                                                                }`}
                                                            />
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>

                        {/* Right Column: Results & Guesthouse Cards */}
                        <div className="col-xl-9 col-lg-8 col-md-12">
                            {/* Control Bar: Title, Count, View Mode, Sort Dropdown */}
                            <div className="room-results-control-bar">
                                <div className="results-heading-area">
                                    <h2>Available Guesthouses</h2>
                                    <span className="results-count-badge">
                                        {filteredRooms.length}{" "}
                                        {filteredRooms.length === 1 ? "Property" : "Properties"} Shown
                                        {totalItems > filteredRooms.length ? ` (of ${totalItems})` : ""}
                                    </span>
                                    {searchSummary && (
                                        <small className="d-block text-muted mt-1">
                                            {searchSummary.destination} • {searchSummary.nights || 1} Night
                                            {(searchSummary.nights || 1) > 1 ? "s" : ""} • {searchSummary.rooms} Room
                                            {searchSummary.rooms > 1 ? "s" : ""} • {searchSummary.guests} Guest
                                            {searchSummary.guests > 1 ? "s" : ""}
                                        </small>
                                    )}
                                </div>

                                <div className="results-actions-area">
                                    {/* View Mode Toggle */}
                                    <div className="view-mode-toggle">
                                        <button
                                            type="button"
                                            className={`view-mode-btn ${viewMode === "list" ? "active" : ""}`}
                                            title="List View"
                                            onClick={() => setViewMode("list")}
                                        >
                                            <i className="fa-solid fa-list" />
                                        </button>
                                        <button
                                            type="button"
                                            className={`view-mode-btn ${viewMode === "grid" ? "active" : ""}`}
                                            title="Grid View"
                                            onClick={() => setViewMode("grid")}
                                        >
                                            <i className="fa-solid fa-border-all" />
                                        </button>
                                    </div>

                                    {/* Sort Dropdown */}
                                    <div className="sort-dropdown-wrap" ref={sortDropdownRef}>
                                        <button
                                            type="button"
                                            className="sort-select-btn"
                                            onClick={() => setIsSortOpen(!isSortOpen)}
                                        >
                                            <i className="fa-solid fa-arrow-down-wide-short sort-main-icon" />
                                            <span>Sort: {selectedSortLabel}</span>
                                            <i className="fa-solid fa-chevron-down sort-caret" />
                                        </button>

                                        {isSortOpen && (
                                            <ul className="sort-menu">
                                                {SORT_OPTIONS.map((opt) => (
                                                    <li
                                                        key={opt.value}
                                                        className={selectedSort === opt.value ? "selected" : ""}
                                                        onClick={() => {
                                                            setSelectedSort(opt.value);
                                                            setCurrentPage(1);
                                                            setIsSortOpen(false);
                                                        }}
                                                    >
                                                        {opt.label}
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Active Filter Chips Bar */}
                            {hasActiveFilters && (
                                <div className="active-filters-chips-bar">
                                    <span className="chips-label">Filters Applied:</span>

                                    {(sideSearchQuery || topSearchQuery) && (
                                        <span className="active-filter-chip">
                                            <span>Keyword: "{topSearchQuery || sideSearchQuery}"</span>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setSideSearchQuery("");
                                                    setTopSearchQuery("");
                                                }}
                                            >
                                                &times;
                                            </button>
                                        </span>
                                    )}

                                    {(minPrice > 0 || maxPrice < MAX_PRICE_LIMIT) && (
                                        <span className="active-filter-chip">
                                            <span>
                                                ${minPrice.toLocaleString()} - ${maxPrice.toLocaleString()}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setMinPrice(0);
                                                    setMaxPrice(MAX_PRICE_LIMIT);
                                                }}
                                            >
                                                &times;
                                            </button>
                                        </span>
                                    )}

                                    {selectedFilters.islands.map((item) => (
                                        <span key={item} className="active-filter-chip">
                                            <span>Island: {item}</span>
                                            <button
                                                type="button"
                                                onClick={() => removeFilter("islands", item)}
                                            >
                                                &times;
                                            </button>
                                        </span>
                                    ))}

                                    {selectedFilters.bedTypes.map((item) => (
                                        <span key={item} className="active-filter-chip">
                                            <span>Bed: {item}</span>
                                            <button
                                                type="button"
                                                onClick={() => removeFilter("bedTypes", item)}
                                            >
                                                &times;
                                            </button>
                                        </span>
                                    ))}

                                    {selectedFilters.facilities.map((item) => (
                                        <span key={item} className="active-filter-chip">
                                            <span>{item}</span>
                                            <button
                                                type="button"
                                                onClick={() => removeFilter("facilities", item)}
                                            >
                                                &times;
                                            </button>
                                        </span>
                                    ))}

                                    <button
                                        type="button"
                                        className="clear-all-chips-btn"
                                        onClick={handleResetAll}
                                    >
                                        Clear all
                                    </button>
                                </div>
                            )}

                            {/* Loading State */}
                            {loading ? (
                                <div className="room-empty-state">
                                    <div className="spinner-border text-warning mb-3" role="status">
                                        <span className="visually-hidden">Loading...</span>
                                    </div>
                                    <h3>Loading Guesthouses...</h3>
                                    <p>Fetching latest availability and rates from the server.</p>
                                </div>
                            ) : error ? (
                                <div className="room-empty-state">
                                    <div className="empty-state-icon-circle">
                                        <i className="fa-solid fa-triangle-exclamation" />
                                    </div>
                                    <h3>Unable to Load Guesthouses</h3>
                                    <p>{error}</p>
                                    <button
                                        type="button"
                                        className="btn-reset"
                                        onClick={fetchGuesthousesList}
                                    >
                                        <i className="fa-solid fa-rotate-right me-1" /> Try Again
                                    </button>
                                </div>
                            ) : filteredRooms.length === 0 ? (
                                <div className="room-empty-state">
                                    <div className="empty-state-icon-circle">
                                        <i className="fa-solid fa-magnifying-glass-location" />
                                    </div>
                                    <h3>No Guesthouses Found</h3>
                                    <p>
                                        We couldn&apos;t find any guesthouses matching your current filter criteria.
                                        Try widening your price range, searching another destination, or resetting filters.
                                    </p>
                                    <button
                                        type="button"
                                        className="btn-reset"
                                        onClick={handleResetAll}
                                    >
                                        <i className="fa-solid fa-rotate-left me-1" /> Reset All Filters
                                    </button>
                                </div>
                            ) : (
                                <div className={viewMode === "grid" ? "room-grid-layout" : "room-list-layout"}>
                                    {filteredRooms.map((item) => {
                                        const itemId = item.id || item._id;
                                        const imageSrc =
                                            item.primaryImage ||
                                            item.guestHouseImg ||
                                            item.guestHouseImage?.[0] ||
                                            "assets/images/room-img/room-1.jpg";
                                        const title = item.name || item.name_en || "Guesthouse";
                                        const propertyTypeName =
                                            typeof item.propertyType?.name === "object"
                                                ? item.propertyType?.name?.en
                                                : item.propertyType?.name;
                                        const topTag =
                                            item.badge ||
                                            (item.isBestSeller ? "Best Seller" : propertyTypeName || "Guesthouse");
                                        const islandLocation = [item.island?.name, item.atoll?.name]
                                            .filter(Boolean)
                                            .join(", ");
                                        const combinedFacilities = getCombinedFacilities(item);
                                        const visibleFacilities = combinedFacilities.slice(0, 4);
                                        const extraFacilitiesCount =
                                            combinedFacilities.length - visibleFacilities.length;
                                        const displayPrice =
                                            item.startingPrice ?? item.pricePerNight ?? item.price ?? 0;
                                        const reviewsCount = item.totalReviews ?? item.reviews ?? 0;
                                        const ratingScore = Number(item.rating ?? item.ratings) || 0;
                                        const starRatingValue = ratingScore || Number(item.stars) || 0;

                                        return (
                                            <div className="room-card-modern" key={itemId}>
                                                {/* Column 1: Image & Floating Badges */}
                                                <div className="room-card-img-col">
                                                    <img
                                                        src={imageSrc}
                                                        alt={title}
                                                        onError={(e) => {
                                                            e.target.onerror = null;
                                                            e.target.src = "assets/images/room-img/room-1.jpg";
                                                        }}
                                                    />

                                                    {/* Top Tag */}
                                                    {topTag && (
                                                        <div className="card-top-tag">
                                                            <i className="fa-solid fa-circle-check" />
                                                            <span>{topTag}</span>
                                                        </div>
                                                    )}

                                                    {/* Wishlist Button */}
                                                    <button
                                                        type="button"
                                                        className={`card-wishlist-btn ${wishlist[itemId] ? "active" : ""}`}
                                                        onClick={() => toggleWishlist(itemId)}
                                                        disabled={Boolean(favoriteLoading[itemId])}
                                                        aria-label={wishlist[itemId] ? "Remove from favorites" : "Add to favorites"}
                                                    >
                                                        <i
                                                            className={`fa-${wishlist[itemId] ? "solid" : "regular"} fa-heart`}
                                                        />
                                                        <span className="wishlist-tooltip-chip left">
                                                            {wishlist[itemId] ? "Remove from favorites" : "Add to favorites"}
                                                        </span>
                                                    </button>

                                                    {/* Island / Atoll Tag */}
                                                    {islandLocation && (
                                                        <div className="card-island-badge">
                                                            <i className="fa-solid fa-umbrella-beach" />
                                                            <span>{islandLocation}</span>
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Column 2: Information & Specs */}
                                                <div className="room-card-info-col">
                                                    <div>
                                                        <div className="card-meta-line">
                                                            <span className="card-star-rating">
                                                                {renderStars(starRatingValue)}
                                                            </span>
                                                            {propertyTypeName && (
                                                                <span className="card-category-pill">
                                                                    {propertyTypeName}
                                                                </span>
                                                            )}
                                                            {item.availableRoomsCount !== undefined && (
                                                                <span className="card-availability-pill">
                                                                    <i className="fa-solid fa-door-open" />{" "}
                                                                    {item.availableRoomsCount}
                                                                    {item.totalRooms ? `/${item.totalRooms}` : ""} Rooms
                                                                    Available
                                                                </span>
                                                            )}
                                                        </div>

                                                        <h3 className="room-card-title">
                                                            <Link to={`/guesthouse-details?id=${itemId}`}>
                                                                {title}
                                                            </Link>
                                                        </h3>

                                                        <div className="card-location-line">
                                                            <i className="fa-solid fa-location-dot" />
                                                            <span>{item.locationDisplay || item.address}</span>
                                                        </div>

                                                        {/* Highlighted Room Specs */}
                                                        {item.highlightedRoom && (
                                                            <div className="card-specs-row">
                                                                {item.highlightedRoom.roomType && (
                                                                    <span className="card-spec-item">
                                                                        <i className="fa-solid fa-tag" />{" "}
                                                                        {item.highlightedRoom.roomType}
                                                                    </span>
                                                                )}
                                                                {(item.highlightedRoom.guestsText ||
                                                                    item.highlightedRoom.capacity) && (
                                                                    <span className="card-spec-item">
                                                                        <i className="fa-solid fa-users" />{" "}
                                                                        {item.highlightedRoom.guestsText ||
                                                                            `${item.highlightedRoom.capacity} Guests`}
                                                                    </span>
                                                                )}
                                                                {item.highlightedRoom.bedType && (
                                                                    <span className="card-spec-item">
                                                                        <i className="fa-solid fa-bed" />{" "}
                                                                        {item.highlightedRoom.bedType}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        )}

                                                        {/* Facilities / Amenities Badges */}
                                                        {visibleFacilities.length > 0 && (
                                                            <div className="card-perks-row">
                                                                {visibleFacilities.map((fac) => (
                                                                    <span key={fac.id || fac.name} className="card-perk-badge">
                                                                        <i className="fa-solid fa-check" /> {fac.name}
                                                                    </span>
                                                                ))}
                                                                {extraFacilitiesCount > 0 && (
                                                                    <span className="card-perk-badge">
                                                                        +{extraFacilitiesCount} more
                                                                    </span>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>

                                                    {item.description && (
                                                        <p className="room-card-desc">{item.description}</p>
                                                    )}
                                                </div>

                                                {/* Column 3: Rating, Price & CTA */}
                                                <div className="room-card-action-col">
                                                    {/* Guest Rating Score */}
                                                    <div className="card-guest-rating-box">
                                                        <div className="guest-rating-text">
                                                            <span className="rating-label">
                                                                {item.ratingText || "Rating"}
                                                            </span>
                                                            <span className="reviews-count">
                                                                {reviewsCount.toLocaleString()} reviews
                                                            </span>
                                                        </div>
                                                        <span className="guest-score-badge">
                                                            {ratingScore.toFixed(1)}
                                                        </span>
                                                    </div>

                                                    {/* Price Block */}
                                                    <div className="card-price-block">
                                                        <div className="price-sub-label">Starting from / night</div>
                                                        <div className="price-amount">
                                                            ${Number(displayPrice).toLocaleString()}
                                                        </div>
                                                        <div className="price-taxes-note">
                                                            {item.taxPercent !== undefined && `Tax ${item.taxPercent}%`}
                                                            {item.taxPercent !== undefined &&
                                                                item.cleaningFee !== undefined &&
                                                                " • "}
                                                            {item.cleaningFee !== undefined &&
                                                                `Cleaning $${Number(item.cleaningFee).toLocaleString()}`}
                                                        </div>
                                                        {item.highlightedRoom?.pricePerNight &&
                                                            item.highlightedRoom.pricePerNight !== displayPrice && (
                                                                <div className="price-taxes-note mt-1">
                                                                    {item.highlightedRoom.roomType || "Featured"}: $
                                                                    {Number(
                                                                        item.highlightedRoom.pricePerNight
                                                                    ).toLocaleString()}
                                                                    /night
                                                                </div>
                                                            )}
                                                        {item.totalStayPrice !== undefined && item.nights > 1 && (
                                                            <div className="price-taxes-note mt-1 fw-semibold">
                                                                {item.nights} nights total: $
                                                                {Number(item.totalStayPrice).toLocaleString()}
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Actions */}
                                                    <div className="card-action-btn-wrap">
                                                        <Link
                                                            to={`/guesthouse-details?id=${itemId}`}
                                                            className="room-view-btn"
                                                        >
                                                            <span>View Details</span>
                                                            <i className="fa-solid fa-arrow-right" />
                                                        </Link>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Pagination */}
                            {!loading && !error && totalPages > 1 && (
                                <div className="room-list-pagination">
                                    <span className="pagination-info-text">
                                        Page {currentPage} of {totalPages} ({totalItems} properties)
                                    </span>

                                    <div className="pagination-buttons">
                                        <button
                                            type="button"
                                            className="pagination-btn"
                                            disabled={currentPage <= 1}
                                            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                        >
                                            <i className="fa-solid fa-chevron-left" />
                                        </button>

                                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                                            <button
                                                key={page}
                                                type="button"
                                                className={`pagination-btn ${currentPage === page ? "active" : ""}`}
                                                onClick={() => setCurrentPage(page)}
                                            >
                                                {page}
                                            </button>
                                        ))}

                                        <button
                                            type="button"
                                            className="pagination-btn"
                                            disabled={currentPage >= totalPages}
                                            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                        >
                                            <i className="fa-solid fa-chevron-right" />
                                        </button>
                                    </div>
                                </div>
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

export default RoomList;
