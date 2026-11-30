import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Disc3,
  Search,
  LogOut,
  User as UserIcon,
  Menu,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAiAssistant } from '../../context/AiAssistantContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const { openAssistant } = useAiAssistant();
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const isHomeRoute = location.pathname === '/';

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

          {user && (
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
            </nav>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {user && !isHomeRoute && (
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
                  placeholder="Search album, song, or artist..."
                  className="w-60 rounded-full border border-[#242433] bg-[#0A0A0E] py-1.5 pl-8 pr-3 text-sm text-[#F5F3EE] placeholder-[#8D8A9B] focus:border-[#FF3D5A] focus:outline-none xl:w-64"
                />
              </div>
            </form>
          )}

          {user ? (
            <>
              <button
                type="button"
                onClick={() => openAssistant()}
                title="Open Trackd AI Assistant"
                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[#FF3D5A]/45 bg-[#FF3D5A]/12 px-3 py-1 text-xs font-semibold text-[#F5F3EE] transition hover:border-[#FF3D5A] hover:bg-[#FF3D5A]/20"
              >
                <Sparkles size={13} className="text-[#FF3D5A]" />
                <span className="hidden sm:inline">Trackd AI</span>
              </button>

              <Link
                to={`/u/${user.username}`}
                className="flex items-center gap-2 rounded-full border border-[#242433] bg-[#14141C] px-3 py-1 text-sm text-[#F5F3EE] hover:border-[#3A3A52]"
              >
                <span
                  className="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold text-[#0A0A0E]"
                  style={{ backgroundColor: user.avatarColor || '#38E08D' }}
                >
                  {user.displayName.charAt(0).toUpperCase()}
                </span>
                <span className="hidden max-w-28 truncate font-medium sm:inline">
                  {user.username}
                </span>
              </Link>

              <button
                type="button"
                onClick={async () => {
                  await logout();
                  navigate('/');
                }}
                title="Sign out"
                aria-label="Sign out"
                className="hidden cursor-pointer rounded-full border border-[#242433] p-1.5 text-[#A9A6B3] hover:border-[#FF3D5A]/60 hover:text-[#FF3D5A] sm:inline-flex"
              >
                <LogOut size={15} />
              </button>

              <button
                type="button"
                onClick={() => setMobileOpen((v) => !v)}
                className="inline-flex cursor-pointer rounded-lg border border-[#242433] p-1.5 text-[#A9A6B3] lg:hidden"
                aria-label="Toggle menu"
              >
                {mobileOpen ? <X size={18} /> : <Menu size={18} />}
              </button>
            </>
          ) : !isHomeRoute ? (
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
                className="inline-flex whitespace-nowrap rounded-full bg-[#FF3D5A] px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-[#FF556E]"
              >
                Sign up
              </Link>
            </div>
          ) : null}
        </div>
      </div>

      {user && mobileOpen && (
        <div className="border-t border-[#242433] bg-[#14141C] px-4 py-3 lg:hidden">
          {!isHomeRoute && (
            <form onSubmit={handleSearch} className="mb-3">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search album, song, or artist..."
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
            <button
              type="button"
              onClick={async () => {
                setMobileOpen(false);
                await logout();
                navigate('/');
              }}
              className="text-left text-[#FF3D5A]"
            >
              Sign out
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
