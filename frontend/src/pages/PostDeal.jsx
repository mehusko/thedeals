import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api, { formatApiErrorDetail, API } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";
import TagBadge from "../components/TagBadge";
import { ArrowRight, DollarSign, Upload, X, Loader2, Calendar } from "lucide-react";

const TAGS = ["HOT", "URGENT", "EMERGENCY", "EXCHANGE", "OFFER"];
const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const FALLBACK_MAX_IMAGES = 8;
const FALLBACK_MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const BYTES_PER_MB = 1024 * 1024;

function resolveImageUrl(url) {
  if (!url) return "";
  if (url.startsWith("http")) return url;
  if (url.startsWith("/api/")) return `${BACKEND_URL}${url}`;
  return url;
}

export default function PostDeal({ mode = "create" }) {
  const navigate = useNavigate();
  const { id: editId } = useParams();
  const { user } = useAuth();
  const fileInputRef = useRef(null);
  const isEdit = mode === "edit";
  const [meta, setMeta] = useState({ categories: [] });
  const [form, setForm] = useState({
    title: "",
    description: "",
    price: "",
    contact_phone: "",
    contact_email: "",
    images: [],
    category: "",
    tags: [],
    expires_at: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(isEdit);

  useEffect(() => {
    api.get("/meta/categories").then(({ data }) => {
      setMeta(data);
      setForm((f) => ({ ...f, category: f.category || data.categories[0] || "" }));
    });
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    let active = true;
    api
      .get(`/deals/${editId}`)
      .then(({ data }) => {
        if (!active) return;
        // Convert ISO datetime to YYYY-MM-DDTHH:mm for datetime-local input
        let expiresLocal = "";
        if (data.expires_at) {
          const d = new Date(data.expires_at);
          if (!Number.isNaN(d.getTime())) {
            const pad = (n) => String(n).padStart(2, "0");
            expiresLocal = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
          }
        }
        setForm({
          title: data.title || "",
          description: data.description || "",
          price: data.price ?? "",
          contact_phone: data.contact_phone || "",
          contact_email: data.contact_email || "",
          images: data.images && data.images.length > 0
            ? data.images
            : (data.image_url ? [data.image_url] : []),
          category: data.category || "",
          tags: data.tags || [],
          expires_at: expiresLocal,
        });
      })
      .catch(() => setError("Could not load deal"))
      .finally(() => active && setBootstrapping(false));
    return () => { active = false; };
  }, [editId, isEdit]);

  useEffect(() => {
    if (!isEdit && user && user !== false) {
      setForm((f) => ({
        ...f,
        contact_phone: f.contact_phone || user.phone || "",
        contact_email: f.contact_email || user.email || "",
      }));
    }
  }, [user, isEdit]);

  const toggleTag = (t) => {
    setForm((f) => ({
      ...f,
      tags: f.tags.includes(t) ? f.tags.filter((x) => x !== t) : [...f.tags, t],
    }));
  };

  const MAX_IMAGES = meta.max_images_per_deal || FALLBACK_MAX_IMAGES;
  const MAX_UPLOAD_BYTES = meta.max_upload_bytes || FALLBACK_MAX_UPLOAD_BYTES;
  const MAX_UPLOAD_MB = Math.floor(MAX_UPLOAD_BYTES / BYTES_PER_MB);

  const onFileChange = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const remaining = MAX_IMAGES - form.images.length;
    if (remaining <= 0) {
      setError(`You can upload up to ${MAX_IMAGES} images.`);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    const toUpload = files.slice(0, remaining);
    setError("");
    setUploading(true);
    const newUrls = [];
    try {
      for (const file of toUpload) {
        if (file.size > MAX_UPLOAD_BYTES) {
          setError(`"${file.name}" is too large (max ${MAX_UPLOAD_MB}MB).`);
          continue;
        }
        const fd = new FormData();
        fd.append("file", file);
        const { data } = await api.post("/upload", fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        newUrls.push(data.url);
      }
      if (newUrls.length > 0) {
        setForm((f) => ({ ...f, images: [...f.images, ...newUrls] }));
      }
    } catch (err) {
      setError(formatApiErrorDetail(err.response?.data?.detail) || "Upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const removeImage = (idx) =>
    setForm((f) => ({ ...f, images: f.images.filter((_, i) => i !== idx) }));

  const makeCover = (idx) =>
    setForm((f) => {
      if (idx === 0) return f;
      const arr = [...f.images];
      const [moved] = arr.splice(idx, 1);
      arr.unshift(moved);
      return { ...f, images: arr };
    });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        price: form.price === "" || form.price === null ? null : Number(form.price),
        contact_phone: form.contact_phone.trim() || null,
        contact_email: form.contact_email.trim() || null,
        images: form.images,
        image_url: form.images[0] || null,
        category: form.category,
        tags: form.tags,
        expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
      };
      const { data } = isEdit
        ? await api.put(`/deals/${editId}`, payload)
        : await api.post("/deals", payload);
      navigate(`/deal/${data.id}`, { replace: true });
    } catch (err) {
      setError(formatApiErrorDetail(err.response?.data?.detail) || err.message);
    } finally {
      setLoading(false);
    }
  };

  if (bootstrapping) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center overline text-neutral-500">
        Loading…
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-neutral-50">
      <div className="max-w-5xl mx-auto px-6 lg:px-10 py-12">
        <div className="mb-10">
          <div className="overline text-neutral-500 mb-3">{isEdit ? "Edit listing" : "New listing"}</div>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight">
            {isEdit ? "Update your deal." : "Post your deal."}
          </h1>
          <p className="text-sm text-neutral-500 mt-3 max-w-xl">
            {isEdit
              ? "Make changes to your listing. Buyers will see the updated info immediately."
              : "Share details about what you're selling, exchanging, or offering. Buyers will see your contact info."}
          </p>
        </div>

        <form onSubmit={onSubmit} className="grid lg:grid-cols-3 gap-6" data-testid="post-deal-form">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white border border-neutral-200 p-6 lg:p-8">
              <div className="overline text-neutral-500 mb-4">Basics</div>
              <div className="space-y-5">
                <div>
                  <label className="text-sm font-medium block mb-1.5">Title*</label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full px-3 py-3 border border-neutral-300 focus:border-black outline-none text-sm bg-white"
                    placeholder="iPhone 15 Pro - mint condition"
                    data-testid="deal-title-input"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1.5">Description*</label>
                  <textarea
                    required
                    rows={5}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full px-3 py-3 border border-neutral-300 focus:border-black outline-none text-sm bg-white resize-none"
                    placeholder="Describe the deal, condition, what you're looking for, etc."
                    data-testid="deal-description-input"
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-5">
                  <div>
                    <label className="text-sm font-medium block mb-1.5">Price (optional)</label>
                    <div className="flex items-center border border-neutral-300 focus-within:border-black bg-white">
                      <DollarSign className="w-4 h-4 ml-3 text-neutral-400" />
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.price}
                        onChange={(e) => setForm({ ...form, price: e.target.value })}
                        className="flex-1 px-3 py-3 outline-none text-sm"
                        placeholder="0.00"
                        data-testid="deal-price-input"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium block mb-1.5">Category*</label>
                    <select
                      required
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className="w-full px-3 py-3 border border-neutral-300 focus:border-black outline-none text-sm bg-white"
                      data-testid="deal-category-select"
                    >
                      {meta.categories.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium block mb-1.5">
                    Expiry date <span className="text-neutral-400 font-normal">(optional — auto-hide after this time)</span>
                  </label>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 flex items-center border border-neutral-300 focus-within:border-black bg-white">
                      <Calendar className="w-4 h-4 ml-3 text-neutral-400" />
                      <input
                        type="datetime-local"
                        value={form.expires_at}
                        min={new Date().toISOString().slice(0, 16)}
                        onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
                        className="flex-1 px-3 py-3 outline-none text-sm bg-transparent"
                        data-testid="deal-expiry-input"
                      />
                    </div>
                    {form.expires_at && (
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, expires_at: "" })}
                        className="text-xs text-neutral-500 hover:text-black px-2"
                        data-testid="clear-expiry-btn"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2" data-testid="expiry-quick-options">
                    {[
                      { label: "+1 day", days: 1 },
                      { label: "+3 days", days: 3 },
                      { label: "+7 days", days: 7 },
                      { label: "+30 days", days: 30 },
                    ].map((opt) => (
                      <button
                        type="button"
                        key={opt.label}
                        onClick={() => {
                          const d = new Date();
                          d.setDate(d.getDate() + opt.days);
                          const pad = (n) => String(n).padStart(2, "0");
                          setForm({
                            ...form,
                            expires_at: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`,
                          });
                        }}
                        className="px-3 py-1 text-xs font-semibold border border-neutral-300 hover:border-black hover:bg-black hover:text-white transition-colors"
                        data-testid={`expiry-quick-${opt.days}d`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white border border-neutral-200 p-6 lg:p-8">
              <div className="flex items-baseline justify-between mb-4">
                <div className="overline text-neutral-500">Photos</div>
                <span className="text-xs text-neutral-400">{form.images.length}/{MAX_IMAGES}</span>
              </div>

              {form.images.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4" data-testid="image-gallery">
                  {form.images.map((url, idx) => {
                    const src = resolveImageUrl(url);
                    const isCover = idx === 0;
                    return (
                      <div
                        key={`${url}-${idx}`}
                        className={`relative aspect-square bg-neutral-100 border ${isCover ? "border-black" : "border-neutral-200"} overflow-hidden group`}
                        data-testid={`gallery-image-${idx}`}
                      >
                        <img src={src} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                        {isCover && (
                          <div className="absolute top-2 left-2 bg-black text-white px-2 py-0.5 text-[10px] font-bold tracking-wider">
                            COVER
                          </div>
                        )}
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1">
                          {!isCover && (
                            <button
                              type="button"
                              onClick={() => makeCover(idx)}
                              className="bg-white text-black px-2.5 py-1 text-[10px] font-bold tracking-wider hover:bg-[#FFCC00]"
                              data-testid={`make-cover-${idx}`}
                            >
                              MAKE COVER
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => removeImage(idx)}
                            className="bg-[#FF3B30] text-white px-2.5 py-1 text-[10px] font-bold tracking-wider hover:bg-black inline-flex items-center gap-1"
                            data-testid={`remove-image-${idx}`}
                          >
                            <X className="w-3 h-3" /> REMOVE
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {form.images.length < MAX_IMAGES && (
                <label
                  htmlFor="deal-image-upload"
                  className={`flex flex-col items-center justify-center gap-3 ${form.images.length > 0 ? "py-8" : "aspect-[16/9]"} border-2 border-dashed border-neutral-300 bg-neutral-50 hover:border-black hover:bg-white cursor-pointer transition-colors ${uploading ? 'pointer-events-none opacity-60' : ''}`}
                  data-testid="image-upload-zone"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="w-6 h-6 text-neutral-500 animate-spin" />
                      <span className="overline text-neutral-500">Uploading…</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-6 h-6 text-neutral-500" />
                      <span className="text-sm font-medium text-black">
                        {form.images.length === 0 ? "Click to upload images" : "Add more images"}
                      </span>
                      <span className="text-xs text-neutral-500">JPG, PNG, GIF, or WEBP · up to {MAX_IMAGES} photos · max {MAX_UPLOAD_MB}MB each</span>
                    </>
                  )}
                </label>
              )}

              <input
                ref={fileInputRef}
                id="deal-image-upload"
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                multiple
                onChange={onFileChange}
                className="hidden"
                data-testid="deal-image-input"
              />

              <p className="text-xs text-neutral-500 mt-3">
                The first image is the cover (shown on the home page). Hover any image to remove it or make it the cover.
              </p>
            </div>

            <div className="bg-white border border-neutral-200 p-6 lg:p-8">
              <div className="overline text-neutral-500 mb-4">Contact</div>
              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <label className="text-sm font-medium block mb-1.5">Phone</label>
                  <input
                    value={form.contact_phone}
                    onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                    className="w-full px-3 py-3 border border-neutral-300 focus:border-black outline-none text-sm bg-white"
                    placeholder="+1 555 000 1234"
                    data-testid="deal-phone-input"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1.5">Email</label>
                  <input
                    type="email"
                    value={form.contact_email}
                    onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
                    className="w-full px-3 py-3 border border-neutral-300 focus:border-black outline-none text-sm bg-white"
                    placeholder="you@example.com"
                    data-testid="deal-email-input"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-1 space-y-6">
            <div className="bg-white border border-neutral-200 p-6 lg:p-8 lg:sticky lg:top-24">
              <div className="overline text-neutral-500 mb-4">Tags</div>
              <p className="text-xs text-neutral-500 mb-4">Pick what fits. Tags make deals stand out.</p>
              <div className="flex flex-wrap gap-2" data-testid="deal-tags-picker">
                {TAGS.map((t) => {
                  const active = form.tags.includes(t);
                  return (
                    <button
                      type="button"
                      key={t}
                      onClick={() => toggleTag(t)}
                      className={`px-3 py-1.5 text-xs font-bold tracking-wider border transition-all ${
                        active ? "bg-black text-white border-black" : "bg-white text-neutral-600 border-neutral-300 hover:border-black"
                      }`}
                      data-testid={`tag-toggle-${t.toLowerCase()}`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>

              {form.tags.length > 0 && (
                <div className="mt-5 pt-5 border-t border-neutral-200">
                  <div className="overline text-neutral-500 mb-3">Preview</div>
                  <div className="flex flex-wrap gap-2">
                    {form.tags.map((t) => <TagBadge key={t} tag={t} />)}
                  </div>
                </div>
              )}

              {error && (
                <div className="mt-5 border border-[#FF3B30] bg-[#FF3B30]/5 px-3 py-2 text-sm text-[#FF3B30]" data-testid="post-error">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || uploading}
                className="btn-primary w-full mt-6 py-3 text-sm rounded-sm flex items-center justify-center gap-2 disabled:opacity-60"
                data-testid="post-deal-submit-btn"
              >
                {loading ? (isEdit ? "Saving…" : "Posting…") : (isEdit ? "Save changes" : "Post deal")}
                <ArrowRight className="w-4 h-4" />
              </button>
              {isEdit && (
                <button
                  type="button"
                  onClick={() => navigate(`/deal/${editId}`)}
                  className="w-full mt-3 py-2.5 text-sm text-neutral-500 hover:text-black transition-colors"
                  data-testid="cancel-edit-btn"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
