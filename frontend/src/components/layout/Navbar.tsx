import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Disc3,
  Plus,
  Search,
  ShieldAlert,
  LogOut,
  User as UserIcon,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function Navbar({ onOpenLogModal }: { onOpenLogModal: () => void }) {
  const { user, logout, pendingModerationCount } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const isDiscover = location.pathname === '/';

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    navigate(trimmed ? `/albums?q=${encodeURIComponent(trimmed)}` : '/albums');
    setMobileOpen(false);
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition-colors whitespace-nowrap ${
      isActive ? 'text-[#FF3D5A]' : 'text-[#A9A6B3] hover:text-[#F5F3EE]'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-[#242433] bg-[#121219]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            to="/"
            className="flex items-center gap-2 text-[#FF3D5A] transition-opacity hover:opacity-90"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FF3D5A]/15 text-[#FF3D5A]">
              <Disc3 size={18} />
            </span>
            <span className="font-display text-xl font-extrabold tracking-tight text-[#F5F3EE]">
              TRACKD
            </span>
          </Link>

          <nav className="hidden items-center gap-4 xl:gap-5 lg:flex">
            <NavLink to="/" end className={navLinkClass}>
              Discover
            </NavLink>
            <NavLink to="/explore" className={navLinkClass}>
              Explore
            </NavLink>
            <NavLink to="/albums" className={navLinkClass}>
              Catalog
            </NavLink>
            <NavLink to="/charts" className={navLinkClass}>
              Charts
            </NavLink>
            <NavLink to="/lists" className={navLinkClass}>
              Lists
            </NavLink>
            <NavLink to="/community" className={navLinkClass}>
              Community
            </NavLink>
            {user?.role === 'moderator' && (
              <NavLink to="/moderation" className={navLinkClass}>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldAlert size={14} className="text-[#FF3D5A]" />
                  Moderation
                  {pendingModerationCount > 0 && (
                    <span className="font-mono-num rounded-full bg-[#FF3D5A] px-1.5 py-0.2 text-[11px] font-bold text-white">
                      {pendingModerationCount}
                    </span>
                  )}
                </span>
              </NavLink>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          {!isDiscover && (
            <form onSubmit={handleSearch} className="hidden md:block">
              <div className="relative">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8D8A9B]"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search any album or song..."
                  className="w-60 rounded-full border border-[#242433] bg-[#0A0A0E] py-1.5 pl-8 pr-3 text-sm text-[#F5F3EE] placeholder-[#8D8A9B] focus:border-[#FF3D5A] focus:outline-none xl:w-64"
                />
              </div>
            </form>
          )}

          {user ? (
            <>
              <button
                type="button"
                onClick={onOpenLogModal}
                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FF3D5A] px-3.5 py-1.5 text-sm font-semibold text-white transition hover:bg-[#FF556E]"
              >
                <Plus size={15} strokeWidth={2.5} />
                <span className="hidden sm:inline">Log Listen</span>
              </button>

              <Link
                to={`/u/${user.username}`}
                className="flex items-center gap-2 rounded-full border border-[#242433] bg-[#14141C] px-2.5 py-1 text-sm text-[#F5F3EE] hover:border-[#3A3A52]"
              >
                <span
                  className="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold text-[#0A0A0E]"
                  style={{ backgroundColor: user.avatarColor || '#38E08D' }}
                >
                  {user.displayName.charAt(0).toUpperCase()}
                </span>
                <span className="hidden max-w-24 truncate font-medium sm:inline">
                  {user.username}
                </span>
                {user.role === 'moderator' && (
                  <span className="rounded-full bg-[#38E08D]/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#38E08D]">
                    Mod
                  </span>
                )}
              </Link>

              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/');
                }}
                title="Sign out"
                aria-label="Sign out"
                className="hidden cursor-pointer rounded-full border border-[#242433] p-1.5 text-[#A9A6B3] hover:border-[#FF3D5A]/60 hover:text-[#FF3D5A] sm:inline-flex"
              >
                <LogOut size={15} />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#242433] bg-[#14141C] px-3.5 py-1.5 text-sm font-medium text-[#F5F3EE] hover:border-[#FF3D5A]/60"
              >
                <UserIcon size={14} />
                Sign in
              </Link>
              <Link
                to="/register"
                className="hidden whitespace-nowrap rounded-full bg-[#FF3D5A] px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-[#FF556E] sm:inline-flex"
              >
                Sign up
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex cursor-pointer rounded-lg border border-[#242433] p-1.5 text-[#A9A6B3] lg:hidden"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#242433] bg-[#14141C] px-4 py-3 lg:hidden">
          {!isDiscover && (
            <form onSubmit={handleSearch} className="mb-3">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any album or song..."
                className="w-full rounded-lg border border-[#242433] bg-[#0A0A0E] px-3 py-2 text-sm text-[#F5F3EE]"
              />
            </form>
          )}
          <div className="grid grid-cols-2 gap-2.5 text-sm">
            <Link to="/" onClick={() => setMobileOpen(false)} className="text-[#F5F3EE]">
              Discover
            </Link>
            <Link to="/explore" onClick={() => setMobileOpen(false)} className="text-[#F5F3EE]">
              Explore
            </Link>
            <Link to="/albums" onClick={() => setMobileOpen(false)} className="text-[#F5F3EE]">
              Catalog
            </Link>
            <Link to="/charts" onClick={() => setMobileOpen(false)} className="text-[#F5F3EE]">
              Charts
            </Link>
            <Link to="/lists" onClick={() => setMobileOpen(false)} className="text-[#F5F3EE]">
              Lists
            </Link>
            <Link to="/community" onClick={() => setMobileOpen(false)} className="text-[#F5F3EE]">
              Community
            </Link>
            {user?.role === 'moderator' && (
              <Link
                to="/moderation"
                onClick={() => setMobileOpen(false)}
                className="text-[#FF3D5A]"
              >
                Moderation ({pendingModerationCount})
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
