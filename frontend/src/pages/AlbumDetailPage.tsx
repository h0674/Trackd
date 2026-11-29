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
  Heart,
  Loader2,
  Pin,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useAddToList } from '../context/AddToListContext';
import type { AlbumSummary, ReviewItem } from '../types';
import { AlbumArtwork } from '../components/album/AlbumArtwork';
import { ScoreBadge } from '../components/album/ScoreBadge';
import { HalfStarRating } from '../components/album/HalfStarRating';
import { AlbumCard } from '../components/album/AlbumCard';
import { StreamingLinksBar } from '../components/album/StreamingLinksBar';
import { ItemOptionsMenu } from '../components/lists/ItemOptionsMenu';

interface AlbumDetailResponse {
  album: AlbumSummary;
  relatedAlbums: AlbumSummary[];
  viewerState: {
    review: ReviewItem | null;
    diaryLogCount: number;
    inTopFour: boolean;
  } | null;
}

function parseDurationSeconds(dur: string): number {
  const parts = dur.split(':').map(Number);
  if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
    return parts[0] * 60 + parts[1];
  }
  return 180;
}

export function AlbumDetailPage({
  onLogAlbum,
}: {
  onLogAlbum: (album: AlbumSummary) => void;
}) {
  const { slug } = useParams<{ slug: string }>();
  const { user, refreshUser } = useAuth();
  const { openAddToList } = useAddToList();

  const [detail, setDetail] = useState<AlbumDetailResponse | null>(null);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [sortTab, setSortTab] = useState<'popular' | 'recent' | 'highest' | 'lowest'>('popular');
  const [loading, setLoading] = useState(true);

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
          `/api/albums/${slug}/reviews?sort=${sortTab}&limit=40`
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
  }, [slug, sortTab]);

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
      toast.success('Rating & review saved');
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
        `Updated cover art & ${res.album.tracklist?.length ?? 0} tracks`
      );
      await loadData();
    } catch (err: any) {
      toast.error(err.message || 'Could not fetch tracklist details');
    } finally {
      setEnriching(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="h-80 animate-pulse rounded-2xl border border-[#242433] bg-[#14141C]" />
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6">
        <h1 className="font-display text-2xl font-bold text-[#F5F3EE]">
          Release not found
        </h1>
        <Link to="/albums" className="mt-3 inline-block text-sm text-[#FF3D5A] hover:underline">
          Return to Catalog
        </Link>
      </div>
    );
  }

  const { album, relatedAlbums, viewerState } = detail;
  const userScore = album.stats.userScore ?? album.stats.audienceScore ?? null;
  const tracks = album.tracklist ?? [];
  const maxTrackSeconds = Math.max(
    1,
    ...tracks.map((tr) => parseDurationSeconds(tr.duration))
  );

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6">
      {/* Stage-Lit Header Banner */}
      <section
        className="relative overflow-hidden rounded-2xl border border-[#242433] p-6 sm:p-8"
        style={{
          background:
            'radial-gradient(circle at 14% 35%, rgba(255, 61, 90, 0.14), transparent 44%), #14141C',
        }}
      >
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
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#A9A6B3]">
                <span className="font-mono-num rounded-md border border-[#242433] bg-[#0A0A0E] px-2 py-0.5 text-[#FF3D5A]">
                  {album.releaseType === 'song' ? 'SONG' : album.coverArt.labelCode}
                </span>
                <span>{album.label}</span>
                <span>·</span>
                <span className="font-mono-num inline-flex items-center gap-1">
                  <Clock size={12} /> {album.runtimeMinutes} min
                </span>
              </div>

              <h1 className="font-display mt-2 text-3xl font-extrabold text-[#F5F3EE] sm:text-4xl">
                {album.title}
              </h1>
              <p className="mt-1 text-lg text-[#A9A6B3]">
                {album.artist} · <span className="font-mono-num">{album.releaseYear}</span>
              </p>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {album.genres.map((g) => (
                  <Link
                    key={g}
                    to={`/charts?view=community&genre=${encodeURIComponent(g)}`}
                    className="rounded-full border border-[#242433] bg-[#0A0A0E] px-3 py-0.5 text-xs font-medium text-[#F5F3EE] hover:border-[#FF3D5A]"
                  >
                    {g}
                  </Link>
                ))}
                {(album.secondaryGenres ?? []).map((sg) => (
                  <span
                    key={sg}
                    className="rounded-full border border-[#242433]/60 bg-[#0A0A0E]/60 px-2.5 py-0.5 text-xs text-[#8D8A9B]"
                  >
                    {sg}
                  </span>
                ))}
              </div>

              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#A9A6B3]">
                {album.description}
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex flex-wrap items-stretch gap-3">
                <ScoreBadge
                  label="User Rating"
                  score={userScore}
                  avgStars={album.stats.overallAvgStars}
                  count={album.stats.totalRatings}
                />
              </div>

              {/* Music Streaming Platform Links */}
              <StreamingLinksBar
                title={album.title}
                artist={album.artist}
                spotifyUrl={album.spotifyUrl}
                appleMusicUrl={album.appleMusicUrl}
              />

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {user ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onLogAlbum(album)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#38E08D] px-4 py-2 text-sm font-bold text-[#0A0A0E] hover:bg-[#49EB9B]"
                    >
                      <Disc3 size={15} />
                      Log to Diary
                      {viewerState && viewerState.diaryLogCount > 0 && (
                        <span className="font-mono-num rounded-full bg-[#0A0A0E]/20 px-1.5 py-0.2 text-xs">
                          {viewerState.diaryLogCount}×
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handlePinToTopFour}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium ${
                        viewerState?.inTopFour
                          ? 'border-[#FF3D5A] bg-[#FF3D5A]/15 text-[#FF3D5A]'
                          : 'border-[#242433] bg-[#0A0A0E] text-[#F5F3EE] hover:border-[#FF3D5A]/60'
                      }`}
                    >
                      {viewerState?.inTopFour ? <Check size={15} /> : <Pin size={15} />}
                      {viewerState?.inTopFour ? 'In Top 4' : 'Pin to Top 4'}
                    </button>

                    <button
                      type="button"
                      onClick={() => openAddToList({ type: 'album', album })}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#242433] bg-[#0A0A0E] px-3.5 py-2 text-sm font-medium text-[#A9A6B3] hover:text-[#F5F3EE]"
                    >
                      <BookmarkPlus size={15} /> Add to List
                    </button>

                    {!album.coverImageUrl && (
                      <button
                        type="button"
                        disabled={enriching}
                        onClick={handleEnrichMetadata}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#38E08D]/40 bg-[#38E08D]/10 px-3.5 py-2 text-sm font-medium text-[#38E08D] hover:bg-[#38E08D]/20 disabled:opacity-50"
                      >
                        {enriching ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : null}
                        {enriching ? 'Fetching...' : 'Fetch Cover & Full Tracklist'}
                      </button>
                    )}
                  </>
                ) : (
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#FF3D5A] px-5 py-2 text-sm font-semibold text-white"
                  >
                    Sign in to Rate &amp; Log
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="grid gap-8 lg:grid-cols-12">
        <aside className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-[#242433] bg-[#14141C] p-5">
            <h2 className="font-display text-lg font-bold text-[#F5F3EE]">
              User Rating Distribution
            </h2>

            <div className="mt-4 h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={album.stats.histogram}>
                  <XAxis
                    dataKey="rating"
                    tick={{ fill: '#A9A6B3', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                    contentStyle={{
                      backgroundColor: '#0A0A0E',
                      borderColor: '#242433',
                      borderRadius: '8px',
                      color: '#F5F3EE',
                      fontSize: '12px',
                    }}
                    itemStyle={{ color: '#F5F3EE' }}
                    labelStyle={{ color: '#38E08D', fontWeight: 600 }}
                  />
                  <Bar dataKey="all" radius={[4, 4, 0, 0]}>
                    {album.stats.histogram.map((entry) => (
                      <Cell
                        key={entry.rating}
                        fill={entry.rating >= 4 ? '#38E08D' : '#FF3D5A'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Tracklist with subtle duration proportion bars */}
          <div className="rounded-2xl border border-[#242433] bg-[#14141C] p-5">
            <h2 className="font-display text-lg font-bold text-[#F5F3EE]">
              Tracklist ({tracks.length})
            </h2>
            <div className="mt-3 divide-y divide-[#242433]">
              {tracks.map((track) => {
                const durPct = Math.max(
                  10,
                  Math.round(
                    (parseDurationSeconds(track.duration) / maxTrackSeconds) * 100
                  )
                );
                return (
                  <div key={track.number} className="py-2.5 text-sm">
                    <div className="flex items-center justify-between">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="font-mono-num w-5 text-xs text-[#8D8A9B]">
                          {String(track.number).padStart(2, '0')}
                        </span>
                        <span className="truncate font-medium text-[#F5F3EE]">
                          {track.title}
                        </span>
                        {track.isHighlight && (
                          <span
                            title="Standout track"
                            className="inline-flex shrink-0 items-center rounded-full bg-[#FF3D5A]/15 px-2 py-0.5 text-[10px] font-semibold text-[#FF3D5A]"
                          >
                            Peak
                          </span>
                        )}
                      </div>
                      <div className="ml-3 flex items-center gap-1.5">
                        <span className="font-mono-num text-xs text-[#A9A6B3]">
                          {track.duration}
                        </span>
                        <ItemOptionsMenu
                          target={{
                            type: 'album',
                            album,
                            defaultNote: tracks.length > 1 ? `Track: ${track.title}` : '',
                          }}
                        />
                      </div>
                    </div>
                    <div className="mt-1.5 pl-8">
                      <div className="h-0.5 w-full overflow-hidden rounded-full bg-[#242433]">
                        <div
                          className={`h-full ${
                            track.isHighlight ? 'bg-[#FF3D5A]/70' : 'bg-[#38E08D]/45'
                          }`}
                          style={{ width: `${durPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Reviews & Composer */}
        <section className="space-y-6 lg:col-span-7">
          {user && (
            <form
              onSubmit={handleSaveReview}
              className="rounded-2xl border border-[#242433] bg-[#14141C] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-[#F5F3EE]">
                  {viewerState?.review ? 'Update Your Rating & Review' : 'Rate & Review'}
                </h2>
                <div className="flex items-center gap-2.5">
                  <HalfStarRating
                    value={myRating}
                    onChange={setMyRating}
                    size="lg"
                    accent="emerald"
                  />
                  <span className="font-mono-num text-base font-bold text-[#F5F3EE]">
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
                  className="w-full rounded-xl border border-[#242433] bg-[#0A0A0E] px-3.5 py-2.5 text-sm text-[#F5F3EE] placeholder-[#8D8A9B]"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <input
                      type="text"
                      list="album-tracklist-options"
                      value={myFavTrack}
                      onChange={(e) => setMyFavTrack(e.target.value)}
                      placeholder="Favorite track (optional)"
                      className="w-60 rounded-lg border border-[#242433] bg-[#0A0A0E] px-3 py-1.5 text-sm text-[#F5F3EE] placeholder-[#8D8A9B]"
                    />
                    <datalist id="album-tracklist-options">
                      {tracks.map((tr) => (
                        <option key={tr.number} value={tr.title}>
                          {tr.number}. {tr.title} ({tr.duration})
                        </option>
                      ))}
                    </datalist>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="cursor-pointer rounded-full bg-[#FF3D5A] px-5 py-2 text-sm font-semibold text-white hover:bg-[#FF556E] disabled:opacity-50"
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
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#242433] pb-2.5">
              <h2 className="font-display text-xl font-bold text-[#F5F3EE]">
                User Reviews ({reviews.length})
              </h2>
              <div className="inline-flex rounded-full border border-[#242433] bg-[#14141C] p-0.5 text-xs">
                {(
                  [
                    { key: 'popular', label: 'Popular' },
                    { key: 'recent', label: 'Recent' },
                    { key: 'highest', label: 'Highest' },
                    { key: 'lowest', label: 'Lowest' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setSortTab(tab.key)}
                    className={`cursor-pointer rounded-full px-3 py-1.5 font-medium ${
                      sortTab === tab.key
                        ? 'bg-[#1C1C28] text-[#F5F3EE]'
                        : 'text-[#A9A6B3] hover:text-[#F5F3EE]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {reviews.length === 0 ? (
              <div className="rounded-xl border border-[#242433] bg-[#14141C] p-8 text-center text-sm text-[#A9A6B3]">
                No user reviews yet. Be the first to rate and share liner notes.
              </div>
            ) : (
              <div className="space-y-3">
                {reviews.map((rev) => {
                  const canDelete =
                    user &&
                    (user._id === rev.user._id || user.role === 'moderator');
                  return (
                    <article
                      key={rev._id}
                      className="rounded-xl border border-[#242433] bg-[#14141C] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <Link
                            to={`/u/${rev.user.username}`}
                            className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-[#0A0A0E]"
                            style={{ backgroundColor: rev.user.avatarColor }}
                          >
                            {rev.user.displayName.charAt(0).toUpperCase()}
                          </Link>
                          <div>
                            <Link
                              to={`/u/${rev.user.username}`}
                              className="text-sm font-semibold text-[#F5F3EE] hover:text-[#FF3D5A]"
                            >
                              {rev.user.displayName}
                            </Link>
                            <p className="font-mono-num text-[11px] text-[#8D8A9B]">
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
                            accent="emerald"
                          />
                          <span className="font-mono-num text-sm font-bold text-[#F5F3EE]">
                            {rev.rating.toFixed(1)}
                          </span>
                        </div>
                      </div>

                      {rev.reviewText && (
                        <p className="mt-3 text-sm leading-relaxed text-[#F5F3EE]/90">
                          {rev.reviewText}
                        </p>
                      )}

                      <div className="mt-3 flex items-center justify-between text-xs text-[#A9A6B3]">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleToggleLike(rev._id)}
                            className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 transition ${
                              rev.likedByViewer
                                ? 'bg-[#FF3D5A]/15 text-[#FF3D5A]'
                                : 'hover:bg-[#1C1C28] hover:text-[#F5F3EE]'
                            }`}
                          >
                            <Heart
                              size={13}
                              fill={rev.likedByViewer ? '#FF3D5A' : 'none'}
                            />
                            <span className="font-mono-num">{rev.likesCount}</span>
                          </button>
                          {rev.favoriteTrack && (
                            <span className="text-[#8D8A9B]">
                              Standout:{' '}
                              <span className="text-[#A9A6B3]">{rev.favoriteTrack}</span>
                            </span>
                          )}
                        </div>

                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeleteReview(rev._id)}
                            className="inline-flex cursor-pointer items-center gap-1 text-[#8D8A9B] hover:text-[#FF3D5A]"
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

      {relatedAlbums.length > 0 && (
        <section>
          <h2 className="font-display mb-4 border-b border-[#242433] pb-2 text-xl font-bold text-[#F5F3EE]">
            More in {album.genres[0]}
          </h2>
          <div className="stage-wall grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {relatedAlbums.map((rel) => (
              <AlbumCard key={rel._id} album={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
