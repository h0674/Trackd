import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Users } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { UserSummary } from '../types';
import { AlbumArtwork } from '../components/album/AlbumArtwork';

interface KindredItem {
  user: UserSummary;
  percentage: number;
  sharedAlbumsCount: number;
  tier: string;
}

export function CommunityPage() {
  const { user } = useAuth();
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [kindred, setKindred] = useState<KindredItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(() => {
      const qParam = searchQuery.trim()
        ? `&q=${encodeURIComponent(searchQuery.trim())}`
        : '';
      apiFetch<{ items: UserSummary[] }>(`/api/users?limit=40${qParam}`, {
        signal: controller.signal,
      })
        .then((res) => setUsers(res.items))
        .catch(() => {
          // ignore abort
        })
        .finally(() => setLoading(false));
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  useEffect(() => {
    if (!user) {
      setKindred([]);
      return;
    }
    apiFetch<{ items: KindredItem[] }>('/api/users/discover/kindred')
      .then((res) => setKindred(res.items))
      .catch(() => setKindred([]));
  }, [user]);

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#242433] pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#F5F3EE]">
            Community &amp; Listeners
          </h1>
          <p className="mt-1 text-sm text-[#A9A6B3]">
            Explore Top 4 shelves, follow fellow listeners, and check your Taste-Match %
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            size={14}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8D8A9B]"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Find listeners by name..."
            className="w-full rounded-full border border-[#242433] bg-[#14141C] py-2 pl-9 pr-4 text-sm text-[#F5F3EE] placeholder-[#8D8A9B] focus:border-[#FF3D5A] focus:outline-none"
          />
        </div>
      </div>

      {/* Kindred Listeners Leaderboard (when signed in) */}
      {user && kindred.length > 0 && (
        <section className="rounded-2xl border border-[#38E08D]/35 bg-[#14141C] p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-[#F5F3EE]">
              Your Kindred Listeners
            </h2>
            <span className="text-xs text-[#A9A6B3]">
              Computed via Taste-Match compatibility
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {kindred.slice(0, 4).map((k) => (
              <Link
                key={k.user._id}
                to={`/u/${k.user.username}`}
                className="flex items-center justify-between rounded-xl bg-[#0A0A0E] p-3.5 transition hover:bg-[#1C1C28]"
              >
                <div className="min-w-0 pr-2">
                  <p className="truncate text-sm font-semibold text-[#F5F3EE]">
                    {k.user.displayName}
                  </p>
                  <p className="font-mono-num text-[11px] text-[#8D8A9B]">
                    @{k.user.username} · {k.sharedAlbumsCount} shared
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-[#38E08D]">{k.tier}</p>
                </div>
                <div className="font-mono-num shrink-0 text-xl font-bold text-[#38E08D]">
                  {k.percentage}%
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Member Cards */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-xl border border-[#242433] bg-[#14141C]"
            />
          ))}
        </div>
      ) : users.length === 0 ? (
        <div className="rounded-2xl border border-[#242433] bg-[#14141C] p-12 text-center">
          <Users size={30} className="mx-auto text-[#38E08D]" />
          <h2 className="font-display mt-3 text-lg font-bold text-[#F5F3EE]">
            {searchQuery.trim()
              ? `No listeners matched "${searchQuery.trim()}"`
              : 'Be one of the first listeners on Trackd'}
          </h2>
          <p className="mt-1 text-sm text-[#A9A6B3]">
            {user
              ? 'Invite friends to create an account so you can follow each other and compare Taste-Match %.'
              : 'Create a free account to build your profile, Top 4 shelf, and compare Taste-Match %.'}
          </p>
          {!user && (
            <Link
              to="/register"
              className="mt-5 inline-block rounded-full bg-[#38E08D] px-5 py-2 text-sm font-bold text-[#0A0A0E] hover:bg-[#49EB9B]"
            >
              Create Account
            </Link>
          )}
        </div>
      ) : (
        <div className="stage-wall grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {users.map((member) => (
            <Link
              key={member._id}
              to={`/u/${member.username}`}
              className="stage-tile flex flex-col justify-between rounded-xl border border-[#242433] bg-[#14141C] p-4 hover:border-[#FF3D5A]/50"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-[#0A0A0E]"
                      style={{ backgroundColor: member.avatarColor }}
                    >
                      {member.displayName.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display truncate text-base font-bold text-[#F5F3EE]">
                        {member.displayName}
                      </h3>
                      <p className="font-mono-num truncate text-xs text-[#8D8A9B]">
                        @{member.username} · {member.ratingsCount ?? 0} ratings
                      </p>
                    </div>
                  </div>
                </div>

                {member.bio && (
                  <p className="mt-2.5 line-clamp-2 text-xs text-[#A9A6B3]">
                    {member.bio}
                  </p>
                )}
              </div>

              {(member.topFourAlbums?.length ?? 0) > 0 && (
                <div className="mt-3.5 grid grid-cols-4 gap-1.5 pt-2">
                  {member.topFourAlbums!.slice(0, 4).map((alb) => (
                    <AlbumArtwork
                      key={alb._id}
                      title={alb.title}
                      artist={alb.artist}
                      releaseYear={alb.releaseYear}
                      coverArt={alb.coverArt}
                      coverImageUrl={alb.coverImageUrl}
                      compact
                    />
                  ))}
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
