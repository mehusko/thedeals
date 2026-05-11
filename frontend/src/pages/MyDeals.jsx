import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../lib/api";
import DealCard from "../components/DealCard";
import { Plus, Pencil } from "lucide-react";

export default function MyDeals() {
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/deals/mine")
      .then(({ data }) => setDeals(data))
      .catch(() => setDeals([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-7xl mx-auto px-6 lg:px-10 py-12">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-10">
          <div>
            <div className="overline text-neutral-500 mb-3">Dashboard</div>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight">My deals</h1>
            <p className="text-sm text-neutral-500 mt-2">Manage your active listings.</p>
          </div>
          <Link to="/post" className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm rounded-sm" data-testid="my-deals-new-btn">
            <Plus className="w-4 h-4" /> New deal
          </Link>
        </div>

        {loading ? (
          <div className="overline text-neutral-500" data-testid="my-deals-loading">Loading…</div>
        ) : deals.length === 0 ? (
          <div className="border border-dashed border-neutral-300 p-12 text-center" data-testid="my-deals-empty">
            <div className="overline text-neutral-400 mb-3">Nothing yet</div>
            <h3 className="font-display text-xl font-bold tracking-tight mb-2">You haven't posted any deals</h3>
            <p className="text-sm text-neutral-500 max-w-md mx-auto mb-6">
              Post your first deal and reach people in your community.
            </p>
            <Link to="/post" className="btn-primary inline-flex px-5 py-2.5 text-sm rounded-sm" data-testid="my-deals-first-post-btn">
              Post your first deal
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="my-deals-grid">
            {deals.map((d) => (
              <div key={d.id} className="relative group">
                <DealCard deal={d} />
                <Link
                  to={`/edit/${d.id}`}
                  className="absolute top-3 right-3 z-10 bg-white border border-black px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black hover:text-white"
                  data-testid={`my-deal-edit-${d.id}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
