import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Images } from "lucide-react";
import TagBadge from "./TagBadge";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const FALLBACK_IMG =
  "https://images.unsplash.com/photo-1604578762246-41134e37f9cc?crop=entropy&cs=srgb&fm=jpg&w=800&q=80";

const MS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const DAYS_BEFORE_DATE_FALLBACK = 30;

function resolveImage(url) {
  if (!url) return FALLBACK_IMG;
  if (url.startsWith("http")) return url;
  if (url.startsWith("/api/")) return `${BACKEND_URL}${url}`;
  return url;
}

const formatRelative = (dateStr) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  const min = Math.floor((Date.now() - d.getTime()) / MS_PER_MINUTE);
  if (min < 1) return "just now";
  if (min < MINUTES_PER_HOUR) return `${min}m ago`;
  const hr = Math.floor(min / MINUTES_PER_HOUR);
  if (hr < HOURS_PER_DAY) return `${hr}h ago`;
  const day = Math.floor(hr / HOURS_PER_DAY);
  if (day < DAYS_BEFORE_DATE_FALLBACK) return `${day}d ago`;
  return d.toLocaleDateString();
};

const DealCard = ({ deal, featured = false }) => {
  const hasImage = !!deal.image_url;
  const isUrgent = deal.tags?.includes("URGENT") || deal.tags?.includes("EMERGENCY");
  const isExpired = !!deal.is_expired;
  const imageCount = deal.images?.length || (deal.image_url ? 1 : 0);

  return (
    <Link
      to={`/deal/${deal.id}`}
      className={`deal-card-hover group block bg-white border border-neutral-200 overflow-hidden relative ${
        featured ? "md:col-span-2" : ""
      } ${isExpired ? "opacity-75" : ""}`}
      data-testid={`deal-card-${deal.id}`}
    >
      <div className="aspect-[4/3] bg-neutral-100 overflow-hidden relative">
        <img
          src={hasImage ? resolveImage(deal.image_url) : FALLBACK_IMG}
          alt={deal.title}
          className={`w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500 ${isExpired ? "grayscale" : ""}`}
          onError={(e) => { 
            if (e.currentTarget.src !== FALLBACK_IMG) e.currentTarget.src = FALLBACK_IMG;
          }}
        />
        {isExpired && (
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center" data-testid={`expired-overlay-${deal.id}`}>
            <span className="tag-badge tag-emergency">Expired</span>
          </div>
        )}
        {imageCount > 1 && !isExpired && (
          <div className="absolute top-3 right-3 bg-black/80 text-white px-2 py-1 text-[10px] font-bold tracking-wider inline-flex items-center gap-1" data-testid={`image-count-${deal.id}`}>
            <Images className="w-3 h-3" strokeWidth={2.5} />
            {imageCount}
          </div>
        )}
        {deal.tags?.length > 0 && (
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            {deal.tags.slice(0, 2).map((t) => (
              <TagBadge key={t} tag={t} />
            ))}
          </div>
        )}
        {isUrgent && (
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#FF3B30] animate-pulse" />
        )}
      </div>

      <div className="p-5">
        <div className="flex items-center justify-between mb-2">
          <span className="overline text-neutral-500" data-testid={`deal-category-${deal.id}`}>
            {deal.category}
          </span>
          <span className="text-xs text-neutral-400 font-medium">{formatRelative(deal.created_at)}</span>
        </div>

        <h3 className="font-display text-lg font-bold tracking-tight leading-snug text-black line-clamp-2 mb-2">
          {deal.title}
        </h3>

        <p className="text-sm text-neutral-600 line-clamp-2 mb-4 leading-relaxed">
          {deal.description}
        </p>

        <div className="flex items-end justify-between pt-3 border-t border-neutral-100">
          <div>
            {deal.price != null ? (
              <>
                <div className="overline text-neutral-400 mb-0.5">Price</div>
                <div className="font-display text-xl font-bold tracking-tight">
                  ${Number(deal.price).toLocaleString()}
                </div>
              </>
            ) : (
              <>
                <div className="overline text-neutral-400 mb-0.5">Type</div>
                <div className="font-display text-sm font-bold tracking-tight">Contact for details</div>
              </>
            )}
            <div className="text-xs text-neutral-500 mt-1">by {deal.user_name}</div>
          </div>
          <div className="flex items-center gap-1 text-sm font-medium text-black opacity-0 group-hover:opacity-100 transition-opacity">
            View <ArrowUpRight className="w-4 h-4" />
          </div>
        </div>
      </div>
    </Link>
  );
};

export default DealCard;
