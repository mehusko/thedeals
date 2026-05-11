import React from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { Plus, LogOut, User as UserIcon, Tag } from "lucide-react";

const Header = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const onLogout = async () => {
    await logout();
    navigate("/");
  };

  const linkClass = ({ isActive }) =>
    `text-sm font-medium tracking-tight transition-colors ${
      isActive ? "text-black" : "text-neutral-500 hover:text-black"
    }`;

  return (
    <header className="glass-header sticky top-0 z-50" data-testid="site-header">
      <div className="max-w-7xl mx-auto px-6 lg:px-10">
        <div className="h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 group" data-testid="logo-link">
            <div className="w-8 h-8 bg-black flex items-center justify-center">
              <Tag className="w-4 h-4 text-white" strokeWidth={2.5} />
            </div>
            <span className="font-display text-xl font-bold tracking-tight">
              DealsConnect
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-8">
            <NavLink to="/" className={linkClass} end data-testid="nav-browse">
              Browse
            </NavLink>
            <NavLink to="/?tag=URGENT" className={linkClass} data-testid="nav-urgent">
              Urgent
            </NavLink>
            <NavLink to="/?tag=HOT" className={linkClass} data-testid="nav-hot">
              Hot Deals
            </NavLink>
            <NavLink to="/?tag=EXCHANGE" className={linkClass} data-testid="nav-exchange">
              Exchange
            </NavLink>
          </nav>

          <div className="flex items-center gap-2">
            {user && user !== false ? (
              <>
                <Link
                  to="/my-deals"
                  className="hidden sm:inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-neutral-700 hover:text-black"
                  data-testid="nav-my-deals"
                >
                  <UserIcon className="w-4 h-4" />
                  {user.name?.split(" ")[0] || "Me"}
                </Link>
                <Link
                  to="/post"
                  className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm rounded-sm"
                  data-testid="header-post-deal-btn"
                >
                  <Plus className="w-4 h-4" /> Post Deal
                </Link>
                <button
                  onClick={onLogout}
                  className="p-2 text-neutral-500 hover:text-black"
                  aria-label="Logout"
                  data-testid="header-logout-btn"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : user === false ? (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 text-sm font-medium text-neutral-700 hover:text-black"
                  data-testid="header-login-btn"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm rounded-sm"
                  data-testid="header-register-btn"
                >
                  Sign up
                </Link>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
