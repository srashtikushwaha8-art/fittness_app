import React, { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Grid,
  Pill,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";

export interface DiscoveredSupplement {
  id: string;
  raw_id: string;
  source: string;
  name: string;
  brand: string;
  category: string;
  serving_size: string | null;
  calories: number | null;
  protein: number | null;
  carbohydrates: number | null;
  fat: number | null;
  fiber: number | null;
  ingredients: string | null;
  barcode: string | null;
  price: string | null;
  image_url: string | null;
  label_image_url: string | null;
  is_front_packaging: boolean;
}

interface DiscoveryCategory {
  id: string;
  label: string;
  query: string;
  icon: string;
}

const DEFAULT_CATEGORIES: DiscoveryCategory[] = [
  { id: "Whey Protein", label: "Whey Protein", query: "whey protein", icon: "🥛" },
  { id: "Plant-Based Protein", label: "Plant-Based Protein", query: "plant protein powder", icon: "🌱" },
  { id: "Vegan Protein", label: "Vegan Protein", query: "vegan protein powder", icon: "🌿" },
  { id: "Pea Protein", label: "Pea Protein", query: "pea protein", icon: "🫛" },
  { id: "Soy Protein", label: "Soy Protein", query: "soy protein isolate", icon: "🫘" },
  { id: "Casein Protein", label: "Casein Protein", query: "casein protein", icon: "🥣" },
  { id: "Creatine", label: "Creatine", query: "creatine monohydrate", icon: "⚡" },
  { id: "Pre-Workout", label: "Pre-Workout", query: "pre workout supplement", icon: "🔥" },
  { id: "Mass Gainer", label: "Mass Gainer", query: "mass gainer protein", icon: "💪" },
  { id: "BCAA / EAA", label: "BCAA / EAA", query: "bcaa amino acids", icon: "🧬" },
  { id: "Multivitamins", label: "Multivitamins", query: "multivitamin", icon: "💊" },
  { id: "Omega-3", label: "Omega-3", query: "omega 3 fish oil", icon: "🐟" },
  { id: "Vitamins", label: "Vitamins", query: "vitamin d3", icon: "☀️" },
  { id: "Minerals", label: "Minerals", query: "magnesium zinc supplement", icon: "🪨" },
];

const ProductImageBox: React.FC<{
  imageUrl: string | null;
  name: string;
  categoryIcon: string;
  categoryName: string;
  className?: string;
}> = ({ imageUrl, name, categoryIcon, categoryName, className = "h-36" }) => {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    setLoaded(false);
    setErrored(false);
  }, [imageUrl]);

  return (
    <div
      className={`relative w-full ${className} rounded-2xl bg-[#F8FAFC] border border-slate-200/80 overflow-hidden flex items-center justify-center`}
    >
      {imageUrl && !errored ? (
        <>
          {!loaded && <div className="absolute inset-0 bg-slate-200 animate-pulse" />}
          <img
            src={imageUrl}
            alt={name}
            loading="lazy"
            onLoad={() => setLoaded(true)}
            onError={() => setErrored(true)}
            className={`w-full h-full object-contain p-2 transition-opacity duration-300 ${
              loaded ? "opacity-100" : "opacity-0"
            }`}
          />
        </>
      ) : (
        <div className="flex flex-col items-center justify-center gap-1 text-slate-500 p-2 text-center">
          <span className="text-2xl" role="img" aria-label={categoryName}>
            {categoryIcon || <Pill className="w-6 h-6" />}
          </span>
          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
            {categoryName}
          </span>
        </div>
      )}
    </div>
  );
};

