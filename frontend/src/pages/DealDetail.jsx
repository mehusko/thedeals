import React, { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import api from "../lib/api";
import TagBadge from "../components/TagBadge";
import { useAuth } from "../contexts/AuthContext";
import { ArrowLeft, Phone, Mail, Calendar, User, Trash2, ShieldAlert, Pencil } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const FALLBACK_IMG =
  "https://images.unsplash.com/photo-1604578762246-41134e37f9cc?crop=entropy&cs=srgb&fm=jpg&w=1200&q=80";

function resolveImage(url) {
  if (!url) return FALLBACK_IMG;
  if (url.startsWith("http")) return url;
  if (url.startsWith("/api/")) return `${BACKEND_URL}${url}`;
  return url;
}

export default function DealDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [deal, setDeal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .get(`/deals/${id}`)
      .then(({ data }) => {
        if (!active) return;
        setDeal(data);
        setActiveImageIdx(0);
      })
      .catch((err) => { if (active && err.response?.status === 404) setNotFound(true); })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [id]);

  const onDelete = async () => {
    try {
      await api.delete(`/deals/${id}`);
      navigate("/my-deals", { replace: true });
    } catch (err) {
      alert("Could not delete deal.");
    }
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-sm overline text-neutral-500">Loading…</div>;
  }
  if (notFound) {
    return (
      <div className="min-h-[60vh] max-w-3xl mx-auto px-6 py-20 text-center">
        <div className="overline text-neutral-400 mb-3">404</div>
        <h2 className="font-display text-3xl font-bold tracking-tight mb-3">Deal not found</h2>
        <p className="text-sm text-neutral-500 mb-6">This deal may have been removed or never existed.</p>
        <Link to="/" className="btn-primary inline-flex px-5 py-2.5 text-sm rounded-sm">Browse deals</Link>
      </div>
    );
  }
  if (!deal) return null;

  const isOwner = user && user !== false && user.id === deal.user_id;
  const createdDate = new Date(deal.created_at).toLocaleString();
  const expiresDate = deal.expires_at ? new Date(deal.expires_at) : null;
  const isExpired = !!deal.is_expired;
  const images = (deal.images && deal.images.length > 0)
    ? deal.images
    : (deal.image_url ? [deal.image_url] : []);
  const safeActiveIdx = Math.min(activeImageIdx, Math.max(0, images.length - 1));

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-7xl mx-auto px-6 lg:px-10 py-8">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-neutral-500 hover:text-black mb-6" data-testid="back-to-browse">
          <ArrowLeft className="w-4 h-4" /> Back to deals
        </Link>

        <div className="grid lg:grid-cols-12 gap-10">
          {/* Image Gallery */}
          <div className="lg:col-span-7">
            <div className="border border-neutral-200 bg-neutral-100 aspect-[4/3] overflow-hidden">
              <img
                src={images.length > 0 ? resolveImage(images[safeActiveIdx]) : FALLBACK_IMG}
                alt={`${deal.title} - photo ${safeActiveIdx + 1}`}
                className="w-full h-full object-cover"
                onError={(e) => (e.currentTarget.src = FALLBACK_IMG)}
                data-testid="deal-detail-image"
              />
            </div>
            {images.length > 1 && (
              <div className="mt-3 grid grid-cols-5 sm:grid-cols-6 gap-2" data-testid="deal-detail-thumbnails">
                {images.map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    className={`relative aspect-square overflow-hidden border-2 transition-all ${
                      idx === safeActiveIdx ? "border-black" : "border-neutral-200 hover:border-neutral-400"
                    }`}
                    data-testid={`thumb-${idx}`}
                  >
                    <img
                      src={resolveImage(url)}
                      alt={`Thumbnail ${idx + 1}`}
                      className="w-full h-full object-cover"
                      onError={(e) => (e.currentTarget.src = FALLBACK_IMG)}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info */}
          <div className="lg:col-span-5">
            <div className="flex flex-wrap gap-2 mb-4" data-testid="deal-detail-tags">
              {isExpired && (
                <span className="tag-badge tag-emergency" data-testid="expired-badge">Expired</span>
              )}
              {deal.tags?.map((t) => <TagBadge key={t} tag={t} />)}
            </div>

            <div className="overline text-neutral-500 mb-2" data-testid="deal-detail-category">{deal.category}</div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight" data-testid="deal-detail-title">
              {deal.title}
            </h1>

            {deal.price != null && (
              <div className="mt-6 pb-6 border-b border-neutral-200">
                <div className="overline text-neutral-500 mb-1">Price</div>
                <div className="font-display text-4xl font-bold tracking-tight" data-testid="deal-detail-price">
                  ${Number(deal.price).toLocaleString()}
                </div>
              </div>
            )}

            <div className="mt-6">
              <div className="overline text-neutral-500 mb-2">Description</div>
              <p className="text-sm text-neutral-700 leading-relaxed whitespace-pre-wrap" data-testid="deal-detail-description">
                {deal.description}
              </p>
            </div>

            <div className="mt-8 border border-black p-5 lg:p-6 bg-neutral-50">
              <div className="overline text-neutral-500 mb-3">Contact seller</div>
              <div className="space-y-3" data-testid="deal-detail-contact">
                <div className="flex items-center gap-3 text-sm">
                  <User className="w-4 h-4 text-neutral-400" />
                  <span className="font-medium">{deal.user_name}</span>
                </div>
                {deal.contact_phone && (
                  <a
                    href={`tel:${deal.contact_phone}`}
                    className="flex items-center gap-3 text-sm hover:text-black text-neutral-700"
                    data-testid="deal-contact-phone"
                  >
                    <Phone className="w-4 h-4 text-neutral-400" />
                    <span className="font-medium">{deal.contact_phone}</span>
                  </a>
                )}
                {deal.contact_email && (
                  <a
                    href={`mailto:${deal.contact_email}?subject=Interested in: ${encodeURIComponent(deal.title)}`}
                    className="flex items-center gap-3 text-sm hover:text-black text-neutral-700"
                    data-testid="deal-contact-email"
                  >
                    <Mail className="w-4 h-4 text-neutral-400" />
                    <span className="font-medium">{deal.contact_email}</span>
                  </a>
                )}
              </div>

              {deal.contact_phone && (
                <a
                  href={`tel:${deal.contact_phone}`}
                  className="btn-primary w-full mt-5 py-3 text-sm rounded-sm inline-flex items-center justify-center gap-2"
                  data-testid="call-seller-btn"
                >
                  <Phone className="w-4 h-4" /> Call seller
                </a>
              )}
            </div>

            <div className="mt-6 flex flex-col gap-1.5 text-xs text-neutral-500">
              <div className="flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5" />
                Posted {createdDate}
              </div>
              {expiresDate && (
                <div
                  className={`flex items-center gap-2 ${isExpired ? "text-[#FF3B30] font-medium" : ""}`}
                  data-testid="deal-detail-expiry"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  {isExpired ? "Expired" : "Expires"} {expiresDate.toLocaleString()}
                </div>
              )}
            </div>

            {isOwner && (
              <div className="mt-8 pt-6 border-t border-neutral-200">
                {!confirmingDelete ? (
                  <div className="flex flex-wrap items-center gap-4">
                    <Link
                      to={`/edit/${deal.id}`}
                      className="text-sm text-black hover:underline inline-flex items-center gap-2 font-medium"
                      data-testid="edit-deal-btn"
                    >
                      <Pencil className="w-4 h-4" /> Edit this deal
                    </Link>
                    <span className="text-neutral-300">·</span>
                    <button
                      onClick={() => setConfirmingDelete(true)}
                      className="text-sm text-[#FF3B30] hover:underline inline-flex items-center gap-2"
                      data-testid="delete-deal-btn"
                    >
                      <Trash2 className="w-4 h-4" /> Delete this deal
                    </button>
                  </div>
                ) : (
                  <div className="border border-[#FF3B30] bg-[#FF3B30]/5 p-4">
                    <div className="flex items-start gap-2 text-sm text-[#FF3B30] mb-3">
                      <ShieldAlert className="w-4 h-4 mt-0.5" />
                      Are you sure? This cannot be undone.
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={onDelete}
                        className="px-3 py-1.5 text-xs font-semibold bg-[#FF3B30] text-white"
                        data-testid="confirm-delete-btn"
                      >
                        Yes, delete
                      </button>
                      <button
                        onClick={() => setConfirmingDelete(false)}
                        className="px-3 py-1.5 text-xs font-semibold border border-neutral-300"
                        data-testid="cancel-delete-btn"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
