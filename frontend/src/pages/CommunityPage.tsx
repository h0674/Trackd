import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HeartHandshake, Sparkles, Users } from 'lucide-react';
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
  const [roleFilter, setRoleFilter] = useState<'all' | 'critic' | 'user'>('all');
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
      <div className="flex flex-col justify-between gap-4 border-b border-[#2A2A34] pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display flex items-center gap-2.5 text-3xl font-bold text-[#F3EFE6]">
            <Users size={26} className="text-[#E5A93C]" />
            Community &amp; Verified Critics
          </h1>
          <p className="mt-1 text-sm text-[#A6A096]">
            Explore Top 4 shelves, follow publication critics, and check your Taste-Match %
          </p>
        </div>

        <div className="inline-flex rounded border border-[#2A2A34] bg-[#16161B] p-1 text-xs">
          {(
            [
              { key: 'all', label: 'All Members' },
              { key: 'critic', label: 'Verified Critics' },
              { key: 'user', label: 'Listeners' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setRoleFilter(tab.key)}
              className={`cursor-pointer rounded px-3 py-1.5 font-medium ${
                roleFilter === tab.key
                  ? 'bg-[#E5A93C] font-semibold text-[#0E0E11]'
                  : 'text-[#A6A096] hover:text-[#F3EFE6]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Kindred Listeners Leaderboard (when signed in) */}
      {user && kindred.length > 0 && (
        <section className="rounded-lg border border-[#34C77B]/35 bg-[#16161B] p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display flex items-center gap-2 text-xl font-bold text-[#F3EFE6]">
              <HeartHandshake size={19} className="text-[#34C77B]" />
              Your Kindred Listeners
            </h2>
            <span className="text-xs text-[#A6A096]">
              Computed via MongoDB Taste-Match pipeline
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {kindred.slice(0, 4).map((k) => (
              <Link
                key={k.user._id}
                to={`/u/${k.user.username}`}
                className="flex items-center justify-between rounded-md border border-[#2A2A34] bg-[#0E0E11] p-3 transition hover:border-[#34C77B]/60"
              >
                <div className="min-w-0 pr-2">
                  <p className="truncate text-sm font-semibold text-[#F3EFE6]">
                    {k.user.displayName}
                  </p>
                  <p className="font-mono-num text-[11px] text-[#767169]">
                    @{k.user.username} · {k.sharedAlbumsCount} shared
                  </p>
                  <p className="mt-1 text-[11px] text-[#34C77B]">{k.tier}</p>
                </div>
                <div className="font-mono-num shrink-0 text-xl font-bold text-[#34C77B]">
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
              className="h-44 animate-pulse rounded-lg border border-[#2A2A34] bg-[#16161B]"
            />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {users.map((member) => (
            <Link
              key={member._id}
              to={`/u/${member.username}`}
              className="flex flex-col justify-between rounded-lg border border-[#2A2A34] bg-[#16161B] p-4 transition hover:border-[#E5A93C]/50"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-[#0E0E11]"
                      style={{ backgroundColor: member.avatarColor }}
                    >
                      {member.displayName.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display truncate text-base font-bold text-[#F3EFE6]">
                        {member.displayName}
                      </h3>
                      <p className="font-mono-num truncate text-xs text-[#767169]">
                        @{member.username} · {member.ratingsCount ?? 0} ratings
                      </p>
                    </div>
                  </div>

                  {member.role === 'critic' && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#E5A93C]/15 px-2 py-0.5 text-[10px] font-semibold text-[#E5A93C]">
                      <Sparkles size={10} /> {member.criticPublication || 'Critic'}
                    </span>
                  )}
                  {member.role === 'moderator' && (
                    <span className="shrink-0 rounded bg-[#34C77B]/15 px-2 py-0.5 text-[10px] font-semibold text-[#34C77B]">
                      Moderator
                    </span>
                  )}
                </div>

                {member.bio && (
                  <p className="mt-2.5 line-clamp-2 text-xs text-[#A6A096]">
                    {member.bio}
                  </p>
                )}
              </div>

              {(member.topFourAlbums?.length ?? 0) > 0 && (
                <div className="mt-3 grid grid-cols-4 gap-1.5 pt-2">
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
