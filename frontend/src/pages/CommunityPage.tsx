import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, UserCheck, UserPlus, Users } from 'lucide-react';
import { toast } from 'sonner';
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
  const { user, refreshUser } = useAuth();
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [kindred, setKindred] = useState<KindredItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [togglingUsername, setTogglingUsername] = useState<string | null>(null);

  const isSearching = searchQuery.trim().length > 0;

  const loadKindred = useCallback(() => {
    if (!user) {
      setKindred([]);
      return;
    }
    apiFetch<{ items: KindredItem[] }>('/api/users/discover/kindred')
      .then((res) => setKindred(res.items))
      .catch(() => setKindred([]));
  }, [user]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(() => {
      const endpoint = isSearching
        ? `/api/users?q=${encodeURIComponent(searchQuery.trim())}&limit=30`
        : '/api/users?following=true&limit=60';
      apiFetch<{ items: UserSummary[] }>(endpoint, {
        signal: controller.signal,
      })
        .then((res) => setUsers(res.items))
        .catch(() => {
          // ignore abort
        })
        .finally(() => setLoading(false));
    }, isSearching ? 200 : 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, isSearching]);

  useEffect(() => {
    loadKindred();
  }, [loadKindred]);

  const handleFollowToggle = async (
    e: React.MouseEvent,
    member: UserSummary
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user || togglingUsername) return;
    setTogglingUsername(member.username);
    try {
      const res = await apiFetch<{ following: boolean; followersCount: number }>(
        `/api/users/${member.username}/follow`,
        { method: 'POST' }
      );
      if (!isSearching && !res.following) {
        setUsers((prev) => prev.filter((u) => u._id !== member._id));
      } else {
        setUsers((prev) =>
          prev.map((u) =>
            u._id === member._id
              ? { ...u, isFollowing: res.following, followersCount: res.followersCount }
              : u
          )
        );
      }
      await refreshUser();
      loadKindred();
      toast.success(
        res.following
          ? `Following @${member.username}`
          : `Unfollowed @${member.username}`
      );
    } catch (err: any) {
      toast.error(err.message || 'Could not update follow status');
    } finally {
      setTogglingUsername(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#242433] pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#F5F3EE]">
            {isSearching ? 'Find Listeners' : 'Following'}
          </h1>
          <p className="mt-1 text-sm text-[#A9A6B3]">
            {isSearching
              ? 'Search by name or @username to follow friends and compare Taste-Match %'
              : 'People you follow on Trackd — search above to find and follow listeners'}
          </p>
        </div>

        <div className="relative w-full sm:w-80">
          <Search
            size={14}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8D8A9B]"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search listeners by name or @username..."
            className="w-full rounded-full border border-[#242433] bg-[#14141C] py-2 pl-9 pr-4 text-sm text-[#F5F3EE] placeholder-[#8D8A9B] focus:border-[#FF3D5A] focus:outline-none"
          />
        </div>
      </div>

      {/* Kindred Listeners Leaderboard (only people you follow) */}
      {!isSearching && user && kindred.length > 0 && (
        <section className="rounded-2xl border border-[#38E08D]/35 bg-[#14141C] p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-[#F5F3EE]">
              Kindred Following
            </h2>
            <span className="text-xs text-[#A9A6B3]">
              Taste-Match % with people you follow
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

      {/* Following / Search Results Member Cards */}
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
          <Users size={30} className="mx-auto text-[#FF3D5A]" />
          <h2 className="font-display mt-3 text-lg font-bold text-[#F5F3EE]">
            {isSearching
              ? `No listeners matched "${searchQuery.trim()}"`
              : "You're not following anyone yet"}
          </h2>
          <p className="mt-1 text-sm text-[#A9A6B3]">
            {isSearching
              ? 'Try another display name or username.'
              : 'Use the search bar above to find friends by name or @username and follow them.'}
          </p>
        </div>
      ) : (
        <div className="stage-wall grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {users.map((member) => {
            const busy = togglingUsername === member.username;
            const isFollowing = Boolean(member.isFollowing);
            return (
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

                    {user && user._id !== member._id && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={(e) => handleFollowToggle(e, member)}
                        className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition disabled:opacity-50 ${
                          isFollowing
                            ? 'border border-[#2F2F42] bg-[#0A0A0E] text-[#F5F3EE] hover:border-[#FF3D5A]'
                            : 'bg-[#FF3D5A] text-white hover:bg-[#FF556E]'
                        }`}
                      >
                        {isFollowing ? (
                          <>
                            <UserCheck size={12} /> Following
                          </>
                        ) : (
                          <>
                            <UserPlus size={12} /> Follow
                          </>
                        )}
                      </button>
                    )}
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
            );
          })}
        </div>
      )}
    </div>
  );
}
