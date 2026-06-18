import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { formatApiErrorDetail } from "../lib/api";
import { Mail, Lock, ArrowRight } from "lucide-react";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(form.email.trim().toLowerCase(), form.password);
      const dest = location.state?.from || "/";
      navigate(dest, { replace: true });
    } catch (err) {
      setError(formatApiErrorDetail(err.response?.data?.detail) || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between bg-black text-white p-12">
        <Link to="/" className="overline text-white/60" data-testid="login-back-home">
          ← thedealsmv
        </Link>
        <div>
          <div className="overline text-white/60 mb-4">Welcome back</div>
          <h1 className="font-display text-5xl font-bold tracking-tight leading-[1.05] max-w-md">
            Pick up where
            <br />
            your last deal
            <br />
            <span className="text-[#FFCC00]">left off.</span>
          </h1>
          <p className="text-sm text-white/60 mt-6 max-w-sm leading-relaxed">
            Sign in to post deals, manage your listings, and connect with people in your area. Browse land deals, real estate, guest houses, and more.
          </p>
        </div>
        <div className="text-xs text-white/40">© 2026 thedealsmv</div>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="overline text-neutral-500 mb-3">Sign in</div>
          <h2 className="font-display text-3xl font-bold tracking-tight mb-2">Welcome back.</h2>
          <p className="text-sm text-neutral-500 mb-8">Enter your details to continue.</p>

          <form onSubmit={onSubmit} className="space-y-5" data-testid="login-form">
            <div>
              <label className="overline text-neutral-500 block mb-2">Email</label>
              <div className="flex items-center border border-neutral-300 focus-within:border-black transition-colors">
                <Mail className="w-4 h-4 ml-3 text-neutral-400" />
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="flex-1 px-3 py-3 outline-none text-sm bg-transparent"
                  placeholder="you@example.com"
                  data-testid="login-email-input"
                />
              </div>
            </div>

            <div>
              <label className="overline text-neutral-500 block mb-2">Password</label>
              <div className="flex items-center border border-neutral-300 focus-within:border-black transition-colors">
                <Lock className="w-4 h-4 ml-3 text-neutral-400" />
                <input
                  type="password"
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="flex-1 px-3 py-3 outline-none text-sm bg-transparent"
                  placeholder="••••••••"
                  data-testid="login-password-input"
                />
              </div>
            </div>

            {error && (
              <div className="border border-[#FF3B30] bg-[#FF3B30]/5 px-3 py-2 text-sm text-[#FF3B30]" data-testid="login-error">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-3 text-sm rounded-sm flex items-center justify-center gap-2 disabled:opacity-60"
              data-testid="login-submit-btn"
            >
              {loading ? "Signing in…" : "Sign in"} <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="text-sm text-neutral-500 mt-6">
            New to DealsConnect?{" "}
            <Link to="/register" className="text-black font-medium underline underline-offset-4" data-testid="login-register-link">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
