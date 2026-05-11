import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { formatApiErrorDetail } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";
import TagBadge from "../components/TagBadge";
import { ImagePlus, ArrowRight, DollarSign } from "lucide-react";

const TAGS = ["HOT", "URGENT", "EMERGENCY", "EXCHANGE", "OFFER"];

export default function PostDeal() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [meta, setMeta] = useState({ categories: [] });
  const [form, setForm] = useState({
    title: "",
    description: "",
    price: "",
    contact_phone: "",
    contact_email: "",
    image_url: "",
    category: "",
    tags: [],
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get("/meta/categories").then(({ data }) => {
      setMeta(data);
      setForm((f) => ({ ...f, category: data.categories[0] || "" }));
    });
  }, []);

  useEffect(() => {
    if (user && user !== false) {
      setForm((f) => ({
        ...f,
        contact_phone: f.contact_phone || user.phone || "",
        contact_email: f.contact_email || user.email || "",
      }));
    }
  }, [user]);

  const toggleTag = (t) => {
    setForm((f) => ({
      ...f,
      tags: f.tags.includes(t) ? f.tags.filter((x) => x !== t) : [...f.tags, t],
    }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        price: form.price ? Number(form.price) : null,
        contact_phone: form.contact_phone.trim() || null,
        contact_email: form.contact_email.trim() || null,
        image_url: form.image_url.trim() || null,
        category: form.category,
        tags: form.tags,
      };
      const { data } = await api.post("/deals", payload);
      navigate(`/deal/${data.id}`, { replace: true });
    } catch (err) {
      setError(formatApiErrorDetail(err.response?.data?.detail) || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-neutral-50">
      <div className="max-w-5xl mx-auto px-6 lg:px-10 py-12">
        <div className="mb-10">
          <div className="overline text-neutral-500 mb-3">New listing</div>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight">Post your deal.</h1>
          <p className="text-sm text-neutral-500 mt-3 max-w-xl">
            Share details about what you're selling, exchanging, or offering. Buyers will see your contact info.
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
              </div>
            </div>

            <div className="bg-white border border-neutral-200 p-6 lg:p-8">
              <div className="overline text-neutral-500 mb-4">Image</div>
              <div>
                <label className="text-sm font-medium block mb-1.5">Image URL (optional)</label>
                <div className="flex items-center border border-neutral-300 focus-within:border-black bg-white">
                  <ImagePlus className="w-4 h-4 ml-3 text-neutral-400" />
                  <input
                    type="url"
                    value={form.image_url}
                    onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                    className="flex-1 px-3 py-3 outline-none text-sm"
                    placeholder="https://example.com/photo.jpg"
                    data-testid="deal-image-input"
                  />
                </div>
                {form.image_url && (
                  <div className="mt-3 aspect-[16/9] bg-neutral-100 border border-neutral-200 overflow-hidden">
                    <img
                      src={form.image_url}
                      alt="Preview"
                      className="w-full h-full object-cover"
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  </div>
                )}
              </div>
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
                disabled={loading}
                className="btn-primary w-full mt-6 py-3 text-sm rounded-sm flex items-center justify-center gap-2 disabled:opacity-60"
                data-testid="post-deal-submit-btn"
              >
                {loading ? "Posting…" : "Post deal"} <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
