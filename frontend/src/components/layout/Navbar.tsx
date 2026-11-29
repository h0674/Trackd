import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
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

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    navigate(trimmed ? `/albums?q=${encodeURIComponent(trimmed)}` : '/albums');
    setMobileOpen(false);
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition-colors whitespace-nowrap ${
      isActive ? 'text-[#E5A93C]' : 'text-[#A6A096] hover:text-[#F3EFE6]'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-[#2A2A34] bg-[#0E0E11]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            to="/"
            className="flex items-center gap-2 text-[#F3EFE6] hover:opacity-90"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5A93C]/50 bg-[#16161B] text-[#E5A93C]">
              <Disc3 size={18} />
            </span>
            <span className="font-display text-xl font-bold tracking-tight">
              TRACKD
            </span>
          </Link>

          <nav className="hidden items-center gap-5 lg:flex">
            <NavLink to="/" end className={navLinkClass}>
              Discover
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
            <NavLink to="/diary" className={navLinkClass}>
              Diary
            </NavLink>
            <NavLink to="/community" className={navLinkClass}>
              Community
            </NavLink>
            <NavLink to="/submit" className={navLinkClass}>
              Submit Album
            </NavLink>
            {user?.role === 'moderator' && (
              <NavLink to="/moderation" className={navLinkClass}>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldAlert size={14} className="text-[#E5A93C]" />
                  Moderation
                  {pendingModerationCount > 0 && (
                    <span className="font-mono-num rounded-full bg-[#E5A93C] px-1.5 py-0.2 text-[11px] font-bold text-[#0E0E11]">
                      {pendingModerationCount}
                    </span>
                  )}
                </span>
              </NavLink>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <form onSubmit={handleSearch} className="hidden md:block">
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#767169]"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search albums, artists..."
                className="w-40 rounded-md border border-[#2A2A34] bg-[#16161B] py-1.5 pl-8 pr-3 text-sm text-[#F3EFE6] placeholder-[#767169] focus:border-[#E5A93C] focus:outline-none xl:w-56"
              />
            </div>
          </form>

          {user ? (
            <>
              <button
                type="button"
                onClick={onOpenLogModal}
                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md bg-[#34C77B] px-3 py-1.5 text-sm font-semibold text-[#0E0E11] transition hover:bg-[#3FD688]"
              >
                <Plus size={15} strokeWidth={2.5} />
                <span className="hidden sm:inline">Log Listen</span>
              </button>

              <Link
                to={`/u/${user.username}`}
                className="flex items-center gap-2 rounded-md border border-[#2A2A34] bg-[#16161B] px-2.5 py-1.5 text-sm text-[#F3EFE6] hover:border-[#3A3A48]"
              >
                <span
                  className="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold text-[#0E0E11]"
                  style={{ backgroundColor: user.avatarColor || '#E5A93C' }}
                >
                  {user.displayName.charAt(0).toUpperCase()}
                </span>
                <span className="hidden max-w-28 truncate font-medium sm:inline">
                  {user.username}
                </span>
                {user.role === 'critic' && (
                  <span className="rounded bg-[#E5A93C]/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#E5A93C]">
                    Critic
                  </span>
                )}
                {user.role === 'moderator' && (
                  <span className="rounded bg-[#34C77B]/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#34C77B]">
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
                className="hidden cursor-pointer rounded-md border border-[#2A2A34] p-1.5 text-[#A6A096] hover:border-[#E05252]/50 hover:text-[#E05252] sm:inline-flex"
              >
                <LogOut size={15} />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#2A2A34] bg-[#16161B] px-3 py-1.5 text-sm font-medium text-[#F3EFE6] hover:border-[#E5A93C]/60"
              >
                <UserIcon size={14} />
                Sign in
              </Link>
              <Link
                to="/register"
                className="hidden rounded-md bg-[#E5A93C] px-3 py-1.5 text-sm font-semibold text-[#0E0E11] hover:bg-[#EEB752] sm:inline-flex"
              >
                Join
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex cursor-pointer rounded-md border border-[#2A2A34] p-1.5 text-[#A6A096] lg:hidden"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#2A2A34] bg-[#16161B] px-4 py-3 lg:hidden">
          <form onSubmit={handleSearch} className="mb-3">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search albums, artists..."
              className="w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3 py-2 text-sm text-[#F3EFE6]"
            />
          </form>
          <div className="grid grid-cols-2 gap-2.5 text-sm">
            <Link to="/" onClick={() => setMobileOpen(false)} className="text-[#F3EFE6]">
              Discover
            </Link>
            <Link to="/albums" onClick={() => setMobileOpen(false)} className="text-[#F3EFE6]">
              Catalog
            </Link>
            <Link to="/charts" onClick={() => setMobileOpen(false)} className="text-[#F3EFE6]">
              Charts
            </Link>
            <Link to="/lists" onClick={() => setMobileOpen(false)} className="text-[#F3EFE6]">
              Lists
            </Link>
            <Link to="/diary" onClick={() => setMobileOpen(false)} className="text-[#F3EFE6]">
              Diary
            </Link>
            <Link to="/community" onClick={() => setMobileOpen(false)} className="text-[#F3EFE6]">
              Community
            </Link>
            <Link to="/submit" onClick={() => setMobileOpen(false)} className="text-[#F3EFE6]">
              Submit Album
            </Link>
            {user?.role === 'moderator' && (
              <Link
                to="/moderation"
                onClick={() => setMobileOpen(false)}
                className="text-[#E5A93C]"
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
