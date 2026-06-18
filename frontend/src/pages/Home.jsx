import React, { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import api from "../lib/api";
import DealCard from "../components/DealCard";
import { Search, SlidersHorizontal, ArrowRight, Flame, Zap, Repeat, AlertOctagon } from "lucide-react";

const HERO_IMG = "https://images.unsplash.com/photo-1755236402930-d88517a84c49?crop=entropy&cs=srgb&fm=jpg&w=1600&q=80";

const QUICK_TAGS = [
  { key: "URGENT", label: "Urgent", Icon: Zap, color: "#FF3B30" },
  { key: "HOT", label: "Hot Deals", Icon: Flame, color: "#FFCC00" },
  { key: "EMERGENCY", label: "Emergency", Icon: AlertOctagon, color: "#0A0A0A" },
  { key: "EXCHANGE", label: "Exchange", Icon: Repeat, color: "#34C759" },
];

export default function Home() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [deals, setDeals] = useState([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [skip, setSkip] = useState(0);
  const [meta, setMeta] = useState({ categories: [], tags: [] });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [search, setSearch] = useState(searchParams.get("q") || "");
  const PAGE_SIZE = 12;

  const activeTag = searchParams.get("tag") || "All";
  const activeCategory = searchParams.get("category") || "All";
  const q = searchParams.get("q") || "";

  useEffect(() => {
    api.get("/meta/categories").then(({ data }) => setMeta(data)).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setSkip(0);
    const params = { skip: 0, limit: PAGE_SIZE };
    if (activeTag !== "All") params.tag = activeTag;
    if (activeCategory !== "All") params.category = activeCategory;
    if (q) params.q = q;
    api
      .get("/deals", { params })
      .then(({ data }) => {
        if (!active) return;
        setDeals(data.items || []);
        setTotal(data.total || 0);
        setHasMore(data.has_more || false);
      })
      .catch(() => {
        if (!active) return;
        setDeals([]);
        setTotal(0);
        setHasMore(false);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [activeTag, activeCategory, q]);

  const loadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    const nextSkip = skip + PAGE_SIZE;
    const params = { skip: nextSkip, limit: PAGE_SIZE };
    if (activeTag !== "All") params.tag = activeTag;
    if (activeCategory !== "All") params.category = activeCategory;
    if (q) params.q = q;
    try {
      const { data } = await api.get("/deals", { params });
      setDeals((prev) => [...prev, ...(data.items || [])]);
      setTotal(data.total || 0);
      setHasMore(data.has_more || false);
      setSkip(nextSkip);
    } finally {
      setLoadingMore(false);
    }
  };

  // Urgent count loaded separately so it's accurate across all pages
  const [urgentCount, setUrgentCount] = useState(0);
  useEffect(() => {
    api.get("/deals", { params: { tag: "URGENT", limit: 1 } })
      .then(({ data }) => setUrgentCount(data.total || 0))
      .catch(() => {});
  }, [total]);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === "All") next.delete(key);
    else next.set(key, value);
    setSearchParams(next);
  };

  const onSearch = (e) => {
    e.preventDefault();
    updateParam("q", search.trim());
  };

  return (
    <div className="min-h-screen bg-white">
      {/* HERO */}
      <section className="relative border-b border-neutral-200 hero-grain">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-16 lg:py-24 grid lg:grid-cols-12 gap-12 items-end">
          <div className="lg:col-span-7 fade-up">
            <div className="overline text-neutral-500 mb-4">A marketplace for real people</div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.02] text-black">
              Where great deals
              <br />
              <span className="relative">
                find their people.
                <span className="absolute -bottom-2 left-0 h-1 w-full bg-[#FFCC00]" />
              </span>
            </h1>
            <p className="mt-6 text-base sm:text-lg text-neutral-600 max-w-xl leading-relaxed">
              Post land, real estate, guest houses, hot deals, urgent sales, and exchanges.
              Browse what your community is offering — and connect directly.
            </p>

            <form onSubmit={onSearch} className="mt-8 flex items-stretch max-w-xl border border-black bg-white" data-testid="hero-search-form">
              <div className="flex items-center pl-4 text-neutral-400">
                <Search className="w-4 h-4" />
              </div>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search deals, brands, products…"
                className="flex-1 px-3 py-3 text-sm outline-none bg-transparent"
                data-testid="hero-search-input"
              />
              <button
                type="submit"
                className="btn-primary px-6 text-sm font-semibold tracking-wide"
                data-testid="hero-search-submit"
              >
                Search
              </button>
            </form>

            <div className="mt-6 flex flex-wrap gap-2" data-testid="quick-tag-filters">
              {QUICK_TAGS.map(({ key, label, Icon, color }) => {
                const active = activeTag === key;
                return (
                  <button
                    key={key}
                    onClick={() => updateParam("tag", active ? "All" : key)}
                    className={`group flex items-center gap-2 px-3 py-1.5 text-xs font-semibold tracking-wide border transition-colors ${
                      active
                        ? "bg-black text-white border-black"
                        : "bg-white text-black border-neutral-300 hover:border-black"
                    }`}
                    data-testid={`quick-tag-${key.toLowerCase()}`}
                  >
                    <Icon className="w-3.5 h-3.5" style={{ color: active ? "#fff" : color }} />
                    {label}
                  </button>
                );
              })}
              {(activeTag !== "All" || activeCategory !== "All" || q) && (
                <button
                  onClick={() => setSearchParams({})}
                  className="px-3 py-1.5 text-xs font-semibold tracking-wide text-neutral-500 underline underline-offset-4 hover:text-black"
                  data-testid="clear-filters-btn"
                >
                  Clear filters
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 fade-up" style={{ animationDelay: "120ms" }}>
            <div className="relative aspect-[4/5] overflow-hidden border border-neutral-200 bg-neutral-100">
              <img src={HERO_IMG} alt="Marketplace" className="w-full h-full object-cover" />
              <div className="absolute top-4 left-4 bg-white px-3 py-2">
                <div className="overline text-neutral-500">Live now</div>
                <div className="font-display font-bold text-2xl tracking-tight">{total}</div>
                <div className="text-xs text-neutral-600">Active deals</div>
              </div>
              <div className="absolute bottom-4 right-4 bg-[#FF3B30] text-white px-3 py-2">
                <div className="overline text-white/80">Urgent now</div>
                <div className="font-display font-bold text-2xl tracking-tight">{urgentCount}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CATEGORY STRIP */}
      <section className="border-b border-neutral-200 bg-neutral-50">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-5 flex items-center gap-4 overflow-x-auto" data-testid="category-strip">
          <span className="overline text-neutral-500 shrink-0">
            <SlidersHorizontal className="w-3.5 h-3.5 inline-block mr-1.5 -mt-0.5" />
            Categories
          </span>
          <button
            onClick={() => updateParam("category", "All")}
            className={`text-sm font-medium whitespace-nowrap transition-colors ${
              activeCategory === "All" ? "text-black underline underline-offset-4" : "text-neutral-500 hover:text-black"
            }`}
            data-testid="category-all"
          >
            All
          </button>
          {meta.categories.map((cat) => (
            <button
              key={cat}
              onClick={() => updateParam("category", cat)}
              className={`text-sm font-medium whitespace-nowrap transition-colors ${
                activeCategory === cat ? "text-black underline underline-offset-4" : "text-neutral-500 hover:text-black"
              }`}
              data-testid={`category-${cat.toLowerCase().replace(/\s+/g, "-")}`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* DEALS GRID */}
      <section className="max-w-7xl mx-auto px-6 lg:px-10 py-12 lg:py-16">
        <div className="flex items-end justify-between mb-8">
          <div>
            <div className="overline text-neutral-500 mb-2">Live deals</div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {activeTag !== "All" ? `${activeTag} deals` : activeCategory !== "All" ? activeCategory : "All active deals"}
              <span className="text-neutral-400 ml-3 text-xl">({total})</span>
            </h2>
          </div>
          <Link
            to="/post"
            className="btn-outline hidden sm:inline-flex items-center gap-2 px-4 py-2 text-sm rounded-sm"
            data-testid="cta-post-deal"
          >
            Post your deal <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="deals-loading">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="border border-neutral-200 animate-pulse">
                <div className="aspect-[4/3] bg-neutral-100" />
                <div className="p-5 space-y-3">
                  <div className="h-3 bg-neutral-100 w-1/3" />
                  <div className="h-5 bg-neutral-100 w-3/4" />
                  <div className="h-3 bg-neutral-100 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : deals.length === 0 ? (
          <div className="border border-dashed border-neutral-300 p-12 text-center" data-testid="empty-deals">
            <div className="overline text-neutral-400 mb-3">No deals yet</div>
            <h3 className="font-display text-xl font-bold tracking-tight mb-2">Be the first to post a deal</h3>
            <p className="text-sm text-neutral-500 max-w-md mx-auto mb-6">
              No deals match your filters right now. Try clearing filters, or post your own deal to get started.
            </p>
            <Link to="/post" className="btn-primary inline-flex px-5 py-2.5 text-sm rounded-sm" data-testid="empty-post-btn">
              Post a deal
            </Link>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="deals-grid">
              {deals.map((deal, i) => (
                <div key={deal.id} className="fade-up" style={{ animationDelay: `${i * 40}ms` }}>
                  <DealCard deal={deal} />
                </div>
              ))}
            </div>

            {hasMore && (
              <div className="mt-12 flex flex-col items-center gap-3">
                <button
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="btn-outline px-8 py-3 text-sm rounded-sm inline-flex items-center gap-2 disabled:opacity-60"
                  data-testid="load-more-btn"
                >
                  {loadingMore ? "Loading…" : "Load more deals"}
                </button>
                <div className="overline text-neutral-400" data-testid="deals-pagination-info">
                  Showing {deals.length} of {total}
                </div>
              </div>
            )}

            {!hasMore && deals.length > 0 && total > PAGE_SIZE && (
              <div className="mt-12 text-center overline text-neutral-400" data-testid="deals-end-marker">
                — End of deals ({total} total) —
              </div>
            )}
          </>
        )}
      </section>

      {/* CTA STRIP */}
      <section className="border-t border-neutral-200 bg-black text-white">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-16 grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <div className="overline text-white/60 mb-3">For sellers</div>
            <h3 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
              Got a deal? Get it in front
              <br />
              of people ready to buy.
            </h3>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 lg:justify-end">
            <Link
              to="/post"
              className="inline-flex items-center justify-center gap-2 bg-white text-black px-6 py-3 text-sm font-semibold tracking-wide hover:bg-[#FFCC00] transition-colors"
              data-testid="cta-strip-post-btn"
            >
              Post a deal <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center justify-center gap-2 border border-white/30 px-6 py-3 text-sm font-semibold tracking-wide hover:bg-white/10 transition-colors"
              data-testid="cta-strip-signup-btn"
            >
              Create account
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-neutral-200">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs text-neutral-500 overline">© 2026 thedealsmv</div>
          <div className="text-xs text-neutral-500">Built for people who love a good deal.</div>
        </div>
      </footer>
    </div>
  );
}
