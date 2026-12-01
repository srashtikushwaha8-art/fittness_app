import React, { useState } from "react";
import { FlaskConical, Pill, ShieldAlert } from "lucide-react";
import { GlassCard } from "./GlassCard";
import { SupplementRecord } from "../services/api";

interface SupplementCardProps {
  supplement: SupplementRecord;
  onSelect: (supplement: SupplementRecord) => void;
}

const CATEGORY_COLORS: Record<string, string> = {
  Protein: "from-blue-50 to-indigo-50 text-blue-700",
  "Amino acids": "from-emerald-50 to-teal-50 text-emerald-700",
  Vitamins: "from-amber-50 to-orange-50 text-amber-700",
  Minerals: "from-cyan-50 to-sky-50 text-cyan-700",
  "Herbs and botanicals": "from-lime-50 to-emerald-50 text-lime-700",
  "Performance and recovery": "from-violet-50 to-purple-50 text-violet-700",
};

export const SupplementFallbackVisual: React.FC<{ category: string; form: string }> = ({
  category,
  form,
}) => {
  const theme = CATEGORY_COLORS[category] || "from-slate-50 to-slate-100 text-slate-700";
  return (
    <div
      className={`w-full h-full bg-gradient-to-br ${theme} flex flex-col items-center justify-center gap-1 p-2 text-center`}
    >
      <Pill className="w-7 h-7 opacity-75" />
      <span className="text-[9px] font-bold uppercase tracking-wider opacity-80 line-clamp-1">
        {form}
      </span>
    </div>
  );
};

export const SupplementCard: React.FC<SupplementCardProps> = ({ supplement, onSelect }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const imageSrc = supplement.image_url || `/api/supplements/${encodeURIComponent(supplement.id)}/image`;
  const showImage = !imgFailed;

  return (
    <button
      type="button"
      onClick={() => onSelect(supplement)}
      className="text-left w-full h-full"
    >
      <GlassCard className="p-3 h-full flex flex-col justify-between hover:border-blue-300 transition-all">
        <div>
          <div className="relative h-24 rounded-xl overflow-hidden border border-slate-200/80 mb-2.5">
            {showImage ? (
              <img
                src={imageSrc}
                alt={supplement.display_name}
                loading="lazy"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <SupplementFallbackVisual
                category={supplement.category}
                form={supplement.catalogue_form}
              />
            )}
            <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-white/90 border border-slate-200 text-[9px] font-bold text-slate-700">
              {supplement.id}
            </span>
          </div>

          <span className="text-[9px] text-blue-600 uppercase tracking-wider font-bold line-clamp-1">
            {supplement.category}
          </span>
          <h3 className="text-xs font-bold text-slate-900 mt-0.5 line-clamp-2 leading-snug">
            {supplement.display_name}
          </h3>
          <p className="text-[10px] text-slate-500 mt-1 line-clamp-1 flex items-center gap-1">
            <FlaskConical className="w-2.5 h-2.5 shrink-0" />
            <span className="truncate">{supplement.ingredient_or_type}</span>
          </p>
        </div>

        <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px]">
          <span className="font-semibold text-slate-600">{supplement.catalogue_form}</span>
          <span className="inline-flex items-center gap-0.5 text-emerald-700 font-semibold">
            <ShieldAlert className="w-2.5 h-2.5" />
            Details →
          </span>
        </div>
      </GlassCard>
    </button>
  );
};
