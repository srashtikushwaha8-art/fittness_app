import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  FlaskConical,
  Info,
  Package,
  Plus,
  Search,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Star,
} from "lucide-react";
import { GlassCard } from "../components/GlassCard";
import { SupplementCard, SupplementFallbackVisual } from "../components/SupplementCard";
import { STORE_PRODUCTS } from "../data/appData";
import {
  apiGetSupplementCategories,
  apiGetSupplements,
  SupplementRecord,
} from "../services/api";
import { CartItem, Product } from "../types";

interface ShopScreenProps {
  cartItems: CartItem[];
  onAddToCart: (product: Product) => void;
  onNotify: (msg: string) => void;
}

const STORE_CATEGORIES = ["All", "Supplements", "Equipment", "Apparel", "Accessories"] as const;

export const ShopScreen: React.FC<ShopScreenProps> = ({
  cartItems,
  onAddToCart,
  onNotify,
}) => {
  const [section, setSection] = useState<"library" | "store">("library");

  // Supplement Gallery state
  const [supplements, setSupplements] = useState<SupplementRecord[]>([]);
  const [totalSupplements, setTotalSupplements] = useState(0);
  const [suppCategories, setSuppCategories] = useState<Array<{ category: string; count: number }>>([]);
  const [suppQuery, setSuppQuery] = useState("");
  const [suppCategory, setSuppCategory] = useState("");
  const [suppLoading, setSuppLoading] = useState(true);
  const [limit, setLimit] = useState(24);
  const [selectedSupplement, setSelectedSupplement] = useState<SupplementRecord | null>(null);
  const [detailImgFailed, setDetailImgFailed] = useState(false);

  // Store state
  const [activeCategory, setActiveCategory] = useState<(typeof STORE_CATEGORIES)[number]>("All");

  useEffect(() => {
    apiGetSupplementCategories()
      .then((res) => setSuppCategories(res.categories))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (section !== "library") return;
    let cancelled = false;
    setSuppLoading(true);
    const t = setTimeout(() => {
      apiGetSupplements({
        q: suppQuery.trim() || undefined,
        category: suppCategory || undefined,
        limit,
        offset: 0,
      })
        .then((res) => {
          if (!cancelled) {
            setSupplements(res.items);
            setTotalSupplements(res.total);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setSuppLoading(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [section, suppQuery, suppCategory, limit]);

  const filteredStore =
    activeCategory === "All"
      ? STORE_PRODUCTS
      : STORE_PRODUCTS.filter((p) => p.category === activeCategory);

  const totalCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = cartItems.reduce(
    (sum, item) => sum + item.product.priceInr * item.quantity,
    0
  );

  // Supplement Details Page
  if (selectedSupplement) {
    const s = selectedSupplement;
    const detailImgSrc = s.image_url || `/api/supplements/${encodeURIComponent(s.id)}/image`;
    const showDetailImg = !detailImgFailed;
    return (
      <div className="flex flex-col h-full overflow-y-auto no-scrollbar pb-8 bg-[#F5F7FA] px-4 pt-4 space-y-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setSelectedSupplement(null);
              setDetailImgFailed(false);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Gallery
          </button>
          <span className="px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[10px] font-bold text-blue-700">
            {s.id} • {s.data_status}
          </span>
        </div>

        <GlassCard className="p-4 space-y-3">
          <div className="h-44 rounded-2xl overflow-hidden border border-slate-200">
            {showDetailImg ? (
              <img
                src={detailImgSrc}
                alt={s.display_name}
                onError={() => setDetailImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <SupplementFallbackVisual category={s.category} form={s.catalogue_form} />
            )}
          </div>

          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
              {s.category} • {s.catalogue_form}
            </span>
            <h1 className="text-lg font-extrabold text-slate-900 mt-0.5">{s.display_name}</h1>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{s.description}</p>
          </div>

          {s.image_source && (
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-center justify-between gap-2">
              <span className="truncate">Image source: {s.image_source}</span>
              {s.image_search_url && (
                <a
                  href={s.image_search_url}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 text-blue-600 font-semibold inline-flex items-center gap-0.5 hover:underline"
                >
                  MediaSearch <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}
        </GlassCard>

        {/* Ingredient & Nutrition Facts */}
        <GlassCard className="p-4 space-y-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
            <FlaskConical className="w-4 h-4 text-blue-600" />
            Ingredient &amp; Nutrition Facts
          </h2>
          <div className="text-xs text-slate-700 space-y-1.5">
            <p>
              <strong>Ingredient / Type:</strong> {s.ingredient_or_type}
            </p>
            <p>
              <strong>Catalogue Form:</strong> {s.catalogue_form} (
              {s.form_verified ? "Verified" : "Unverified catalogue entry"})
            </p>
            <p>
              <strong>Serving Size:</strong> {s.serving_size || "Not specified in catalogue entry"}
            </p>
            {s.nutrition_per_serving ? (
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                {Object.entries(s.nutrition_per_serving).map(([k, v]) => (
                  <div key={k} className="flex justify-between text-[11px] py-0.5">
                    <span className="text-slate-600 capitalize">{k.replace(/_/g, " ")}</span>
                    <span className="font-semibold text-slate-900">{String(v)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500">
                Nutrition per serving is not available for this generic catalogue entry; check the product label.
              </p>
            )}
          </div>
        </GlassCard>

        {/* Claimed Benefits & Allergens */}
        <GlassCard className="p-4 space-y-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-emerald-600" />
            Claimed Benefits &amp; Allergens
          </h2>
          {s.claimed_benefits.length > 0 ? (
            <ul className="space-y-1 text-xs text-slate-700">
              {s.claimed_benefits.map((b, i) => (
                <li key={i}>• {b}</li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500">No verified benefits listed in this catalogue entry.</p>
          )}
          <div className="pt-2 border-t border-slate-100 text-xs">
            <strong className="text-slate-800">Allergens: </strong>
            <span className="text-slate-600">
              {s.allergens.length > 0 ? s.allergens.join(", ") : "Check product label (not specified)"}
            </span>
          </div>
        </GlassCard>

        {/* Safety Precautions & Contraindications */}
        <GlassCard className="p-4 border-amber-200 bg-amber-50/40 space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-amber-600" />
            Safety Precautions &amp; Contraindications
          </h2>
          <p className="text-xs text-slate-700 leading-relaxed">{s.safety_notes}</p>
          <p className="text-xs text-amber-900 leading-relaxed flex items-start gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
            <span>{s.contraindications}</span>
          </p>
          {s.reference_search_url && (
            <a
              href={s.reference_search_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline pt-1"
            >
              View NIH ODS Reference <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-y-auto no-scrollbar pb-8 bg-[#F5F7FA]">
      {/* Header */}
      <div className="px-4 pt-5 pb-2 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">
            {section === "library" ? "SUPPLEMENT GALLERY" : "DOJO STORE"}
          </h1>
          <p className="text-xs text-slate-500">
            {section === "library"
              ? `${totalSupplements.toLocaleString()} supplements with safety & ingredient info`
              : "Supplements, gear & calisthenics essentials"}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onNotify(
              totalCount > 0
                ? `${totalCount} item(s) in cart (₹${totalAmount.toLocaleString()})`
                : "Your cart is empty"
            )
          }
          className="relative w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-700 shadow-sm"
          aria-label="View cart"
        >
          <ShoppingBag className="w-5 h-5" />
          {totalCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center">
              {totalCount}
            </span>
          )}
        </button>
      </div>

      {/* Mode Switcher */}
      <div className="px-4 mt-1">
        <div className="grid grid-cols-2 gap-1.5 bg-slate-200/70 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setSection("library")}
            className={`py-2 rounded-lg text-xs font-semibold transition-all ${
              section === "library" ? "bg-white text-blue-600 shadow-sm" : "text-slate-600"
            }`}
          >
            Supplement Library
          </button>
          <button
            type="button"
            onClick={() => setSection("store")}
            className={`py-2 rounded-lg text-xs font-semibold transition-all ${
              section === "store" ? "bg-white text-blue-600 shadow-sm" : "text-slate-600"
            }`}
          >
            DOJO Store ({STORE_PRODUCTS.length})
          </button>
        </div>
      </div>

      {section === "library" ? (
        <>
          {/* Search Bar */}
          <div className="px-4 mt-3">
            <div className="flex items-center gap-2 rounded-full bg-white border border-slate-200 px-3.5 py-2.5 shadow-sm focus-within:border-blue-500">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={suppQuery}
                onChange={(e) => {
                  setSuppQuery(e.target.value);
                  setLimit(24);
                }}
                placeholder="Search whey, creatine, vitamin D, ashwagandha..."
                className="w-full bg-transparent text-xs text-slate-900 placeholder-slate-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar px-4 mt-2.5 pb-1">
            <button
              type="button"
              onClick={() => {
                setSuppCategory("");
                setLimit(24);
              }}
              className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-all ${
                suppCategory === ""
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-white text-slate-600 border-slate-200"
              }`}
            >
              All
            </button>
            {suppCategories.map((c) => (
              <button
                key={c.category}
                type="button"
                onClick={() => {
                  setSuppCategory(c.category);
                  setLimit(24);
                }}
                className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-all ${
                  suppCategory === c.category
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-white text-slate-600 border-slate-200"
                }`}
              >
                {c.category} ({c.count})
              </button>
            ))}
          </div>

          {/* Grid */}
          <div className="px-4 mt-3">
            {suppLoading && supplements.length === 0 ? (
              <GlassCard className="p-6 text-center text-xs text-slate-500">
                Loading supplement database…
              </GlassCard>
            ) : supplements.length === 0 ? (
              <GlassCard className="p-6 text-center text-xs text-slate-500">
                No supplements match your search or category filter.
              </GlassCard>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  {supplements.map((s) => (
                    <SupplementCard
                      key={s.id}
                      supplement={s}
                      onSelect={(rec) => {
                        setDetailImgFailed(false);
                        setSelectedSupplement(rec);
                      }}
                    />
                  ))}
                </div>

                {supplements.length < totalSupplements && (
                  <button
                    type="button"
                    onClick={() => setLimit((l) => l + 24)}
                    className="w-full mt-4 py-2.5 rounded-full bg-white border border-slate-200 text-xs font-bold text-blue-600 hover:bg-blue-50"
                  >
                    Load more ({supplements.length} of {totalSupplements})
                  </button>
                )}
              </>
            )}
          </div>

          <p className="mx-4 mt-4 text-center text-[10px] text-slate-400 flex items-center justify-center gap-1">
            <Info className="w-3 h-3" /> General supplement catalogue — always verify product labels &amp; consult a professional.
          </p>
        </>
      ) : (
        <>
          <div className="px-4 mt-3">
            <GlassCard className="p-3 bg-blue-50 border-blue-200 flex items-center gap-3">
              <Package className="w-5 h-5 text-blue-600 shrink-0" />
              <p className="text-[11px] text-blue-900 leading-snug font-medium">
                E-commerce skeleton ready — share your real product catalog whenever you&apos;re ready and we&apos;ll plug it in!
              </p>
            </GlassCard>
          </div>

          <div className="flex gap-2 overflow-x-auto no-scrollbar px-4 mt-3 pb-1">
            {STORE_CATEGORIES.map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                    active
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 px-4 mt-3">
            {filteredStore.map((product) => (
              <GlassCard key={product.id} className="p-3 flex flex-col justify-between">
                <div>
                  <div className="relative h-24 rounded-xl bg-slate-100 border border-slate-200/70 flex items-center justify-center mb-2.5">
                    <ShoppingBag className="w-8 h-8 text-blue-500/40" />
                    {product.badge && (
                      <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-blue-600 text-[9px] font-bold text-white">
                        {product.badge}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
                    {product.category}
                  </span>
                  <h3 className="text-xs font-bold text-slate-900 mt-0.5 line-clamp-2 leading-snug">
                    {product.name}
                  </h3>
                  <div className="flex items-center gap-1 mt-1.5">
                    <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                    <span className="text-[11px] text-slate-700 font-semibold">{product.rating}</span>
                  </div>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-100">
                  <div className="flex items-baseline gap-1.5 mb-2">
                    <span className="text-sm font-extrabold text-slate-900">₹{product.priceInr}</span>
                    {product.originalPriceInr && (
                      <span className="text-[10px] text-slate-400 line-through">
                        ₹{product.originalPriceInr}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onAddToCart(product);
                      onNotify(`Added ${product.name} to cart`);
                    }}
                    className="w-full flex items-center justify-center gap-1 py-2 rounded-xl bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white border border-blue-200 text-xs font-semibold transition-all active:scale-95"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add to Cart
                  </button>
                </div>
              </GlassCard>
            ))}
          </div>

          {totalCount > 0 && (
            <div className="px-4 mt-4">
              <button
                type="button"
                onClick={() => onNotify(`Mock checkout: ${totalCount} items • ₹${totalAmount.toLocaleString()}`)}
                className="w-full flex items-center justify-between px-4 py-3.5 rounded-full bg-blue-600 text-white font-bold text-xs shadow-md active:scale-98 transition-transform"
              >
                <span>
                  {totalCount} {totalCount === 1 ? "item" : "items"} • ₹{totalAmount.toLocaleString()}
                </span>
                <span className="inline-flex items-center gap-1">
                  Checkout <ArrowRight className="w-4 h-4" />
                </span>
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