export const SupplementDiscoverySection: React.FC = () => {
  const [categories, setCategories] = useState<DiscoveryCategory[]>(DEFAULT_CATEGORIES);
  const [activeCategory, setActiveCategory] = useState<string>("Whey Protein");
  const [searchQ, setSearchQ] = useState("");
  const [selectedBrand, setSelectedBrand] = useState("");
  const [brands, setBrands] = useState<string[]>([]);
  const [items, setItems] = useState<DiscoveredSupplement[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [seeAll, setSeeAll] = useState(false);

  const [detailItem, setDetailItem] = useState<DiscoveredSupplement | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const carouselRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      setErrorMsg(null);
      const sp = new URLSearchParams({
        category: activeCategory,
        limit: seeAll ? "32" : "16",
      });
      if (searchQ.trim()) sp.set("q", searchQ.trim());
      if (selectedBrand) sp.set("brand", selectedBrand);

      fetch(`/api/supplements/discover?${sp.toString()}`)
        .then((r) => {
          if (!r.ok) throw new Error("Failed to load supplements");
          return r.json();
        })
        .then((data) => {
          if (cancelled) return;
          if (Array.isArray(data.categories) && data.categories.length > 0) {
            setCategories(data.categories);
          }
          setBrands(data.brands || []);
          setItems(data.items || []);
        })
        .catch(() => {
          if (!cancelled) setErrorMsg("Unable to fetch live supplement data right now.");
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeCategory, searchQ, selectedBrand, seeAll]);

  const openProductDetail = async (item: DiscoveredSupplement) => {
    setDetailItem(item);
    if (item.source === "NIH DSLD" && !item.ingredients) {
      setDetailLoading(true);
      try {
        const res = await fetch(`/api/supplements/discover/${encodeURIComponent(item.id)}`);
        if (res.ok) {
          const full: DiscoveredSupplement = await res.json();
          setDetailItem(full);
        }
      } catch {
        // Keep initial item
      } finally {
        setDetailLoading(false);
      }
    }
  };

  const activeCatMeta =
    categories.find((c) => c.id === activeCategory) || DEFAULT_CATEGORIES[0];

  const scrollCarousel = (dir: -1 | 1) => {
    if (!carouselRef.current) return;
    carouselRef.current.scrollBy({ left: dir * 260, behavior: "smooth" });
  };

  return (
    <div className="w-full bg-white rounded-3xl border border-slate-200 p-3.5 sm:p-4 space-y-3.5 shadow-sm">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
            Supplement Guide
          </h2>
          <p className="text-[11px] text-slate-500">
            Live products from Open Food Facts &amp; NIH DSLD
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSeeAll((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-[11px] font-bold text-blue-600 hover:bg-blue-100 transition-all"
        >
          <Grid className="w-3.5 h-3.5" />
          {seeAll ? "Carousel View" : "See All Products"}
        </button>
      </div>

      {/* Search & Brand Filter */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Search supplements, brands, ingredients..."
            className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="relative sm:w-44">
          <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <select
            value={selectedBrand}
            onChange={(e) => setSelectedBrand(e.target.value)}
            className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 focus:outline-none focus:border-blue-500"
          >
            <option value="">All Brands</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Horizontal Scrollable Category Chips with Thumbnails */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {categories.map((cat) => {
          const active = cat.id === activeCategory;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setActiveCategory(cat.id);
                setSelectedBrand("");
              }}
              className={`shrink-0 flex items-center gap-2 px-3 py-2 rounded-2xl border text-xs font-bold transition-all ${
                active
                  ? "bg-blue-50 border-blue-500 text-blue-700 shadow-sm"
                  : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <span className="w-6 h-6 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-sm">
                {cat.icon}
              </span>
              <span className="whitespace-nowrap">{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Carousel Controls Row */}
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold text-slate-800">
          {activeCatMeta.icon} {activeCategory}{" "}
          <span className="text-slate-400 font-normal">({items.length} products)</span>
        </p>

        {!seeAll && items.length > 0 && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollCarousel(-1)}
              aria-label="Scroll left"
              className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-900"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel(1)}
              aria-label="Scroll right"
              className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-900"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Loading Skeletons / Error / Empty / Product Cards */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((sk) => (
            <div
              key={sk}
              className="rounded-2xl bg-slate-50 border border-slate-200 p-2.5 space-y-2 animate-pulse"
            >
              <div className="h-32 rounded-xl bg-slate-200" />
              <div className="h-3 w-3/4 rounded bg-slate-200" />
              <div className="h-3 w-1/2 rounded bg-slate-200" />
            </div>
          ))}
        </div>
      ) : errorMsg ? (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-center text-xs text-red-700 font-medium">
          {errorMsg}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center text-xs text-slate-500">
          No supplements matched your filter. Try clearing the search or brand filter.
        </div>
      ) : (
        <div
          ref={carouselRef}
          className={
            seeAll
              ? "grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3"
              : "flex gap-3 overflow-x-auto no-scrollbar scroll-smooth pb-1 snap-x"
          }
        >
          {items.map((item) => (
            <div
              key={item.id}
              className={`${
                seeAll ? "w-full" : "shrink-0 w-[180px] sm:w-[195px] snap-start"
              } rounded-2xl bg-white border border-slate-200 hover:border-blue-300 shadow-sm p-2.5 flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5`}
            >
              <div>
                <ProductImageBox
                  imageUrl={item.image_url}
                  name={item.name}
                  categoryIcon={activeCatMeta.icon}
                  categoryName={item.category}
                  className="h-32 mb-2.5"
                />

                <button
                  type="button"
                  onClick={() => openProductDetail(item)}
                  className="text-left text-xs font-bold text-blue-600 hover:text-blue-700 line-clamp-2 leading-snug"
                >
                  {item.name}
                </button>

                <p className="text-[11px] text-slate-700 font-semibold mt-1 truncate">
                  {item.brand}
                </p>

                <div className="mt-1.5 space-y-0.5 text-[10px] text-slate-500">
                  <p className="truncate">Category: {item.category}</p>
                  <p className="truncate">
                    Serving: {item.serving_size || "Not available"}
                  </p>
                  {item.protein !== null && (
                    <p className="text-emerald-600 font-bold">
                      Protein: {item.protein}g
                    </p>
                  )}
                  {item.price && <p className="text-slate-900 font-bold">{item.price}</p>}
                </div>
              </div>

              <button
                type="button"
                onClick={() => openProductDetail(item)}
                className="mt-2.5 w-full py-1.5 rounded-xl bg-slate-100 hover:bg-blue-600 border border-slate-200 hover:border-blue-600 text-[11px] font-bold text-slate-800 hover:text-white transition-all"
              >
                View Details
              </button>
            </div>
          ))}
        </div>
      )}

      {/* PRODUCT DETAIL MODAL */}
      {detailItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDetailItem(null)}
        >
          <div
            className="w-full max-w-md max-h-[85vh] overflow-y-auto no-scrollbar rounded-3xl bg-white border border-slate-200 text-slate-900 p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[10px] font-bold text-blue-700">
                  {detailItem.category} • {detailItem.source}
                </span>
                <h3 className="text-base font-extrabold text-slate-900 mt-1.5 leading-snug">
                  {detailItem.name}
                </h3>
                <p className="text-xs text-slate-600 font-semibold">{detailItem.brand}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-full bg-slate-100 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ProductImageBox
              imageUrl={detailItem.image_url}
              name={detailItem.name}
              categoryIcon={activeCatMeta.icon}
              categoryName={detailItem.category}
              className="h-44"
            />

            {detailLoading && (
              <p className="text-[11px] text-blue-600 font-semibold animate-pulse">
                Loading full supplement facts from {detailItem.source}…
              </p>
            )}

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                <p className="text-[10px] text-slate-500">Serving Size</p>
                <p className="font-bold text-slate-900 mt-0.5">
                  {detailItem.serving_size || "Not available"}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                <p className="text-[10px] text-slate-500">Calories</p>
                <p className="font-bold text-slate-900 mt-0.5">
                  {detailItem.calories !== null ? `${detailItem.calories} kcal` : "Not available"}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5">
                <p className="text-[10px] text-emerald-700">Protein</p>
                <p className="font-bold text-emerald-800 mt-0.5">
                  {detailItem.protein !== null ? `${detailItem.protein} g` : "Not available"}
                </p>
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5">
                <p className="text-[10px] text-amber-700">Carbohydrates</p>
                <p className="font-bold text-amber-800 mt-0.5">
                  {detailItem.carbohydrates !== null ? `${detailItem.carbohydrates} g` : "Not available"}
                </p>
              </div>
              <div className="rounded-xl bg-orange-50 border border-orange-200 p-2.5">
                <p className="text-[10px] text-orange-700">Fat</p>
                <p className="font-bold text-orange-800 mt-0.5">
                  {detailItem.fat !== null ? `${detailItem.fat} g` : "Not available"}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                <p className="text-[10px] text-slate-500">Barcode</p>
                <p className="font-bold text-slate-900 mt-0.5 truncate">
                  {detailItem.barcode || "Not available"}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
              <p className="text-[11px] font-bold text-slate-700">Ingredients</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {detailItem.ingredients || "Not available"}
              </p>
            </div>

            <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
              <span>Source: {detailItem.source}</span>
              {detailItem.label_image_url && (
                <a
                  href={detailItem.label_image_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 hover:underline font-semibold"
                >
                  View Supplement Label <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
