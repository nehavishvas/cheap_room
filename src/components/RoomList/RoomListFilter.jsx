import React, { useState, useRef, useEffect, useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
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
    getFavoritesList,
    getPropertyTypes
} from "../../api/guesthouseApi";
import { useLanguage } from "../../context/LanguageContext";
import { useCurrency } from "../../context/CurrencyContext";

const SORT_OPTIONS = [
    { key: "sortNewest", value: "newest" },
    { key: "sortLowest", value: "lowest" },
    { key: "sortHighest", value: "highest" },
    { key: "sortRating", value: "rating" }
];

const MAX_PRICE_LIMIT = 50000;

const RoomList = () => {
    const [searchParams] = useSearchParams();
    const activePropertyType =
        searchParams.get("propertyType") || searchParams.get("propertyTypeId") || "";

    // --- State: API Data, Loading & Error ---
    const [guesthouses, setGuesthouses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const { lang, t } = useLanguage();
    const { currencySymbol, isLocal } = useCurrency();
    const [searchSummary, setSearchSummary] = useState(null);
    const [totalItems, setTotalItems] = useState(0);
    const [totalPages, setTotalPages] = useState(1);

    // --- State: Top Search & Query Params ---
    const [topSearchQuery, setTopSearchQuery] = useState("");
    const [checkIn, setCheckIn] = useState(() => searchParams.get("checkIn") || "");
    const [checkOut, setCheckOut] = useState(() => searchParams.get("checkOut") || "");
    const [rooms, setRooms] = useState(() => Number(searchParams.get("rooms")) || 1);
    const [adults, setAdults] = useState(() => Number(searchParams.get("adults")) || 2);
    const [children, setChildren] = useState(() => Number(searchParams.get("children")) || 0);

    // --- State: Price Range ---
    const [minPrice, setMinPrice] = useState(0);
    const [maxPrice, setMaxPrice] = useState(MAX_PRICE_LIMIT);

    // --- State: Sort & Pagination ---
    const [selectedSort, setSelectedSort] = useState("newest");
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(4);

    // --- State: Atolls, Islands, Bed Types & Facilities API Filter Options ---
    const [atollsList, setAtollsList] = useState([]);
    const [atollsLoading, setAtollsLoading] = useState(false);
    const [selectedAtoll, setSelectedAtoll] = useState(null);
    const [islandsList, setIslandsList] = useState([]);
    const [islandsLoading, setIslandsLoading] = useState(false);
    const [bedTypesList, setBedTypesList] = useState([]);
    const [facilitiesList, setFacilitiesList] = useState([]);
    const [propertyTypesList, setPropertyTypesList] = useState([]);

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
        bedTypes: true,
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
    const hasInitialUrlFilters = Boolean(
        searchParams.get("atollId") ||
        searchParams.get("islandId") ||
        searchParams.get("bedTypeId")
    );
    const [filtersHydrated, setFiltersHydrated] = useState(!hasInitialUrlFilters);
    const loadedAtollKeyRef = useRef("");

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
            if (selectedAtoll) {
                params.atollId = selectedAtoll.id || selectedAtoll._id;
            }
            if (selectedFilters.islands.length === 1) {
                params.islandId = selectedFilters.islands[0].id;
            }
            if (selectedFilters.facilities.length > 0) {
                params.facilities = selectedFilters.facilities.map((f) => f.id).join(",");
            }
            if (selectedFilters.bedTypes.length > 0) {
                const bedIds = selectedFilters.bedTypes.map((b) => b.id).join(",");
                params.bedType = bedIds;
                params.bedTypeId = bedIds;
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
            if (activePropertyType) {
                params.propertyType = activePropertyType;
            }

            const res = await getGuestHouses(params);

            if (res?.success) {
                const list = Array.isArray(res.data) ? res.data : [];
                setGuesthouses(list);
                setSearchSummary(res.searchSummary || null);
                const totalCount = Number(res.pagination?.totalItems ?? res.total ?? list.length);
                const limitCount = Number(res.pagination?.limit ?? res.limit ?? itemsPerPage);
                const pagesCount = Math.max(
                    1,
                    Number(
                        res.pagination?.totalPages ??
                            res.totalPages ??
                            (Math.ceil(totalCount / limitCount) || 1)
                    )
                );
                setTotalItems(totalCount);
                setTotalPages(pagesCount);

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
        selectedAtoll,
        selectedFilters.islands,
        selectedFilters.facilities,
        selectedFilters.bedTypes,
        checkIn,
        checkOut,
        minPrice,
        maxPrice,
        activePropertyType
    ]);

    // Fetch property types so heading & breadcrumbs dynamically reflect selected tab
    useEffect(() => {
        let isCancelled = false;
        const loadPropertyTypes = async () => {
            try {
                const res = await getPropertyTypes(lang);
                if (!isCancelled && res?.success && Array.isArray(res.data)) {
                    setPropertyTypesList(res.data);
                }
            } catch (err) {
                console.error("Error fetching property types:", err);
            }
        };
        loadPropertyTypes();
        return () => {
            isCancelled = true;
        };
    }, [lang]);

    const activePropertyTypeName =
        propertyTypesList.find((pt) => String(pt.id || pt._id) === String(activePropertyType))?.name ||
        "";

    // Reset to page 1 when switching property type tab from Header
    useEffect(() => {
        setCurrentPage(1);
    }, [activePropertyType]);

    // Debounced fetch when filters/search/sort/page change
    useEffect(() => {
        if (!filtersHydrated) return;
        const timer = setTimeout(() => {
            fetchGuesthousesList();
        }, 300);
        return () => clearTimeout(timer);
    }, [fetchGuesthousesList, filtersHydrated]);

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

    // Fetch Atolls, Bed Types & Facilities from filter-options API
    useEffect(() => {
        const loadFilterOptions = async () => {
            try {
                setAtollsLoading(true);
                const res = await getFilterOptions(lang);
                if (res?.success) {
                    const loadedAtolls = Array.isArray(res.data?.atolls) ? res.data.atolls : [];
                    const loadedBeds = Array.isArray(res.data?.bedTypes) ? res.data.bedTypes : [];
                    const loadedFacilities = Array.isArray(res.data?.facilities) ? res.data.facilities : [];
                    setAtollsList(loadedAtolls);
                    setBedTypesList(loadedBeds);
                    setFacilitiesList(loadedFacilities);

                    // Sync filters from Home Hero search query params on initial load
                    const urlAtollId = searchParams.get("atollId");
                    const urlIslandId = searchParams.get("islandId");
                    const urlBedTypeId = searchParams.get("bedTypeId");

                    if (urlAtollId) {
                        const matchedAtoll = loadedAtolls.find(
                            (a) => String(a.id || a._id) === String(urlAtollId)
                        );
                        if (matchedAtoll) {
                            loadedAtollKeyRef.current = `${urlAtollId}:${lang}`;
                            setSelectedAtoll(matchedAtoll);
                            try {
                                const islRes = await getIslandsByAtoll(urlAtollId, lang);
                                const islList = Array.isArray(islRes?.data?.islands)
                                    ? islRes.data.islands
                                    : Array.isArray(islRes?.data)
                                    ? islRes.data
                                    : [];
                                setIslandsList(islList);
                                if (urlIslandId) {
                                    const matchedIsl = islList.find(
                                        (i) => String(i.id || i._id) === String(urlIslandId)
                                    );
                                    if (matchedIsl) {
                                        setSelectedFilters((prev) => ({
                                            ...prev,
                                            islands: [{ id: matchedIsl.id || matchedIsl._id, name: matchedIsl.name }]
                                        }));
                                    }
                                }
                            } catch {
                                // Ignore island preload error
                            }
                        }
                    }

                    if (urlBedTypeId) {
                        const matchedBed = loadedBeds.find(
                            (b) => String(b.id || b._id) === String(urlBedTypeId)
                        );
                        if (matchedBed) {
                            setSelectedFilters((prev) => ({
                                ...prev,
                                bedTypes: [{ id: matchedBed.id || matchedBed._id, name: matchedBed.name }]
                            }));
                        }
                    }
                } else {
                    setAtollsList([]);
                    setBedTypesList([]);
                    setFacilitiesList([]);
                }
            } catch (err) {
                console.error("Error fetching filter options:", err);
                setAtollsList([]);
                setBedTypesList([]);
                setFacilitiesList([]);
            } finally {
                setAtollsLoading(false);
                setFiltersHydrated(true);
            }
        };
        loadFilterOptions();
    }, [lang]);

    // Refetch islands for selected atoll when language changes
    useEffect(() => {
        if (!selectedAtoll) return;
        const atollId = selectedAtoll.id || selectedAtoll._id;
        if (!atollId) return;

        const key = `${atollId}:${lang}`;
        if (loadedAtollKeyRef.current === key) return;
        loadedAtollKeyRef.current = key;

        let cancelled = false;
        const reloadIslands = async () => {
            try {
                const res = await getIslandsByAtoll(atollId, lang);
                if (!cancelled && res?.success) {
                    const islList = Array.isArray(res.data?.islands)
                        ? res.data.islands
                        : Array.isArray(res.data)
                        ? res.data
                        : [];
                    setIslandsList(islList);
                }
            } catch (err) {
                console.error("Error refreshing islands for language:", err);
            }
        };
        reloadIslands();
        return () => {
            cancelled = true;
        };
    }, [lang, selectedAtoll]);

    // Select Atoll -> Fetch Islands by atollId and trigger guesthouses filter
    const handleSelectAtoll = async (atoll) => {
        const atollId = atoll.id || atoll._id;
        const currentId = selectedAtoll?.id || selectedAtoll?._id;

        // Clear selected islands & reset page whenever atoll changes
        setSelectedFilters((prev) => ({ ...prev, islands: [] }));
        setCurrentPage(1);

        // If same atoll clicked again, deselect it
        if (currentId === atollId) {
            loadedAtollKeyRef.current = "";
            setSelectedAtoll(null);
            setIslandsList([]);
            return;
        }

        loadedAtollKeyRef.current = `${atollId}:${lang}`;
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

    const handleCheckboxChange = (category, optionObj) => {
        setSelectedFilters((prev) => {
            const list = prev[category] || [];
            const exists = list.some((item) => item.id === optionObj.id);
            const nextList = exists
                ? list.filter((item) => item.id !== optionObj.id)
                : [...list, optionObj];
            return { ...prev, [category]: nextList };
        });
        setCurrentPage(1);
    };

    const removeFilter = (category, id) => {
        setSelectedFilters((prev) => ({
            ...prev,
            [category]: (prev[category] || []).filter((item) => item.id !== id)
        }));
        setCurrentPage(1);
    };

    // Check if any filter is active
    const hasActiveFilters =
        minPrice > 0 ||
        maxPrice < MAX_PRICE_LIMIT ||
        sideSearchQuery.trim() !== "" ||
        topSearchQuery.trim() !== "" ||
        selectedAtoll !== null ||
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

    // Rating color helper: 1-2.9 -> red, 3-3.9 -> existing theme color, 4-5 -> green
    const getRatingColor = (score) => {
        const num = Number(score) || 0;
        if (num >= 4) return "#16a34a";
        if (num >= 3) return null;
        if (num > 0) return "#dc2626";
        return null;
    };

    // Client-side refinements on API response
    const filteredRooms = guesthouses.filter((item) => {
        const q = sideSearchQuery.toLowerCase().trim();
        if (q) {
            const name = (item.name || "").toLowerCase();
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

        // Filter by Atoll (client refinement alongside backend atollId param)
        if (selectedAtoll) {
            const selAtollId = selectedAtoll.id || selectedAtoll._id;
            const selAtollName = (selectedAtoll.name || "").toLowerCase();
            const itemAtollId = item.atoll?.id || item.atoll?._id;
            const itemAtollName = (item.atoll?.name || "").toLowerCase();
            if (itemAtollId !== selAtollId && itemAtollName !== selAtollName) {
                return false;
            }
        }

        // Filter by selected Island(s) (by id or name)
        if (selectedFilters.islands.length > 0) {
            const itemIslandId = item.island?.id || item.island?._id;
            const itemIslandName = (item.island?.name || "").toLowerCase();
            const matchesIsland = selectedFilters.islands.some(
                (isl) =>
                    (itemIslandId && isl.id === itemIslandId) ||
                    isl.name.toLowerCase() === itemIslandName
            );
            if (!matchesIsland) return false;
        }

        // Filter by Bed Type(s) using bedTypeId first, with localized name fallback
        if (selectedFilters.bedTypes.length > 0) {
            const itemBedId =
                item.highlightedRoom?.bedTypeId ||
                item.bedTypeId ||
                item.bedType?.id ||
                item.bedType?._id;
            const itemBedName = (item.highlightedRoom?.bedType || item.bedType?.name || item.bedType || "")
                .toString()
                .toLowerCase()
                .trim();

            const matchesBed = selectedFilters.bedTypes.some((bed) => {
                if (itemBedId && itemBedId === bed.id) return true;
                const liveOpt = bedTypesList.find((b) => (b.id || b._id) === bed.id);
                const liveName = (liveOpt?.name || bed.name || "").toLowerCase().trim();
                return Boolean(itemBedName && liveName && itemBedName === liveName);
            });
            if (!matchesBed) return false;
        }

        // Filter by Facilities from filter-options API (match by id or name)
        if (selectedFilters.facilities.length > 0) {
            const combined = getCombinedFacilities(item);
            const hasAllSelected = selectedFilters.facilities.every((selFac) =>
                combined.some(
                    (f) =>
                        ((f.id || f._id) && (f.id || f._id) === selFac.id) ||
                        (f.name && f.name.toLowerCase().trim() === selFac.name.toLowerCase().trim())
                )
            );
            if (!hasAllSelected) return false;
        }

        return true;
    });

    const selectedSortOpt =
        SORT_OPTIONS.find((opt) => opt.value === selectedSort) || SORT_OPTIONS[0];
    const selectedSortLabel = t(selectedSortOpt.key);

    const getOptionLabel = (list, id, fallbackName) => {
        const match = list.find((entry) => (entry.id || entry._id) === id);
        return match?.name || fallbackName;
    };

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
                                <h2>{activePropertyTypeName || t("guesthouseList")}</h2>
                                <ul>
                                    <li>
                                        <Link to="/">{t("navHome")}</Link>
                                    </li>
                                    <li>
                                        <i className="fas fa-angle-right" />
                                    </li>
                                    <li>{activePropertyTypeName || t("guesthouseList")}</li>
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
                                        {t("searchDestination")}
                                    </label>
                                    <div className="room-top-input-wrap">
                                        <i className="fa-solid fa-location-dot field-icon" />
                                        <input
                                            type="text"
                                            className="form-control"
                                            id="topRoomSearch"
                                            placeholder={t("searchPlaceholder")}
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
                                        {t("checkIn")}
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
                                        {t("checkOut")}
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
                                    <label className="room-top-label">{t("guestsAndRooms")}</label>
                                    <div className="room-top-input-wrap">
                                        <i className="fa-solid fa-user-group field-icon" />
                                        <button
                                            type="button"
                                            className="room-guest-btn"
                                            onClick={() => setIsGuestOpen(!isGuestOpen)}
                                        >
                                            {rooms} {rooms > 1 ? t("roomPlural") : t("roomSingular")},{" "}
                                            {adults} {adults > 1 ? t("adultPlural") : t("adultSingular")}
                                            {children > 0
                                                ? `, ${children} ${children > 1 ? t("childPlural") : t("childSingular")}`
                                                : ""}
                                        </button>
                                    </div>

                                    {/* Guests Popup */}
                                    {isGuestOpen && (
                                        <div className="room-guest-popup">
                                            <div className="room-guest-row">
                                                <div>
                                                    <label>{t("roomsLabel")}</label>
                                                    <small>{t("min1Room")}</small>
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
                                                    <label>{t("adultsLabel")}</label>
                                                    <small>{t("ages18Plus")}</small>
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
                                                    <label>{t("childrenLabel")}</label>
                                                    <small>{t("ages0to17")}</small>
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
                                        <i className="fa-solid fa-sliders" /> {t("filters")}
                                    </h3>
                                    {hasActiveFilters && (
                                        <button
                                            type="button"
                                            className="filter-reset-link"
                                            onClick={handleResetAll}
                                        >
                                            {t("resetAll")}
                                        </button>
                                    )}
                                </div>

                                {/* Quick Search within loaded results */}
                                <div className="filter-quick-search">
                                    <i className="fa-solid fa-magnifying-glass search-icon" />
                                    <input
                                        type="text"
                                        placeholder={t("searchPlaceholder")}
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
                                        <h4>{t("priceRange")}</h4>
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
                                                        <span>{currencySymbol}</span>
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
                                                        <span>{currencySymbol}</span>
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
                                        <h4>{t("atolls")}</h4>
                                        <i className="fa-solid fa-chevron-down toggle-icon" />
                                    </div>
                                    {sectionOpen.atoll && (
                                        <div>
                                            {atollsLoading ? (
                                                <p className="filter-helper-msg">{t("loadingAtolls")}</p>
                                            ) : atollsList.length === 0 ? (
                                                <p className="filter-helper-msg">{t("noAtolls")}</p>
                                            ) : (
                                                <>
                                                    <ul className="filter-options-list">
                                                        {(collapsed.atolls ? atollsList.slice(0, 5) : atollsList).map(
                                                            (atoll) => {
                                                                const atollId = atoll.id || atoll._id;
                                                                const atollName = atoll.name;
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
                                                                ? `${t("showMore")} (${atollsList.length - 5})`
                                                                : t("showLess")}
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
                                        <h4>{t("islands")}</h4>
                                        <i className="fa-solid fa-chevron-down toggle-icon" />
                                    </div>
                                    {sectionOpen.island && (
                                        <div>
                                            {!selectedAtoll ? (
                                                <p className="filter-helper-msg">
                                                    {t("selectAtollHint")}
                                                </p>
                                            ) : islandsLoading ? (
                                                <p className="filter-helper-msg">{t("loadingIslands")}</p>
                                            ) : islandsList.length === 0 ? (
                                                <p className="filter-helper-msg">
                                                    {t("noIslandsFound")} {selectedAtoll.name}.
                                                </p>
                                            ) : (
                                                <>
                                                    <ul className="filter-options-list">
                                                        {(collapsed.islands
                                                            ? islandsList.slice(0, 5)
                                                            : islandsList
                                                        ).map((island) => {
                                                            const islandId = island.id || island._id;
                                                            const islandName = island.name;

                                                            return (
                                                                <li key={islandId} className="filter-option-item">
                                                                    <label className="filter-custom-checkbox">
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={selectedFilters.islands.some(
                                                                                (isl) => isl.id === islandId
                                                                            )}
                                                                            onChange={() =>
                                                                                handleCheckboxChange("islands", {
                                                                                    id: islandId,
                                                                                    name: islandName
                                                                                })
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
                                                                ? `${t("showMore")} (${islandsList.length - 5})`
                                                                : t("showLess")}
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

                                {/* Dynamic Bed Type Filter (from filter-options API) */}
                                {bedTypesList.length > 0 && (
                                    <>
                                        <div className="filter-divider" />
                                        <div className="filter-group-section">
                                            <div
                                                className={`filter-group-header ${sectionOpen.bed ? "open" : ""}`}
                                                onClick={() => toggleSection("bed")}
                                            >
                                                <h4>{t("bedType")}</h4>
                                                <i className="fa-solid fa-chevron-down toggle-icon" />
                                            </div>
                                            {sectionOpen.bed && (
                                                <div>
                                                    <ul className="filter-options-list">
                                                        {(collapsed.bedTypes
                                                            ? bedTypesList.slice(0, 5)
                                                            : bedTypesList
                                                        ).map((bed) => {
                                                            const bedId = bed.id || bed._id;
                                                            const bedName = bed.name;
                                                            return (
                                                                <li key={bedId} className="filter-option-item">
                                                                    <label className="filter-custom-checkbox">
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={selectedFilters.bedTypes.some(
                                                                                (b) => b.id === bedId
                                                                            )}
                                                                            onChange={() =>
                                                                                handleCheckboxChange("bedTypes", {
                                                                                    id: bedId,
                                                                                    name: bedName
                                                                                })
                                                                            }
                                                                        />
                                                                        <span className="filter-option-label">
                                                                            {bedName}
                                                                        </span>
                                                                    </label>
                                                                </li>
                                                            );
                                                        })}
                                                    </ul>
                                                    {bedTypesList.length > 5 && (
                                                        <button
                                                            type="button"
                                                            className="filter-show-toggle-btn"
                                                            onClick={() => toggleCollapse("bedTypes")}
                                                        >
                                                            {collapsed.bedTypes
                                                                ? `${t("showMore")} (${bedTypesList.length - 5})`
                                                                : t("showLess")}
                                                            <i
                                                                className={`fa-solid fa-chevron-${
                                                                    collapsed.bedTypes ? "down" : "up"
                                                                }`}
                                                            />
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </>
                                )}

                                {/* Dynamic Facilities & Amenities Filter (from filter-options API) */}
                                {facilitiesList.length > 0 && (
                                    <>
                                        <div className="filter-divider" />
                                        <div className="filter-group-section">
                                            <div
                                                className={`filter-group-header ${sectionOpen.facilities ? "open" : ""}`}
                                                onClick={() => toggleSection("facilities")}
                                            >
                                                <h4>{t("facilitiesAmenities")}</h4>
                                                <i className="fa-solid fa-chevron-down toggle-icon" />
                                            </div>
                                            {sectionOpen.facilities && (
                                                <div>
                                                    <ul className="filter-options-list">
                                                        {(collapsed.facilities
                                                            ? facilitiesList.slice(0, 6)
                                                            : facilitiesList
                                                        ).map((fac) => {
                                                            const facId = fac.id || fac._id;
                                                            const facName = fac.name;
                                                            return (
                                                                <li key={facId} className="filter-option-item">
                                                                    <label className="filter-custom-checkbox">
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={selectedFilters.facilities.some(
                                                                                (f) => f.id === facId
                                                                            )}
                                                                            onChange={() =>
                                                                                handleCheckboxChange("facilities", {
                                                                                    id: facId,
                                                                                    name: facName
                                                                                })
                                                                            }
                                                                        />
                                                                        <span className="filter-option-label">
                                                                            {facName}
                                                                        </span>
                                                                    </label>
                                                                </li>
                                                            );
                                                        })}
                                                    </ul>
                                                    {facilitiesList.length > 6 && (
                                                        <button
                                                            type="button"
                                                            className="filter-show-toggle-btn"
                                                            onClick={() => toggleCollapse("facilities")}
                                                        >
                                                            {collapsed.facilities
                                                                ? `${t("showMore")} (${facilitiesList.length - 6})`
                                                                : t("showLess")}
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
                                    <h2>
                                        {activePropertyTypeName
                                            ? lang === "cn"
                                                ? `可用${activePropertyTypeName}`
                                                : `Available ${activePropertyTypeName}`
                                            : t("availableGuesthouses")}
                                    </h2>
                                    <span className="results-count-badge">
                                        {filteredRooms.length}{" "}
                                        {filteredRooms.length === 1 ? t("propertyShown") : t("propertiesShown")}
                                        {totalItems > filteredRooms.length ? ` (${t("ofTotal")} ${totalItems})` : ""}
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
                                                        {t(opt.key)}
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
                                                {currencySymbol}{minPrice.toLocaleString()} - {currencySymbol}{maxPrice.toLocaleString()}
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

                                    {selectedAtoll && (
                                        <span className="active-filter-chip">
                                            <span>
                                                {t("atoll")}:{" "}
                                                {getOptionLabel(
                                                    atollsList,
                                                    selectedAtoll.id || selectedAtoll._id,
                                                    selectedAtoll.name
                                                )}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setSelectedAtoll(null);
                                                    setIslandsList([]);
                                                    setSelectedFilters((prev) => ({
                                                        ...prev,
                                                        islands: []
                                                    }));
                                                    setCurrentPage(1);
                                                }}
                                            >
                                                &times;
                                            </button>
                                        </span>
                                    )}

                                    {selectedFilters.islands.map((item) => (
                                        <span key={item.id} className="active-filter-chip">
                                            <span>
                                                {t("island")}: {getOptionLabel(islandsList, item.id, item.name)}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => removeFilter("islands", item.id)}
                                            >
                                                &times;
                                            </button>
                                        </span>
                                    ))}

                                    {selectedFilters.bedTypes.map((item) => (
                                        <span key={item.id} className="active-filter-chip">
                                            <span>
                                                {t("bedType")}: {getOptionLabel(bedTypesList, item.id, item.name)}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => removeFilter("bedTypes", item.id)}
                                            >
                                                &times;
                                            </button>
                                        </span>
                                    ))}

                                    {selectedFilters.facilities.map((item) => (
                                        <span key={item.id} className="active-filter-chip">
                                            <span>{getOptionLabel(facilitiesList, item.id, item.name)}</span>
                                            <button
                                                type="button"
                                                onClick={() => removeFilter("facilities", item.id)}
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
                                        {t("clearAll")}
                                    </button>
                                </div>
                            )}

                            {/* Loading State */}
                            {loading ? (
                                <div className="room-empty-state">
                                    <div className="spinner-border text-warning mb-3" role="status">
                                        <span className="visually-hidden">Loading...</span>
                                    </div>
                                    <h3>
                                        {activePropertyTypeName
                                            ? lang === "cn"
                                                ? `正在加载${activePropertyTypeName}...`
                                                : `Loading ${activePropertyTypeName}...`
                                            : t("loadingGuesthouses")}
                                    </h3>
                                    <p>{t("loadingGuesthousesSub")}</p>
                                </div>
                            ) : error ? (
                                <div className="room-empty-state">
                                    <div className="empty-state-icon-circle">
                                        <i className="fa-solid fa-triangle-exclamation" />
                                    </div>
                                    <h3>{t("unableLoadGuesthouses")}</h3>
                                    <p>{error}</p>
                                    <button
                                        type="button"
                                        className="btn-reset"
                                        onClick={fetchGuesthousesList}
                                    >
                                        <i className="fa-solid fa-rotate-right me-1" /> {t("tryAgain")}
                                    </button>
                                </div>
                            ) : filteredRooms.length === 0 ? (
                                <div className="room-empty-state">
                                    <div className="empty-state-icon-circle">
                                        <i className="fa-solid fa-magnifying-glass-location" />
                                    </div>
                                    <h3>
                                        {activePropertyTypeName
                                            ? lang === "cn"
                                                ? `未找到${activePropertyTypeName}`
                                                : `No ${activePropertyTypeName} Found`
                                            : t("noGuesthousesFound")}
                                    </h3>
                                    <p>
                                        {t("noGuesthousesFoundSub")}
                                    </p>
                                    <button
                                        type="button"
                                        className="btn-reset"
                                        onClick={handleResetAll}
                                    >
                                        <i className="fa-solid fa-rotate-left me-1" /> {t("resetAllFilters")}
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
                                        const title = item.name || "Guesthouse";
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
                                        const displayPrice = isLocal
                                            ? item.startingPrice ?? item.pricePerNight ?? item.price ?? 0
                                            : item.touristPrice ??
                                              item.highlightedRoom?.touristPricePerNight ??
                                              item.startingPrice ??
                                              item.pricePerNight ??
                                              item.price ??
                                              0;
                                        const reviewsCount = item.totalReviews ?? item.reviews ?? 0;
                                        const ratingScore = Number(item.rating ?? item.ratings) || 0;
                                        const starRatingValue = ratingScore || Number(item.stars) || 0;
                                        const ratingColor = getRatingColor(ratingScore || starRatingValue);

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
                                                        aria-label={
                                                            wishlist[itemId]
                                                                ? t("removeFromFavorites")
                                                                : t("addToFavorites")
                                                        }
                                                    >
                                                        <i
                                                            className={`fa-${wishlist[itemId] ? "solid" : "regular"} fa-heart`}
                                                        />
                                                        <span className="wishlist-tooltip-chip left">
                                                            {wishlist[itemId]
                                                                ? t("removeFromFavorites")
                                                                : t("addToFavorites")}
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
                                                            <span
                                                                className="card-star-rating"
                                                                style={ratingColor ? { color: ratingColor } : undefined}
                                                            >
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
                                                                    {item.totalRooms ? `/${item.totalRooms}` : ""}{" "}
                                                                    {t("roomsAvailable")}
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
                                                                        +{extraFacilitiesCount} {t("moreLabel")}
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
                                                                {item.ratingText || t("ratingFallback")}
                                                            </span>
                                                            <span className="reviews-count">
                                                                {reviewsCount.toLocaleString()} {t("reviewsWord")}
                                                            </span>
                                                        </div>
                                                        <span
                                                            className="guest-score-badge"
                                                            style={
                                                                ratingColor
                                                                    ? { background: ratingColor }
                                                                    : undefined
                                                            }
                                                        >
                                                            {ratingScore.toFixed(1)}
                                                        </span>
                                                    </div>

                                                    {/* Price Block */}
                                                    <div className="card-price-block">
                                                        <div className="price-sub-label">{t("startingFromNight")}</div>
                                                        <div className="price-amount">
                                                            {currencySymbol}{Number(displayPrice).toLocaleString()}
                                                        </div>
                                                        <div className="price-taxes-note">
                                                            {item.taxPercent !== undefined && `Tax ${item.taxPercent}%`}
                                                            {item.taxPercent !== undefined &&
                                                                item.cleaningFee !== undefined &&
                                                                " • "}
                                                            {item.cleaningFee !== undefined &&
                                                                `Cleaning ${currencySymbol}${Number(item.cleaningFee).toLocaleString()}`}
                                                        </div>
                                                        {(() => {
                                                            const featuredPrice = isLocal
                                                                ? item.highlightedRoom?.pricePerNight
                                                                : item.highlightedRoom?.touristPricePerNight ??
                                                                  item.highlightedRoom?.pricePerNight;
                                                            return (
                                                                featuredPrice &&
                                                                featuredPrice !== displayPrice && (
                                                                    <div className="price-taxes-note mt-1">
                                                                        {item.highlightedRoom.roomType || "Featured"}: {currencySymbol}
                                                                        {Number(featuredPrice).toLocaleString()}
                                                                        /night
                                                                    </div>
                                                                )
                                                            );
                                                        })()}
                                                        {item.totalStayPrice !== undefined && item.nights > 1 && (
                                                            <div className="price-taxes-note mt-1 fw-semibold">
                                                                {item.nights} nights total: {currencySymbol}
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
                                                            <span>{t("viewDetails")}</span>
                                                            <i className="fa-solid fa-arrow-right" />
                                                        </Link>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Pagination (matches Booking History & Reports) */}
                            {!loading && !error && totalItems > 0 && (
                                <div className="booking-pagination-bar">
                                    <div className="d-flex align-items-center flex-wrap gap-3">
                                        <span className="pagination-info-text">
                                            Page {currentPage} of {totalPages} ({totalItems} properties)
                                        </span>
                                        <div className="pagination-limit-wrap">
                                            <label className="pagination-limit-label" htmlFor="guesthouse-limit-select">
                                                Show:
                                            </label>
                                            <select
                                                id="guesthouse-limit-select"
                                                className="pagination-limit-select"
                                                value={itemsPerPage}
                                                onChange={(e) => {
                                                    setItemsPerPage(Number(e.target.value));
                                                    setCurrentPage(1);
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

                                    {totalPages > 1 && (
                                        <div className="booking-page-controls">
                                            <button
                                                type="button"
                                                className="booking-page-btn"
                                                disabled={currentPage <= 1 || loading}
                                                onClick={() => {
                                                    setCurrentPage((p) => Math.max(1, p - 1));
                                                    window.scrollTo({ top: 320, behavior: "smooth" });
                                                }}
                                            >
                                                <i className="fa-solid fa-chevron-left" />
                                            </button>

                                            {Array.from({ length: totalPages }, (_, i) => i + 1)
                                                .filter(
                                                    (p) =>
                                                        p === 1 ||
                                                        p === totalPages ||
                                                        Math.abs(p - currentPage) <= 1
                                                )
                                                .map((page, idx, arr) => {
                                                    const prev = arr[idx - 1];
                                                    const showGap = prev && page - prev > 1;
                                                    return (
                                                        <React.Fragment key={page}>
                                                            {showGap && (
                                                                <span className="px-1 text-muted">...</span>
                                                            )}
                                                            <button
                                                                type="button"
                                                                className={`booking-page-btn ${
                                                                    currentPage === page ? "active" : ""
                                                                }`}
                                                                disabled={loading}
                                                                onClick={() => {
                                                                    setCurrentPage(page);
                                                                    window.scrollTo({
                                                                        top: 320,
                                                                        behavior: "smooth",
                                                                    });
                                                                }}
                                                            >
                                                                {page}
                                                            </button>
                                                        </React.Fragment>
                                                    );
                                                })}

                                            <button
                                                type="button"
                                                className="booking-page-btn"
                                                disabled={currentPage >= totalPages || loading}
                                                onClick={() => {
                                                    setCurrentPage((p) => Math.min(totalPages, p + 1));
                                                    window.scrollTo({ top: 320, behavior: "smooth" });
                                                }}
                                            >
                                                <i className="fa-solid fa-chevron-right" />
                                            </button>
                                        </div>
                                    )}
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
