import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  Check,
  Edit3,
  HeartHandshake,
  ListMusic,
  Loader2,
  Pin,
  Search,
  Sparkles,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type {
  AlbumListDoc,
  AlbumSummary,
  DiaryItem,
  ExternalAlbumSearchItem,
  ReviewItem,
  TasteMatchResult,
  UserSummary,
} from '../types';
import { AlbumArtwork } from '../components/album/AlbumArtwork';
import { HalfStarRating } from '../components/album/HalfStarRating';

interface ProfileResponse {
  user: UserSummary;
  insights: {
    totalRated: number;
    totalReviewsWithText: number;
    totalDiaryLogs: number;
    avgRating: number | null;
    ratingHistogram: { rating: number; count: number }[];
    topGenres: { genre: string; count: number; avgRating: number }[];
    topDecades: { decade: number; count: number }[];
    formats: { format: string; count: number }[];
  };
  recentReviews: ReviewItem[];
  lists: AlbumListDoc[];
}

export function ProfilePage() {
  const { username } = useParams<{ username: string }>();
  const { user: currentUser, refreshUser } = useAuth();

  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [diary, setDiary] = useState<DiaryItem[]>([]);
  const [tab, setTab] = useState<'reviews' | 'diary' | 'lists'>('reviews');
  const [loading, setLoading] = useState(true);

  // Taste match state
  const [compareUser, setCompareUser] = useState<string>('');
  const [directoryUsers, setDirectoryUsers] = useState<UserSummary[]>([]);
  const [tasteMatch, setTasteMatch] = useState<{
    sourceUser: UserSummary;
    targetUser: UserSummary;
    match: TasteMatchResult;
  } | null>(null);

  // Edit Top 4 modal state
  const [editingTop4, setEditingTop4] = useState(false);
  const [top4Draft, setTop4Draft] = useState<AlbumSummary[]>([]);
  const [albumSearchQ, setAlbumSearchQ] = useState('');
  const [albumSearchResults, setAlbumSearchResults] = useState<ExternalAlbumSearchItem[]>([]);
  const [albumSearching, setAlbumSearching] = useState(false);
  const [importingTop4Id, setImportingTop4Id] = useState<string | null>(null);
  const [savingTop4, setSavingTop4] = useState(false);

  const loadProfile = useCallback(async () => {
    if (!username) return;
    setLoading(true);
    try {
      const [prof, diaryRes, usersRes] = await Promise.all([
        apiFetch<ProfileResponse>(`/api/users/${username}`),
        apiFetch<{ items: DiaryItem[] }>(
          `/api/diary?username=${encodeURIComponent(username)}&limit=30`
        ),
        apiFetch<{ items: UserSummary[] }>('/api/users?limit=20'),
      ]);
      setProfile(prof);
      setDiary(diaryRes.items);
      setTop4Draft(prof.user.topFourAlbums ?? []);
      setDirectoryUsers(
        usersRes.items.filter(
          (u) => u.username.toLowerCase() !== prof.user.username.toLowerCase()
        )
      );
    } catch {
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, [username]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    if (!profile) return;
    const isOwn = currentUser?.username === profile.user.username;
    const against =
      compareUser ||
      (!isOwn && currentUser ? currentUser.username : '');

    if (!against) {
      setTasteMatch(null);
      return;
    }

    apiFetch<{
      sourceUser: UserSummary;
      targetUser: UserSummary;
      match: TasteMatchResult;
    }>(
      `/api/users/${profile.user.username}/taste-match?against=${encodeURIComponent(
        against
      )}`
    )
      .then(setTasteMatch)
      .catch(() => setTasteMatch(null));
  }, [profile, currentUser, compareUser]);

  useEffect(() => {
    if (!editingTop4) return;
    const trimmed = albumSearchQ.trim();
    if (trimmed.length < 2) {
      setAlbumSearchResults([]);
      return;
    }
    const controller = new AbortController();
    setAlbumSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch<{ items: ExternalAlbumSearchItem[] }>(
          `/api/metadata/search?q=${encodeURIComponent(trimmed)}&limit=8`,
          { signal: controller.signal }
        );
        setAlbumSearchResults(res.items);
      } catch {
        // ignore
      } finally {
        setAlbumSearching(false);
      }
    }, 260);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [editingTop4, albumSearchQ]);

  const handleFollowToggle = async () => {
    if (!profile || !currentUser) return;
    try {
      const res = await apiFetch<{ following: boolean; followersCount: number }>(
        `/api/users/${profile.user.username}/follow`,
        { method: 'POST' }
      );
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              user: {
                ...prev.user,
                isFollowing: res.following,
                followersCount: res.followersCount,
              },
            }
          : prev
      );
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleSaveTopFour = async () => {
    setSavingTop4(true);
    try {
      await apiFetch('/api/users/me/top-four', {
        method: 'PUT',
        body: JSON.stringify({ albumIds: top4Draft.map((a) => a._id) }),
      });
      await refreshUser();
      await loadProfile();
      setEditingTop4(false);
      toast.success('Top 4 Favorite Albums updated');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSavingTop4(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="h-64 animate-pulse rounded-lg border border-[#2A2A34] bg-[#16161B]" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6">
        <h1 className="font-display text-2xl font-bold text-[#F3EFE6]">
          Listener not found
        </h1>
      </div>
    );
  }

  const { user: profileUser, insights, recentReviews, lists } = profile;
  const isOwnProfile = currentUser?.username === profileUser.username;

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      {/* User Header */}
      <section className="rounded-lg border border-[#2A2A34] bg-[#16161B] p-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="flex items-start gap-4">
            <div
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-2xl font-bold text-[#0E0E11]"
              style={{ backgroundColor: profileUser.avatarColor }}
            >
              {profileUser.displayName.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold text-[#F3EFE6] sm:text-3xl">
                  {profileUser.displayName}
                </h1>
                {profileUser.role === 'critic' && (
                  <span className="inline-flex items-center gap-1 rounded border border-[#E5A93C]/40 bg-[#E5A93C]/15 px-2 py-0.5 text-xs font-semibold text-[#E5A93C]">
                    <Sparkles size={12} />{' '}
                    {profileUser.criticPublication || 'Verified Critic'}
                  </span>
                )}
                {profileUser.role === 'moderator' && (
                  <span className="rounded border border-[#34C77B]/40 bg-[#34C77B]/15 px-2 py-0.5 text-xs font-semibold text-[#34C77B]">
                    Catalog Moderator
                  </span>
                )}
              </div>
              <p className="font-mono-num text-xs text-[#767169]">
                @{profileUser.username} · {profileUser.followersCount ?? 0} followers ·{' '}
                {profileUser.followingCount ?? 0} following
              </p>
              {profileUser.bio && (
                <p className="mt-2 max-w-2xl text-sm text-[#A6A096]">
                  {profileUser.bio}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!isOwnProfile && currentUser && (
              <button
                type="button"
                onClick={handleFollowToggle}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-4 py-2 text-sm font-semibold ${
                  profileUser.isFollowing
                    ? 'border border-[#2A2A34] bg-[#0E0E11] text-[#F3EFE6]'
                    : 'bg-[#E5A93C] text-[#0E0E11]'
                }`}
              >
                {profileUser.isFollowing ? (
                  <>
                    <UserCheck size={15} /> Following
                  </>
                ) : (
                  <>
                    <UserPlus size={15} /> Follow
                  </>
                )}
              </button>
            )}
            <div className="flex items-center gap-4 rounded-md border border-[#2A2A34] bg-[#0E0E11] px-4 py-2 text-center">
              <div>
                <div className="font-mono-num text-lg font-bold text-[#F3EFE6]">
                  {insights.totalRated}
                </div>
                <div className="text-[11px] text-[#767169]">Rated</div>
              </div>
              <div className="h-7 w-px bg-[#2A2A34]" />
              <div>
                <div className="font-mono-num text-lg font-bold text-[#34C77B]">
                  {insights.totalDiaryLogs}
                </div>
                <div className="text-[11px] text-[#767169]">Diary</div>
              </div>
              <div className="h-7 w-px bg-[#2A2A34]" />
              <div>
                <div className="font-mono-num text-lg font-bold text-[#E5A93C]">
                  {insights.avgRating !== null ? `${insights.avgRating.toFixed(2)}★` : '—'}
                </div>
                <div className="text-[11px] text-[#767169]">Avg</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Top 4 Favorite Albums + Taste Match */}
      <section className="grid gap-8 lg:grid-cols-12">
        <div className="rounded-lg border border-[#2A2A34] bg-[#16161B] p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display flex items-center gap-2 text-xl font-bold text-[#F3EFE6]">
              <Pin size={17} className="text-[#E5A93C]" />
              Top 4 Favorite Albums
            </h2>
            {isOwnProfile && (
              <button
                type="button"
                onClick={() => setEditingTop4(true)}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#2A2A34] bg-[#0E0E11] px-2.5 py-1 text-xs font-medium text-[#E5A93C] hover:border-[#E5A93C]"
              >
                <Edit3 size={12} /> Edit Top 4
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((slot) => {
              const alb = (profileUser.topFourAlbums ?? [])[slot];
              if (!alb) {
                return (
                  <div
                    key={slot}
                    className="flex aspect-square items-center justify-center rounded-sm border border-dashed border-[#2A2A34] bg-[#0E0E11] text-xs text-[#767169]"
                  >
                    Slot #{slot + 1}
                  </div>
                );
              }
              return (
                <Link
                  key={alb._id}
                  to={`/albums/${alb.slug}`}
                  className="group block"
                >
                  <AlbumArtwork
                    title={alb.title}
                    artist={alb.artist}
                    releaseYear={alb.releaseYear}
                    coverArt={alb.coverArt}
                    coverImageUrl={alb.coverImageUrl}
                    className="transition-transform group-hover:scale-[1.02]"
                  />
                  <p className="mt-1.5 truncate text-xs font-semibold text-[#F3EFE6] group-hover:text-[#E5A93C]">
                    {alb.title}
                  </p>
                  <p className="truncate text-[11px] text-[#A6A096]">
                    {alb.artist}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Taste-Match Compatibility Engine Card */}
        <div className="rounded-lg border border-[#2A2A34] bg-[#16161B] p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display flex items-center gap-2 text-xl font-bold text-[#F3EFE6]">
              <HeartHandshake size={18} className="text-[#34C77B]" />
              Taste-Match %
            </h2>
            <select
              value={compareUser}
              onChange={(e) => setCompareUser(e.target.value)}
              className="rounded border border-[#2A2A34] bg-[#0E0E11] px-2.5 py-1 text-xs text-[#F3EFE6]"
            >
              <option value="">
                {!isOwnProfile && currentUser
                  ? `vs @${currentUser.username} (You)`
                  : 'Compare with listener...'}
              </option>
              {directoryUsers.map((u) => (
                <option key={u._id} value={u.username}>
                  vs @{u.username} ({u.displayName})
                </option>
              ))}
            </select>
          </div>

          {tasteMatch ? (
            <div className="mt-4 space-y-4">
              <div className="flex items-center justify-between rounded-md border border-[#2A2A34] bg-[#0E0E11] p-4">
                <div>
                  <div className="font-mono-num text-4xl font-bold text-[#34C77B]">
                    {tasteMatch.match.percentage}%
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-[#F3EFE6]">
                    {tasteMatch.match.tier}
                  </div>
                  <div className="font-mono-num text-[11px] text-[#767169]">
                    {tasteMatch.match.sharedAlbumsCount} shared albums ·{' '}
                    {tasteMatch.match.confidence} confidence
                  </div>
                </div>
                <div className="text-right text-xs text-[#A6A096]">
                  <div>
                    Album sync:{' '}
                    <strong className="font-mono-num text-[#F3EFE6]">
                      {tasteMatch.match.albumAgreementPct ?? 0}%
                    </strong>
                  </div>
                  <div>
                    Genre cosine:{' '}
                    <strong className="font-mono-num text-[#E5A93C]">
                      {tasteMatch.match.genreOverlapPct}%
                    </strong>
                  </div>
                </div>
              </div>

              {tasteMatch.match.biggestAgreements.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-[#34C77B]">
                    Biggest Agreements
                  </p>
                  <div className="space-y-1.5">
                    {tasteMatch.match.biggestAgreements.map((ag) => (
                      <Link
                        key={ag.albumId}
                        to={`/albums/${ag.slug}`}
                        className="flex items-center justify-between rounded border border-[#2A2A34] bg-[#0E0E11] px-2.5 py-1.5 text-xs hover:border-[#34C77B]/50"
                      >
                        <span className="truncate pr-2 text-[#F3EFE6]">{ag.title}</span>
                        <span className="font-mono-num shrink-0 text-[#34C77B]">
                          {ag.ratingA.toFixed(1)}★ / {ag.ratingB.toFixed(1)}★
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {tasteMatch.match.biggestDisagreements.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-[#E05252]">
                    Biggest Debates
                  </p>
                  <div className="space-y-1.5">
                    {tasteMatch.match.biggestDisagreements.slice(0, 2).map((dg) => (
                      <Link
                        key={dg.albumId}
                        to={`/albums/${dg.slug}`}
                        className="flex items-center justify-between rounded border border-[#2A2A34] bg-[#0E0E11] px-2.5 py-1.5 text-xs hover:border-[#E05252]/50"
                      >
                        <span className="truncate pr-2 text-[#F3EFE6]">{dg.title}</span>
                        <span className="font-mono-num shrink-0 text-[#E05252]">
                          {dg.ratingA.toFixed(1)}★ vs {dg.ratingB.toFixed(1)}★
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-6 rounded-md border border-[#2A2A34] bg-[#0E0E11] p-6 text-center text-sm text-[#A6A096]">
              Pick any listener from the dropdown above to compute a live MongoDB Taste-Match compatibility breakdown.
            </div>
          )}
        </div>
      </section>

      {/* Listening DNA */}
      <section className="grid gap-6 rounded-lg border border-[#2A2A34] bg-[#16161B] p-5 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <h2 className="font-display text-lg font-bold text-[#F3EFE6]">
            Rating Curve
          </h2>
          <div className="mt-3 h-36 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={insights.ratingHistogram}>
                <XAxis
                  dataKey="rating"
                  tick={{ fill: '#A6A096', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0E0E11',
                    borderColor: '#2A2A34',
                    borderRadius: '6px',
                    color: '#F3EFE6',
                    fontSize: '12px',
                  }}
                  itemStyle={{ color: '#F3EFE6' }}
                  labelStyle={{ color: '#E5A93C', fontWeight: 600 }}
                />
                <Bar dataKey="count" fill="#E5A93C" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6">
          <h2 className="font-display text-lg font-bold text-[#F3EFE6]">
            Top Genres &amp; Listening DNA
          </h2>
          <div className="mt-3 space-y-2">
            {insights.topGenres.map((g) => (
              <div key={g.genre} className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#F3EFE6]">{g.genre}</span>
                <div className="flex items-center gap-3">
                  <span className="font-mono-num text-[#A6A096]">
                    {g.count} rated
                  </span>
                  <span className="font-mono-num rounded bg-[#0E0E11] px-2 py-0.5 text-[#34C77B]">
                    {g.avgRating.toFixed(2)}★
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Reviews / Diary / Lists Tabs */}
      <section>
        <div className="mb-4 flex items-center gap-2 border-b border-[#2A2A34] pb-2">
          {(
            [
              { key: 'reviews', label: `Ratings & Reviews (${recentReviews.length})` },
              { key: 'diary', label: `Listening Diary (${diary.length})` },
              { key: 'lists', label: `Curated Lists (${lists.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`cursor-pointer rounded-md px-3.5 py-1.5 text-sm font-medium ${
                tab === t.key
                  ? 'bg-[#E5A93C] font-semibold text-[#0E0E11]'
                  : 'text-[#A6A096] hover:text-[#F3EFE6]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'reviews' && (
          <div className="grid gap-3 md:grid-cols-2">
            {recentReviews.map((rev) => (
              <Link
                key={rev._id}
                to={`/albums/${rev.album.slug}`}
                className="flex gap-3 rounded-md border border-[#2A2A34] bg-[#16161B] p-3.5 hover:border-[#E5A93C]/50"
              >
                <AlbumArtwork
                  title={rev.album.title}
                  artist={rev.album.artist}
                  releaseYear={rev.album.releaseYear}
                  coverArt={rev.album.coverArt}
                  coverImageUrl={rev.album.coverImageUrl}
                  compact
                  className="h-16 w-16 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display truncate text-sm font-semibold text-[#F3EFE6]">
                      {rev.album.title}
                    </h3>
                    <HalfStarRating value={rev.rating} readOnly size="sm" />
                  </div>
                  <p className="text-xs text-[#A6A096]">
                    {rev.album.artist} · {rev.album.releaseYear}
                  </p>
                  {rev.reviewText && (
                    <p className="mt-1.5 line-clamp-2 text-xs text-[#A6A096]">
                      {rev.reviewText}
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}

        {tab === 'diary' && (
          <div className="space-y-2">
            {diary.map((entry) => (
              <div
                key={entry._id}
                className="flex items-center justify-between rounded-md border border-[#2A2A34] bg-[#16161B] px-4 py-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono-num w-24 shrink-0 text-xs text-[#767169]">
                    {new Date(entry.listenedOn).toLocaleDateString()}
                  </span>
                  <Link to={`/albums/${entry.album.slug}`} className="shrink-0">
                    <AlbumArtwork
                      title={entry.album.title}
                      artist={entry.album.artist}
                      releaseYear={entry.album.releaseYear}
                      coverArt={entry.album.coverArt}
                      coverImageUrl={entry.album.coverImageUrl}
                      compact
                      className="h-10 w-10"
                    />
                  </Link>
                  <div className="min-w-0">
                    <Link
                      to={`/albums/${entry.album.slug}`}
                      className="font-display block truncate text-sm font-semibold text-[#F3EFE6] hover:text-[#E5A93C]"
                    >
                      {entry.album.title}
                    </Link>
                    <p className="truncate text-xs text-[#A6A096]">
                      {entry.album.artist} · {entry.format}
                      {entry.isRelisten ? ' · Relisten' : ''}
                    </p>
                  </div>
                </div>
                {entry.rating && (
                  <HalfStarRating value={entry.rating} readOnly size="sm" />
                )}
              </div>
            ))}
          </div>
        )}

        {tab === 'lists' && (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {lists.map((list) => (
              <Link
                key={list._id}
                to={`/lists/${list.slug}`}
                className="rounded-md border border-[#2A2A34] bg-[#16161B] p-4 hover:border-[#E5A93C]/50"
              >
                <div className="grid grid-cols-4 gap-1.5">
                  {list.items.slice(0, 4).map((it) => (
                    <AlbumArtwork
                      key={it.album._id}
                      title={it.album.title}
                      artist={it.album.artist}
                      releaseYear={it.album.releaseYear}
                      coverArt={it.album.coverArt}
                      coverImageUrl={it.album.coverImageUrl}
                      compact
                    />
                  ))}
                </div>
                <h3 className="font-display mt-3 flex items-center gap-1.5 text-base font-bold text-[#F3EFE6]">
                  <ListMusic size={15} className="text-[#E5A93C]" />
                  {list.title}
                </h3>
                <p className="font-mono-num mt-1 text-xs text-[#A6A096]">
                  {list.items.length} albums · {list.likesCount} likes
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Edit Top 4 Modal */}
      {editingTop4 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-lg border border-[#2A2A34] bg-[#16161B] p-6">
            <div className="flex items-center justify-between border-b border-[#2A2A34] pb-3">
              <h3 className="font-display text-lg font-bold text-[#F3EFE6]">
                Curate Your Top 4 Favorite Albums
              </h3>
              <button
                type="button"
                onClick={() => setEditingTop4(false)}
                className="cursor-pointer text-[#A6A096] hover:text-[#F3EFE6]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-4 gap-2">
              {[0, 1, 2, 3].map((slot) => {
                const alb = top4Draft[slot];
                return (
                  <div
                    key={slot}
                    className="relative rounded border border-[#2A2A34] bg-[#0E0E11] p-1.5"
                  >
                    {alb ? (
                      <>
                        <AlbumArtwork
                          title={alb.title}
                          artist={alb.artist}
                          releaseYear={alb.releaseYear}
                          coverArt={alb.coverArt}
                          coverImageUrl={alb.coverImageUrl}
                          compact
                        />
                        <p className="mt-1 truncate text-[11px] font-medium text-[#F3EFE6]">
                          {alb.title}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            setTop4Draft((prev) =>
                              prev.filter((a) => a._id !== alb._id)
                            )
                          }
                          className="absolute right-2 top-2 cursor-pointer rounded-full bg-black/80 p-0.5 text-[#F3EFE6] hover:text-[#E05252]"
                        >
                          <X size={12} />
                        </button>
                      </>
                    ) : (
                      <div className="flex aspect-square items-center justify-center text-xs text-[#767169]">
                        Empty #{slot + 1}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-4">
              <div className="relative">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#767169]"
                />
                <input
                  type="text"
                  value={albumSearchQ}
                  onChange={(e) => setAlbumSearchQ(e.target.value)}
                  placeholder="Search live metadata to pin to Top 4..."
                  className="w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] py-2 pl-9 pr-3 text-sm text-[#F3EFE6]"
                />
              </div>
              <div className="mt-2 max-h-48 space-y-1 overflow-y-auto rounded-md border border-[#2A2A34] bg-[#0E0E11] p-1.5">
                {albumSearching ? (
                  <div className="flex items-center justify-center gap-2 py-4 text-xs text-[#A6A096]">
                    <Loader2 size={14} className="animate-spin text-[#34C77B]" />
                    Searching live metadata...
                  </div>
                ) : albumSearchResults.length === 0 ? (
                  <p className="py-4 text-center text-xs text-[#767169]">
                    {albumSearchQ.trim().length < 2
                      ? 'Type at least 2 characters to search any album'
                      : 'No matches found'}
                  </p>
                ) : (
                  albumSearchResults.map((item) => {
                    const selected = top4Draft.some(
                      (d) =>
                        d._id === item.existingAlbumId ||
                        (d.title.toLowerCase() === item.title.toLowerCase() &&
                          d.artist.toLowerCase() === item.artist.toLowerCase())
                    );
                    const busy = importingTop4Id === item.externalId;
                    return (
                      <button
                        key={`${item.provider}:${item.externalId}`}
                        type="button"
                        disabled={Boolean(importingTop4Id)}
                        onClick={async () => {
                          if (selected) {
                            setTop4Draft((prev) =>
                              prev.filter(
                                (d) =>
                                  d._id !== item.existingAlbumId &&
                                  !(
                                    d.title.toLowerCase() === item.title.toLowerCase() &&
                                    d.artist.toLowerCase() === item.artist.toLowerCase()
                                  )
                              )
                            );
                            return;
                          }
                          if (top4Draft.length >= 4) {
                            toast.info('Remove one album first (max 4)');
                            return;
                          }
                          setImportingTop4Id(item.externalId);
                          try {
                            const res = await apiFetch<{ album: AlbumSummary }>(
                              '/api/metadata/import',
                              {
                                method: 'POST',
                                body: JSON.stringify({
                                  provider: item.provider,
                                  externalId: item.externalId,
                                }),
                              }
                            );
                            setTop4Draft((prev) =>
                              prev.some((d) => d._id === res.album._id)
                                ? prev
                                : [...prev, res.album]
                            );
                          } catch (err: any) {
                            toast.error(err.message || 'Could not import album');
                          } finally {
                            setImportingTop4Id(null);
                          }
                        }}
                        className="flex w-full cursor-pointer items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs hover:bg-[#1F1F26] disabled:opacity-60"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          {item.coverImageUrl && (
                            <img
                              src={item.coverImageUrl}
                              alt={item.title}
                              className="h-7 w-7 shrink-0 rounded-sm object-cover"
                            />
                          )}
                          <span className="truncate text-[#F3EFE6]">
                            {item.title}{' '}
                            <span className="text-[#A6A096]">
                              — {item.artist} ({item.releaseYear})
                            </span>
                          </span>
                        </div>
                        {busy ? (
                          <Loader2 size={13} className="shrink-0 animate-spin text-[#34C77B]" />
                        ) : selected ? (
                          <Check size={14} className="shrink-0 text-[#34C77B]" />
                        ) : (
                          <span className="shrink-0 text-[11px] font-semibold text-[#34C77B]">
                            Pin
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingTop4(false)}
                className="cursor-pointer rounded-md border border-[#2A2A34] px-4 py-2 text-sm text-[#A6A096]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingTop4}
                onClick={handleSaveTopFour}
                className="cursor-pointer rounded-md bg-[#E5A93C] px-4 py-2 text-sm font-semibold text-[#0E0E11]"
              >
                {savingTop4 ? 'Saving...' : 'Save Top 4'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
