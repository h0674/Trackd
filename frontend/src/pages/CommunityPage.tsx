import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
  const [roleFilter, setRoleFilter] = useState<'all' | 'user' | 'moderator'>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch<{ items: UserSummary[] }>(`/api/users?role=${roleFilter}&limit=40`)
      .then((res) => setUsers(res.items))
      .finally(() => setLoading(false));
  }, [roleFilter]);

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

        <div className="inline-flex rounded-full border border-[#242433] bg-[#14141C] p-1 text-xs">
          {(
            [
              { key: 'all', label: 'All Members' },
              { key: 'user', label: 'Listeners' },
              { key: 'moderator', label: 'Moderators' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setRoleFilter(tab.key)}
              className={`cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 font-medium transition ${
                roleFilter === tab.key
                  ? 'bg-[#FF3D5A] font-bold text-[#0A0A0E]'
                  : 'text-[#A9A6B3] hover:text-[#F5F3EE]'
              }`}
            >
              {tab.label}
            </button>
          ))}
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
              Computed via MongoDB Taste-Match pipeline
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

                  {member.role === 'moderator' && (
                    <span className="shrink-0 rounded-full bg-[#38E08D]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#38E08D]">
                      Moderator
                    </span>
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
          ))}
        </div>
      )}
    </div>
  );
}
