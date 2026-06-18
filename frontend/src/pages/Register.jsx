import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { formatApiErrorDetail } from "../lib/api";
import { Mail, Lock, User, Phone, ArrowRight } from "lucide-react";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setLoading(true);
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        password: form.password,
      });
      navigate("/", { replace: true });
    } catch (err) {
      setError(formatApiErrorDetail(err.response?.data?.detail) || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between bg-[#FFCC00] text-black p-12">
        <Link to="/" className="overline text-black/70" data-testid="register-back-home">
          ← thedealsmv
        </Link>
        <div>
          <div className="overline text-black/70 mb-4">Join free</div>
          <h1 className="font-display text-5xl font-bold tracking-tight leading-[1.05] max-w-md">
            Turn deals
            <br />
            into <span className="underline decoration-4">connections.</span>
          </h1>
          <p className="text-sm text-black/70 mt-6 max-w-sm leading-relaxed">
            Post land, real estate, guest houses, and any deals — exchange items, share offers. People near you are waiting to connect.
          </p>
        </div>
        <div className="text-xs text-black/60">© 2026 thedealsmv</div>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="overline text-neutral-500 mb-3">Create account</div>
          <h2 className="font-display text-3xl font-bold tracking-tight mb-2">Start posting deals.</h2>
          <p className="text-sm text-neutral-500 mb-8">Free, no credit card needed.</p>

          <form onSubmit={onSubmit} className="space-y-5" data-testid="register-form">
            <div>
              <label className="overline text-neutral-500 block mb-2">Full name</label>
              <div className="flex items-center border border-neutral-300 focus-within:border-black">
                <User className="w-4 h-4 ml-3 text-neutral-400" />
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="flex-1 px-3 py-3 outline-none text-sm bg-transparent"
                  placeholder="Jane Doe"
                  data-testid="register-name-input"
                />
              </div>
            </div>

            <div>
              <label className="overline text-neutral-500 block mb-2">Email</label>
              <div className="flex items-center border border-neutral-300 focus-within:border-black">
                <Mail className="w-4 h-4 ml-3 text-neutral-400" />
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="flex-1 px-3 py-3 outline-none text-sm bg-transparent"
                  placeholder="you@example.com"
                  data-testid="register-email-input"
                />
              </div>
            </div>

            <div>
              <label className="overline text-neutral-500 block mb-2">Phone</label>
              <div className="flex items-center border border-neutral-300 focus-within:border-black">
                <Phone className="w-4 h-4 ml-3 text-neutral-400" />
                <input
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="flex-1 px-3 py-3 outline-none text-sm bg-transparent"
                  placeholder="+1 555 000 1234"
                  data-testid="register-phone-input"
                />
              </div>
            </div>

            <div>
              <label className="overline text-neutral-500 block mb-2">Password</label>
              <div className="flex items-center border border-neutral-300 focus-within:border-black">
                <Lock className="w-4 h-4 ml-3 text-neutral-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="flex-1 px-3 py-3 outline-none text-sm bg-transparent"
                  placeholder="At least 6 characters"
                  data-testid="register-password-input"
                />
              </div>
            </div>

            {error && (
              <div className="border border-[#FF3B30] bg-[#FF3B30]/5 px-3 py-2 text-sm text-[#FF3B30]" data-testid="register-error">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-3 text-sm rounded-sm flex items-center justify-center gap-2 disabled:opacity-60"
              data-testid="register-submit-btn"
            >
              {loading ? "Creating…" : "Create account"} <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="text-sm text-neutral-500 mt-6">
            Already have an account?{" "}
            <Link to="/login" className="text-black font-medium underline underline-offset-4" data-testid="register-login-link">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
