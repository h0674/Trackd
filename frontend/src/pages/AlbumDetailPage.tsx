import { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import {
  BookmarkPlus,
  Check,
  Clock,
  Disc3,
  ExternalLink,
  Heart,
  Loader2,
  Pin,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { AlbumSummary, ReviewItem } from '../types';
import { AlbumArtwork } from '../components/album/AlbumArtwork';
import { ScoreBadge } from '../components/album/ScoreBadge';
import { HalfStarRating } from '../components/album/HalfStarRating';
import { AlbumCard } from '../components/album/AlbumCard';

interface AlbumDetailResponse {
  album: AlbumSummary;
  relatedAlbums: AlbumSummary[];
  viewerState: {
    review: ReviewItem | null;
    diaryLogCount: number;
    inTopFour: boolean;
  } | null;
}

export function AlbumDetailPage({
  onLogAlbum,
}: {
  onLogAlbum: (album: AlbumSummary) => void;
}) {
  const { slug } = useParams<{ slug: string }>();
  const { user, refreshUser } = useAuth();

  const [detail, setDetail] = useState<AlbumDetailResponse | null>(null);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [roleTab, setRoleTab] = useState<'all' | 'critic' | 'audience'>('all');
  const [histMode, setHistMode] = useState<'all' | 'critics' | 'audience'>('all');
  const [loading, setLoading] = useState(true);

  // Composer state
  const [myRating, setMyRating] = useState<number>(4);
  const [myText, setMyText] = useState('');
  const [myFavTrack, setMyFavTrack] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [enriching, setEnriching] = useState(false);

  const loadData = useCallback(async () => {
    if (!slug) return;
    try {
      const [albumRes, revRes] = await Promise.all([
        apiFetch<AlbumDetailResponse>(`/api/albums/${slug}`),
        apiFetch<{ items: ReviewItem[] }>(
          `/api/albums/${slug}/reviews?role=${roleTab}&limit=40`
        ),
      ]);
      setDetail(albumRes);
      setReviews(revRes.items);
      if (albumRes.viewerState?.review) {
        setMyRating(albumRes.viewerState.review.rating);
        setMyText(albumRes.viewerState.review.reviewText || '');
        setMyFavTrack(albumRes.viewerState.review.favoriteTrack || '');
      }
    } catch {
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, [slug, roleTab]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slug) return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/albums/${slug}/reviews`, {
        method: 'PUT',
        body: JSON.stringify({
          rating: myRating,
          reviewText: myText,
          favoriteTrack: myFavTrack || undefined,
        }),
      });
      toast.success('Rating & liner notes saved');
      await loadData();
    } catch (err: any) {
      toast.error(err.message || 'Could not save review');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleLike = async (reviewId: string) => {
    if (!user) {
      toast.info('Sign in to like reviews');
      return;
    }
    try {
      const res = await apiFetch<{ liked: boolean; likesCount: number }>(
        `/api/reviews/${reviewId}/like`,
        { method: 'POST' }
      );
      setReviews((prev) =>
        prev.map((r) =>
          r._id === reviewId
            ? { ...r, likedByViewer: res.liked, likesCount: res.likesCount }
            : r
        )
      );
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    try {
      await apiFetch(`/api/reviews/${reviewId}`, { method: 'DELETE' });
      toast.success('Review removed');
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handlePinToTopFour = async () => {
    if (!user || !detail) return;
    const current = (user.topFourAlbums ?? []).map((a) => a._id);
    const id = detail.album._id;
    let next: string[];
    if (current.includes(id)) {
      next = current.filter((x) => x !== id);
    } else if (current.length < 4) {
      next = [...current, id];
    } else {
      next = [...current.slice(0, 3), id];
      toast.info('Replaced slot #4 in your Top 4 Favorite Albums');
    }

    try {
      await apiFetch('/api/users/me/top-four', {
        method: 'PUT',
        body: JSON.stringify({ albumIds: next }),
      });
      await refreshUser();
      await loadData();
      toast.success(
        current.includes(id)
          ? 'Removed from your Top 4'
          : 'Pinned to your Profile Top 4'
      );
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleEnrichMetadata = async () => {
    if (!slug) return;
    setEnriching(true);
    try {
      const res = await apiFetch<{ album: AlbumSummary; provider: string }>(
        `/api/metadata/enrich/${slug}`,
        { method: 'POST' }
      );
      toast.success(
        `Fetched cover art & ${res.album.tracklist?.length ?? 0} tracks (${res.provider})`
      );
      await loadData();
    } catch (err: any) {
      toast.error(err.message || 'Could not fetch external metadata');
    } finally {
      setEnriching(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="h-80 animate-pulse rounded-lg border border-[#2A2A34] bg-[#16161B]" />
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6">
        <h1 className="font-display text-2xl font-bold text-[#F3EFE6]">
          Album not found
        </h1>
        <Link to="/albums" className="mt-3 inline-block text-sm text-[#E5A93C] hover:underline">
          Return to Catalog
        </Link>
      </div>
    );
  }

  const { album, relatedAlbums, viewerState } = detail;
  const spread = album.stats.scoreSpread;

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6">
      {/* Header Banner */}
      <section className="relative overflow-hidden rounded-lg border border-[#2A2A34] bg-[#16161B] p-6 sm:p-8">
        <div
          className="pointer-events-none absolute -left-16 -top-24 h-72 w-72 rounded-full opacity-20 blur-3xl"
          style={{ backgroundColor: album.coverArt.accentColor }}
        />
        <div className="relative grid gap-8 lg:grid-cols-[290px_1fr]">
          <div>
            <AlbumArtwork
              title={album.title}
              artist={album.artist}
              releaseYear={album.releaseYear}
              coverArt={album.coverArt}
              coverImageUrl={album.coverImageUrl}
            />
          </div>

          <div className="flex flex-col justify-between gap-5">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#A6A096]">
                <span className="font-mono-num rounded border border-[#2A2A34] bg-[#0E0E11] px-2 py-0.5 text-[#E5A93C]">
                  {album.coverArt.labelCode}
                </span>
                <span>{album.label}</span>
                <span>·</span>
                <span className="font-mono-num inline-flex items-center gap-1">
                  <Clock size={12} /> {album.runtimeMinutes} min
                </span>
              </div>

              <h1 className="font-display mt-2 text-3xl font-bold text-[#F3EFE6] sm:text-4xl">
                {album.title}
              </h1>
              <p className="mt-1 text-lg text-[#A6A096]">
                {album.artist} · <span className="font-mono-num">{album.releaseYear}</span>
              </p>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {album.genres.map((g) => (
                  <Link
                    key={g}
                    to={`/charts?genre=${encodeURIComponent(g)}`}
                    className="rounded border border-[#2A2A34] bg-[#0E0E11] px-2.5 py-0.5 text-xs font-medium text-[#F3EFE6] hover:border-[#E5A93C]"
                  >
                    {g}
                  </Link>
                ))}
                {(album.secondaryGenres ?? []).map((sg) => (
                  <span
                    key={sg}
                    className="rounded border border-[#2A2A34]/60 bg-[#0E0E11]/50 px-2 py-0.5 text-xs text-[#767169]"
                  >
                    {sg}
                  </span>
                ))}
              </div>

              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#A6A096]">
                {album.description}
              </p>
            </div>

            {/* Dual Critic vs Audience Scores + Actions */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-stretch gap-3">
                <ScoreBadge
                  label="Verified Critics"
                  score={album.stats.criticScore}
                  count={album.stats.criticCount}
                  variant="critic"
                />
                <ScoreBadge
                  label="Audience Score"
                  score={album.stats.audienceScore}
                  count={album.stats.audienceCount}
                  variant="audience"
                />
                {spread !== null && (
                  <div className="flex flex-col justify-center rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3.5 py-2">
                    <span className="text-[11px] text-[#767169]">Critic–Audience Delta</span>
                    <span
                      className={`font-mono-num mt-0.5 text-lg font-semibold ${
                        Math.abs(spread) <= 6
                          ? 'text-[#F3EFE6]'
                          : spread > 0
                          ? 'text-[#E5A93C]'
                          : 'text-[#34C77B]'
                      }`}
                    >
                      {spread > 0 ? `+${spread}` : spread}{' '}
                      <span className="text-xs font-normal text-[#A6A096]">
                        {Math.abs(spread) <= 6
                          ? 'Consensus'
                          : spread > 0
                          ? 'Critics Higher'
                          : 'Audience Higher'}
                      </span>
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {user ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onLogAlbum(album)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#34C77B] px-4 py-2 text-sm font-semibold text-[#0E0E11] hover:bg-[#3FD688]"
                    >
                      <Disc3 size={15} />
                      Log to Diary
                      {viewerState && viewerState.diaryLogCount > 0 && (
                        <span className="font-mono-num rounded bg-[#0E0E11]/20 px-1.5 py-0.2 text-xs">
                          {viewerState.diaryLogCount}×
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handlePinToTopFour}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3.5 py-2 text-sm font-medium ${
                        viewerState?.inTopFour
                          ? 'border-[#E5A93C] bg-[#E5A93C]/15 text-[#E5A93C]'
                          : 'border-[#2A2A34] bg-[#0E0E11] text-[#F3EFE6] hover:border-[#E5A93C]/60'
                      }`}
                    >
                      {viewerState?.inTopFour ? <Check size={15} /> : <Pin size={15} />}
                      {viewerState?.inTopFour ? 'In Top 4' : 'Pin to Top 4'}
                    </button>

                    <Link
                      to="/lists/new"
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3.5 py-2 text-sm font-medium text-[#A6A096] hover:text-[#F3EFE6]"
                    >
                      <BookmarkPlus size={15} /> Add to List
                    </Link>

                    {!album.coverImageUrl && (
                      <button
                        type="button"
                        disabled={enriching}
                        onClick={handleEnrichMetadata}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#34C77B]/40 bg-[#34C77B]/10 px-3.5 py-2 text-sm font-medium text-[#34C77B] hover:bg-[#34C77B]/20 disabled:opacity-50"
                      >
                        {enriching ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Sparkles size={14} />
                        )}
                        {enriching ? 'Fetching...' : 'Fetch Cover & Full Tracklist'}
                      </button>
                    )}

                  </>
                ) : (
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#E5A93C] px-4 py-2 text-sm font-semibold text-[#0E0E11]"
                  >
                    Sign in to Rate &amp; Log
                  </Link>
                )}

                {album.spotifyUrl && (
                  <a
                    href={album.spotifyUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#34C77B]/40 bg-[#0E0E11] px-3.5 py-2 text-sm font-medium text-[#34C77B] hover:border-[#34C77B]"
                  >
                    Open on Spotify <ExternalLink size={14} />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content: Rating Histogram + Tracklist | Reviews & Composer */}
      <div className="grid gap-8 lg:grid-cols-12">
        <aside className="space-y-6 lg:col-span-5">
          {/* Distribution Histogram */}
          <div className="rounded-lg border border-[#2A2A34] bg-[#16161B] p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#F3EFE6]">
                Rating Distribution
              </h2>
              <div className="inline-flex rounded border border-[#2A2A34] bg-[#0E0E11] p-0.5 text-xs">
                {(['all', 'critics', 'audience'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setHistMode(m)}
                    className={`cursor-pointer rounded px-2 py-1 capitalize ${
                      histMode === m
                        ? 'bg-[#1F1F26] font-semibold text-[#F3EFE6]'
                        : 'text-[#A6A096]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={album.stats.histogram}>
                  <XAxis
                    dataKey="rating"
                    tick={{ fill: '#A6A096', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(255,255,255,0.04)' }}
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
                  <Bar dataKey={histMode} radius={[3, 3, 0, 0]}>
                    {album.stats.histogram.map((entry) => (
                      <Cell
                        key={entry.rating}
                        fill={
                          histMode === 'critics'
                            ? '#E5A93C'
                            : histMode === 'audience'
                            ? '#34C77B'
                            : entry.rating >= 4
                            ? '#34C77B'
                            : '#E5A93C'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Tracklist */}
          <div className="rounded-lg border border-[#2A2A34] bg-[#16161B] p-5">
            <h2 className="font-display text-lg font-bold text-[#F3EFE6]">
              Tracklist
            </h2>
            <div className="mt-3 divide-y divide-[#2A2A34]">
              {(album.tracklist ?? []).map((track) => (
                <div
                  key={track.number}
                  className="flex items-center justify-between py-2.5 text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono-num w-5 text-xs text-[#767169]">
                      {String(track.number).padStart(2, '0')}
                    </span>
                    <span className="truncate text-[#F3EFE6]">{track.title}</span>
                    {track.isHighlight && (
                      <span
                        title="Standout track"
                        className="inline-flex items-center gap-0.5 rounded bg-[#E5A93C]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#E5A93C]"
                      >
                        <Sparkles size={10} /> Highlight
                      </span>
                    )}
                  </div>
                  <span className="font-mono-num ml-3 text-xs text-[#A6A096]">
                    {track.duration}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Reviews Section */}
        <section className="space-y-6 lg:col-span-7">
          {user && (
            <form
              onSubmit={handleSaveReview}
              className="rounded-lg border border-[#2A2A34] bg-[#16161B] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-[#F3EFE6]">
                  {viewerState?.review ? 'Update Your Rating & Review' : 'Rate & Review'}
                </h2>
                <div className="flex items-center gap-2.5">
                  <HalfStarRating
                    value={myRating}
                    onChange={setMyRating}
                    size="lg"
                    accent={user.role === 'critic' ? 'amber' : 'emerald'}
                  />
                  <span className="font-mono-num text-base font-semibold text-[#F3EFE6]">
                    {myRating.toFixed(1)}
                  </span>
                </div>
              </div>

              <div className="mt-3 space-y-3">
                <textarea
                  rows={3}
                  value={myText}
                  onChange={(e) => setMyText(e.target.value)}
                  placeholder="Write your liner notes... (optional for star-only ratings)"
                  className="w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3.5 py-2.5 text-sm text-[#F3EFE6] placeholder-[#767169]"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-col">
                    <input
                      type="text"
                      list="album-tracklist-options"
                      value={myFavTrack}
                      onChange={(e) => setMyFavTrack(e.target.value)}
                      placeholder="Favorite track (optional)"
                      className="w-60 rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3 py-1.5 text-sm text-[#F3EFE6] placeholder-[#767169]"
                    />
                    <datalist id="album-tracklist-options">
                      {(album.tracklist ?? []).map((tr) => (
                        <option key={tr.number} value={tr.title}>
                          {tr.number}. {tr.title} ({tr.duration})
                        </option>
                      ))}
                    </datalist>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="cursor-pointer rounded-md bg-[#E5A93C] px-4 py-2 text-sm font-semibold text-[#0E0E11] hover:bg-[#EEB752] disabled:opacity-50"
                  >
                    {submitting
                      ? 'Saving...'
                      : viewerState?.review
                      ? 'Update Review'
                      : 'Publish Review'}
                  </button>
                </div>
              </div>
            </form>
          )}

          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#2A2A34] pb-2.5">
              <h2 className="font-display text-xl font-bold text-[#F3EFE6]">
                Reviews ({reviews.length})
              </h2>
              <div className="inline-flex rounded-md border border-[#2A2A34] bg-[#16161B] p-0.5 text-xs">
                {(
                  [
                    { key: 'all', label: 'All' },
                    { key: 'critic', label: 'Verified Critics' },
                    { key: 'audience', label: 'Audience' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setRoleTab(tab.key)}
                    className={`cursor-pointer rounded px-3 py-1.5 font-medium ${
                      roleTab === tab.key
                        ? 'bg-[#1F1F26] text-[#F3EFE6]'
                        : 'text-[#A6A096] hover:text-[#F3EFE6]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {reviews.length === 0 ? (
              <div className="rounded-md border border-[#2A2A34] bg-[#16161B] p-8 text-center text-sm text-[#A6A096]">
                No reviews in this filter yet. Be the first to share liner notes.
              </div>
            ) : (
              <div className="space-y-3">
                {reviews.map((rev) => {
                  const isCritic = rev.authorRoleSnapshot === 'critic';
                  const canDelete =
                    user &&
                    (user._id === rev.user._id || user.role === 'moderator');
                  return (
                    <article
                      key={rev._id}
                      className="rounded-md border border-[#2A2A34] bg-[#16161B] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <Link
                            to={`/u/${rev.user.username}`}
                            className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-[#0E0E11]"
                            style={{ backgroundColor: rev.user.avatarColor }}
                          >
                            {rev.user.displayName.charAt(0).toUpperCase()}
                          </Link>
                          <div>
                            <div className="flex items-center gap-2">
                              <Link
                                to={`/u/${rev.user.username}`}
                                className="text-sm font-semibold text-[#F3EFE6] hover:text-[#E5A93C]"
                              >
                                {rev.user.displayName}
                              </Link>
                              {isCritic && (
                                <span className="rounded bg-[#E5A93C]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#E5A93C]">
                                  {rev.user.criticPublication || 'Verified Critic'}
                                </span>
                              )}
                            </div>
                            <p className="font-mono-num text-[11px] text-[#767169]">
                              @{rev.user.username} ·{' '}
                              {new Date(rev.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <HalfStarRating
                            value={rev.rating}
                            readOnly
                            size="sm"
                            accent={isCritic ? 'amber' : 'emerald'}
                          />
                          <span className="font-mono-num text-sm font-semibold text-[#F3EFE6]">
                            {rev.rating.toFixed(1)}
                          </span>
                        </div>
                      </div>

                      {rev.reviewText && (
                        <p className="mt-3 text-sm leading-relaxed text-[#F3EFE6]/90">
                          {rev.reviewText}
                        </p>
                      )}

                      <div className="mt-3 flex items-center justify-between text-xs text-[#A6A096]">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleToggleLike(rev._id)}
                            className={`inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 transition ${
                              rev.likedByViewer
                                ? 'bg-[#E05252]/15 text-[#E05252]'
                                : 'hover:bg-[#1F1F26] hover:text-[#F3EFE6]'
                            }`}
                          >
                            <Heart
                              size={13}
                              fill={rev.likedByViewer ? '#E05252' : 'none'}
                            />
                            <span className="font-mono-num">{rev.likesCount}</span>
                          </button>
                          {rev.favoriteTrack && (
                            <span className="text-[#767169]">
                              Standout:{' '}
                              <span className="text-[#A6A096]">{rev.favoriteTrack}</span>
                            </span>
                          )}
                        </div>

                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeleteReview(rev._id)}
                            className="inline-flex cursor-pointer items-center gap-1 text-[#767169] hover:text-[#E05252]"
                          >
                            <Trash2 size={13} /> Remove
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Related Albums */}
      {relatedAlbums.length > 0 && (
        <section>
          <h2 className="font-display mb-4 border-b border-[#2A2A34] pb-2 text-xl font-bold text-[#F3EFE6]">
            More in {album.genres[0]}
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {relatedAlbums.map((rel) => (
              <AlbumCard key={rel._id} album={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
