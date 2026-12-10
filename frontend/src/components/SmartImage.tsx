import React, { useEffect, useState } from "react";
import { Apple, Package, Pill, Utensils } from "lucide-react";

export type ImageCategory = "dish" | "fruit_veg" | "packaged" | "supplement";

interface ImageMappingResponse {
  id: string;
  name: string;
  category: ImageCategory;
  brand: string | null;
  imageUrl: string | null;
  imageSource: string | null;
  barcode: string | null;
}

const CLIENT_IMAGE_CACHE = new Map<string, ImageMappingResponse>();

export function inferFoodImageCategory(foodCategory?: string, foodName?: string): ImageCategory {
  const cat = (foodCategory || "").toLowerCase();
  const name = (foodName || "").toLowerCase();
  if (/fruit|vegetable|produce|greens/.test(cat)) return "fruit_veg";
  if (/apple|banana|mango|broccoli|spinach|carrot|tomato|orange|berry|cucumber|avocado|onion|potato/.test(name)) {
    return "fruit_veg";
  }
  if (/packaged|snack|cereal|beverage|dairy|bakery|condiment/.test(cat)) return "packaged";
  return "dish";
}

interface SmartImageProps {
  itemId: string;
  name: string;
  category: ImageCategory;
  initialUrl?: string | null;
  className?: string;
  alt?: string;
}

export const SmartImage: React.FC<SmartImageProps> = ({
  itemId,
  name,
  category,
  initialUrl = null,
  className = "w-full h-full",
  alt,
}) => {
  const cached = CLIENT_IMAGE_CACHE.get(itemId);
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(initialUrl || cached?.imageUrl || null);
  const [resolving, setResolving] = useState<boolean>(!initialUrl && !cached);
  const [imgLoaded, setImgLoaded] = useState<boolean>(false);
  const [imgError, setImgError] = useState<boolean>(false);

  useEffect(() => {
    setImgError(false);
    setImgLoaded(false);

    if (initialUrl) {
      setResolvedUrl(initialUrl);
      setResolving(false);
      return;
    }

    const hit = CLIENT_IMAGE_CACHE.get(itemId);
    if (hit) {
      setResolvedUrl(hit.imageUrl);
      setResolving(false);
      return;
    }

    let cancelled = false;
    setResolving(true);
    const sp = new URLSearchParams({ id: itemId, name, category });
    fetch(`/api/images/resolve?${sp.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: ImageMappingResponse | null) => {
        if (cancelled) return;
        if (data) {
          CLIENT_IMAGE_CACHE.set(itemId, data);
          setResolvedUrl(data.imageUrl);
        } else {
          setResolvedUrl(null);
        }
      })
      .catch(() => {
        if (!cancelled) setResolvedUrl(null);
      })
      .finally(() => {
        if (!cancelled) setResolving(false);
      });

    return () => {
      cancelled = true;
    };
  }, [itemId, name, category, initialUrl]);

  const isProduct = category === "supplement" || category === "packaged";

  const renderPlaceholder = () => {
    const meta =
      category === "supplement"
        ? { Icon: Pill, label: "Supplement", bg: "bg-slate-100 text-slate-500" }
        : category === "packaged"
        ? { Icon: Package, label: "Packaged Food", bg: "bg-slate-100 text-slate-500" }
        : category === "fruit_veg"
        ? { Icon: Apple, label: "Produce", bg: "bg-emerald-50 text-emerald-600" }
        : { Icon: Utensils, label: "Food Dish", bg: "bg-slate-100 text-slate-500" };
    const { Icon, label, bg } = meta;
    return (
      <div className={`w-full h-full ${bg} flex flex-col items-center justify-center gap-1 p-2 text-center`}>
        <Icon className="w-6 h-6 opacity-75" />
        <span className="text-[9px] font-semibold uppercase tracking-wider opacity-75">{label}</span>
      </div>
    );
  };

  if (resolving) {
    return <div className={`${className} bg-slate-200 animate-pulse`} />;
  }

  if (!resolvedUrl || imgError) {
    return renderPlaceholder();
  }

  return (
    <div className={`relative ${className} ${isProduct ? "bg-white" : "bg-slate-100"} overflow-hidden`}>
      {!imgLoaded && <div className="absolute inset-0 bg-slate-200 animate-pulse" />}
      <img
        src={resolvedUrl}
        alt={alt || name}
        loading="lazy"
        onLoad={() => setImgLoaded(true)}
        onError={() => setImgError(true)}
        className={`w-full h-full transition-opacity duration-300 ${
          imgLoaded ? "opacity-100" : "opacity-0"
        } ${isProduct ? "object-contain p-1.5" : "object-cover"}`}
      />
    </div>
  );
};
