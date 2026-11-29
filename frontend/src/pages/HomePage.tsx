import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Disc3,
  Loader2,
  RefreshCw,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../lib/api';
import { openExternalRelease } from '../lib/catalog';
import { useAuth } from '../context/AuthContext';
import type {
  AlbumListDoc,
  AlbumSummary,
  ExternalAlbumSearchItem,
  ReviewItem,
} from '../types';
import { AlbumArtwork } from '../components/album/AlbumArtwork';
import { AlbumCard } from '../components/album/AlbumCard';
import { ScoreBadge } from '../components/album/ScoreBadge';
import { HalfStarRating } from '../components/album/HalfStarRating';
import { ItemOptionsMenu } from '../components/lists/ItemOptionsMenu';

interface HomeSpotlightResponse {
  heroAlbum: AlbumSummary | null;
  topRated: AlbumSummary[];
  recentReviews: ReviewItem[];
  featuredLists: AlbumListDoc[];
  counts: {
    totalAlbums: number;
    totalReviews: number;
    totalDiaryEntries: number;
  };
}

interface RecommendationsResponse {
  personalized: boolean;
  activeGenre: string;
  basedOnGenres: string[];
  basedOnArtists: string[];
  items: ExternalAlbumSearchItem[];
  nextOffset: number;
}

export function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<HomeSpotlightResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState('');
  const [searchType, setSearchType] = useState<'all' | 'artist'>('all');
  const [liveResults, setLiveResults] = useState<ExternalAlbumSearchItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);

  const [recs, setRecs] = useState<RecommendationsResponse | null>(null);
  const [recsLoading, setRecsLoading] = useState(true);
  const [recsRefreshing, setRecsRefreshing] = useState(false);
  const [nextOffset, setNextOffset] = useState(0);

  useEffect(() => {
    apiFetch<HomeSpotlightResponse>('/api/albums/spotlight/home')
      .then(setData)
      .finally(() => setLoading(false));
  }, [user?._id]);

  const loadNextListen = useCallback(async (offset = 0, isRefresh = false) => {
    if (isRefresh) setRecsRefreshing(true);
    else setRecsLoading(true);
    try {
      const res = await apiFetch<RecommendationsResponse>(
        `/api/albums/discover/recommendations?offset=${offset}${
          isRefresh && offset === 0 ? '&refresh=true' : ''
        }`
      );
      setRecs(res);
      setNextOffset(res.nextOffset ?? 0);
    } catch {
      setRecs(null);
    } finally {
      setRecsLoading(false);
      setRecsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setNextOffset(0);
    loadNextListen(0, false);
  }, [user?._id, loadNextListen]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setLiveResults([]);
      return;
    }
    const controller = new AbortController();
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch<{
          items: ExternalAlbumSearchItem[];
        }>(
          `/api/metadata/search?q=${encodeURIComponent(trimmed)}&limit=8&type=${searchType}`,
          {
            signal: controller.signal,
          }
        );
        setLiveResults(res.items);
      } catch {
        // ignore abort
      } finally {
        setSearching(false);
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, searchType]);

  const handleOpenRelease = async (item: ExternalAlbumSearchItem) => {
    if (item.existingSlug) {
      navigate(`/albums/${item.existingSlug}`);
      return;
    }
    setOpeningId(`${item.resultType || 'album'}:${item.externalId}`);
    try {
      const album = await openExternalRelease(item);
      navigate(`/albums/${album.slug}`);
    } catch (err: any) {
      toast.error(err.message || 'Could not open release');
    } finally {
      setOpeningId(null);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="h-72 animate-pulse rounded-2xl border border-[#242433] bg-[#14141C]" />
      </div>
    );
  }

  const hero = data?.heroAlbum ?? null;

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6">
      {/* Stage-Lit Search Hero */}
      <section
        className="rounded-2xl border border-[#242433] p-6 sm:p-10"
        style={{
          background:
            'radial-gradient(circle at 82% 14%, rgba(255, 61, 90, 0.16), transparent 46%), #14141C',
        }}
      >
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <h1 className="font-display text-3xl font-extrabold text-[#F5F3EE] sm:text-5xl">
              Discover, rate, and track every song &amp; album.
            </h1>
            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[#A9A6B3] sm:text-base">
              Search any song or album to read user reviews, curate ranked lists, and build your personal catalog.
            </p>
          </div>
          {data && (
            <div className="font-mono-num shrink-0 text-xs text-[#8D8A9B]">
              {data.counts.totalAlbums} Releases · {data.counts.totalReviews} Ratings
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (query.trim()) {
              navigate(
                `/albums?q=${encodeURIComponent(query.trim())}${
                  searchType === 'artist' ? '&type=artist' : ''
                }`
              );
            }
          }}
          className="mt-6"
        >
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search
                size={16}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#38E08D]"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  searchType === 'artist'
                    ? 'Search by artist name...'
                    : 'Search any album, song, or artist...'
                }
                className="w-full rounded-xl border border-[#2F2F42] bg-[#0A0A0E] py-3.5 pl-11 pr-4 text-sm text-[#F5F3EE] placeholder-[#8D8A9B] focus:border-[#FF3D5A]"
              />
            </div>
            <div
              role="group"
              aria-label="Search filter"
              className="inline-flex shrink-0 items-center rounded-xl border border-[#2F2F42] bg-[#0A0A0E] p-1"
            >
              {(['all', 'artist'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSearchType(mode)}
                  className={`cursor-pointer rounded-lg px-3.5 py-2 text-xs font-semibold capitalize transition ${
                    searchType === mode
                      ? 'bg-[#FF3D5A] text-white'
                      : 'text-[#A9A6B3] hover:text-[#F5F3EE]'
                  }`}
                >
                  {mode === 'all' ? 'All' : 'Artist'}
                </button>
              ))}
            </div>
            <button
              type="submit"
              className="cursor-pointer whitespace-nowrap rounded-xl bg-[#FF3D5A] px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-[#FF556E]"
            >
              Search
            </button>
          </div>

          {query.trim().length >= 2 && (
            <div className="mt-3 rounded-xl border border-[#242433] bg-[#0A0A0E] p-3">
              <div className="mb-2 flex items-center justify-between px-1 text-[11px] text-[#8D8A9B]">
                <span>
                  {searchType === 'artist'
                    ? 'Releases by matching artists'
                    : 'Matching songs & albums'}
                </span>
                <span>Click any release to view</span>
              </div>
              {searching ? (
                <div className="flex items-center gap-2 px-2 py-5 text-xs text-[#A9A6B3]">
                  <Loader2 size={14} className="animate-spin text-[#38E08D]" />
                  Searching {searchType === 'artist' ? 'artists' : 'songs & albums'}...
                </div>
              ) : liveResults.length === 0 ? (
                <p className="px-2 py-4 text-xs text-[#8D8A9B]">
                  No {searchType === 'artist' ? 'artist releases' : 'songs or albums'} matched “{query}”.
                </p>
              ) : (
                <div className="stage-wall grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {liveResults.map((item) => {
                    const key = `${item.resultType || 'album'}:${item.externalId}`;
                    const busy = openingId === key;
                    return (
                      <div
                        key={`${item.provider}:${key}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => !openingId && handleOpenRelease(item)}
                        onKeyDown={(e) => {
                          if ((e.key === 'Enter' || e.key === ' ') && !openingId) {
                            e.preventDefault();
                            handleOpenRelease(item);
                          }
                        }}
                        className={`stage-tile group flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-[#242433] bg-[#14141C] p-2.5 text-left ${
                          openingId ? 'pointer-events-none opacity-60' : ''
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {item.coverImageUrl ? (
                            <img
                              src={item.coverImageUrl}
                              alt={item.title}
                              className="h-12 w-12 shrink-0 rounded-md object-cover"
                            />
                          ) : (
                            <div className="h-12 w-12 shrink-0 rounded-md bg-[#1C1C28]" />
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-[#F5F3EE] group-hover:text-[#FF3D5A]">
                              {item.title}
                            </p>
                            <p className="truncate text-[11px] text-[#A9A6B3]">
                              {item.artist} · {item.releaseYear}
                            </p>
                            <span className="mt-0.5 inline-block rounded-full bg-[#0A0A0E] px-2 py-0.2 text-[10px] font-medium text-[#8D8A9B]">
                              {item.resultType === 'song'
                                ? `Song${item.duration ? ` · ${item.duration}` : ''}`
                                : `Album · ${item.trackCount} ${
                                    item.trackCount === 1 ? 'track' : 'tracks'
                                  }`}
                            </span>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {busy && (
                            <Loader2 size={13} className="animate-spin text-[#FF3D5A]" />
                          )}
                          <ItemOptionsMenu target={{ type: 'external', item }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </form>
      </section>

      {/* Your Next Listen */}
      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-[#242433] pb-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#F5F3EE]">
              Your Next Listen
            </h2>
            <p className="mt-0.5 text-sm text-[#A9A6B3]">
              {recs?.personalized && recs.basedOnArtists.length > 0
                ? `Based on your reviews & favorites like ${recs.basedOnArtists
                    .slice(0, 3)
                    .join(', ')}`
                : recs?.personalized && recs.basedOnGenres.length > 0
                ? `Picked for your taste in ${recs.basedOnGenres.join(', ')}`
                : 'Rate or review songs to personalize — showing popular releases for now'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={recsLoading || recsRefreshing}
              onClick={() => loadNextListen(nextOffset, true)}
              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[#242433] bg-[#14141C] px-3.5 py-1.5 text-xs font-semibold text-[#F5F3EE] transition hover:border-[#38E08D] hover:text-[#38E08D] disabled:opacity-50"
            >
              <RefreshCw
                size={12}
                className={recsRefreshing ? 'animate-spin text-[#38E08D]' : ''}
              />
              Refresh
            </button>
            <Link
              to="/explore"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#FF3D5A] hover:underline"
            >
              Explore Genres <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        {recsLoading ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {Array.from({ length: 10 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[3/4] animate-pulse rounded-xl border border-[#242433] bg-[#14141C]"
              />
            ))}
          </div>
        ) : recs && recs.items.length > 0 ? (
          <div className="stage-wall grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {recs.items.slice(0, 10).map((item) => {
              const key = `${item.resultType || 'album'}:${item.externalId}`;
              const busy = openingId === key;
              return (
                <div
                  key={`${item.provider}:${key}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => !openingId && handleOpenRelease(item)}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && !openingId) {
                      e.preventDefault();
                      handleOpenRelease(item);
                    }
                  }}
                  className={`stage-tile group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-[#242433] bg-[#14141C] text-left ${
                    openingId ? 'pointer-events-none opacity-60' : ''
                  }`}
                >
                  <div className="relative aspect-square overflow-hidden bg-[#0A0A0E]">
                    {item.coverImageUrl ? (
                      <img
                        src={item.coverImageUrl}
                        alt={item.title}
                        loading="lazy"
                        className="block h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[#8D8A9B]">
                        <Disc3 size={28} />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                    <div>
                      <h3 className="font-display line-clamp-1 text-sm font-bold text-[#F5F3EE] group-hover:text-[#FF3D5A]">
                        {item.title}
                      </h3>
                      <p className="line-clamp-1 text-xs text-[#A9A6B3]">
                        {item.artist} · <span className="font-mono-num">{item.releaseYear}</span>
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
                      <span className="whitespace-nowrap rounded-full bg-[#0A0A0E] px-2 py-0.5 text-[#8D8A9B]">
                        {item.resultType === 'song'
                          ? `Song${item.duration ? ` · ${item.duration}` : ''}`
                          : 'Album'}
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        {busy && <Loader2 size={12} className="animate-spin text-[#38E08D]" />}
                        <ItemOptionsMenu target={{ type: 'external', item }} className="-mr-1" />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-[#242433] bg-[#14141C] p-8 text-center text-sm text-[#A9A6B3]">
            Browse the Explore tab to discover genres or search above to start rating.
          </div>
        )}
      </section>

      {/* Spotlight (once releases are rated) */}
      {hero && (
        <section
          className="relative overflow-hidden rounded-2xl border border-[#242433] p-6 sm:p-8"
          style={{
            background:
              'radial-gradient(circle at 18% 50%, rgba(255, 61, 90, 0.14), transparent 45%), #14141C',
          }}
        >
          <div className="relative grid items-center gap-8 lg:grid-cols-[260px_1fr]">
            <Link to={`/albums/${hero.slug}`} className="mx-auto w-56 sm:w-64 lg:w-full">
              <AlbumArtwork
                title={hero.title}
                artist={hero.artist}
                releaseYear={hero.releaseYear}
                coverArt={hero.coverArt}
                coverImageUrl={hero.coverImageUrl}
              />
            </Link>

            <div className="space-y-4">
              <div>
                <h2 className="font-display text-3xl font-extrabold text-[#F5F3EE] sm:text-4xl">
                  <Link to={`/albums/${hero.slug}`} className="hover:text-[#FF3D5A]">
                    {hero.title}
                  </Link>
                </h2>
                <p className="mt-1 text-base text-[#A9A6B3]">
                  {hero.artist} · <span className="font-mono-num">{hero.releaseYear}</span> ·{' '}
                  {hero.genres.join(' / ')}
                </p>
              </div>

              <p className="max-w-2xl text-sm leading-relaxed text-[#A9A6B3]">
                {hero.description}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <ScoreBadge
                  label="User Rating"
                  score={hero.stats.userScore ?? hero.stats.audienceScore ?? null}
                  avgStars={hero.stats.overallAvgStars}
                  count={hero.stats.totalRatings}
                />
                <div className="flex flex-wrap items-center gap-2 pl-1">
                  <Link
                    to={`/albums/${hero.slug}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#FF3D5A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#FF556E]"
                  >
                    Read Reviews <ArrowRight size={15} />
                  </Link>
                  <ItemOptionsMenu target={{ type: 'album', album: hero }} />
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Community Spotlight */}
      {data && data.topRated.length > 0 && (
        <section>
          <div className="mb-5 flex items-end justify-between border-b border-[#242433] pb-2.5">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F5F3EE]">
                Community Spotlight
              </h2>
              <p className="text-sm text-[#A9A6B3]">
                Highest-rated songs &amp; albums rated by the Trackd community
              </p>
            </div>
            <Link
              to="/charts"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#FF3D5A] hover:underline"
            >
              Global Top 50 &amp; Charts <ArrowRight size={14} />
            </Link>
          </div>
          <div className="stage-wall grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {data.topRated.map((album) => (
              <AlbumCard key={album._id} album={album} />
            ))}
          </div>
        </section>
      )}

      {/* Activity + Lists */}
      {data && (
        <section className="grid gap-8 lg:grid-cols-12">
          <div className={data.featuredLists.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'}>
            <div className="mb-4 flex items-end justify-between border-b border-[#242433] pb-2.5">
              <div>
                <h2 className="font-display text-xl font-bold text-[#F5F3EE]">
                  Recent Reviews
                </h2>
                <p className="text-xs text-[#8D8A9B]">From people you follow</p>
              </div>
              <Link to="/community" className="text-xs font-semibold text-[#FF3D5A] hover:underline">
                Community &amp; Taste-Match
              </Link>
            </div>
            {data.recentReviews.length > 0 ? (
              <div className="space-y-3">
                {data.recentReviews.slice(0, 6).map((rev) => (
                  <div
                    key={rev._id}
                    className="flex gap-3.5 rounded-xl border border-[#242433] bg-[#14141C] p-3.5"
                  >
                    <Link to={`/albums/${rev.album.slug}`} className="shrink-0">
                      <AlbumArtwork
                        title={rev.album.title}
                        artist={rev.album.artist}
                        releaseYear={rev.album.releaseYear}
                        coverArt={rev.album.coverArt}
                        coverImageUrl={rev.album.coverImageUrl}
                        compact
                        className="h-14 w-14 rounded-md"
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs">
                          <Link
                            to={`/u/${rev.user.username}`}
                            className="font-semibold text-[#F5F3EE] hover:text-[#FF3D5A]"
                          >
                            {rev.user.displayName}
                          </Link>
                          <span className="text-[#8D8A9B]">on</span>
                          <Link
                            to={`/albums/${rev.album.slug}`}
                            className="font-medium text-[#A9A6B3] hover:text-[#F5F3EE]"
                          >
                            {rev.album.title}
                          </Link>
                        </div>
                        <HalfStarRating
                          value={rev.rating}
                          readOnly
                          size="sm"
                          accent="emerald"
                        />
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-sm text-[#A9A6B3]">
                        {rev.reviewText}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-[#242433] bg-[#14141C] p-6 text-sm text-[#A9A6B3]">
                <p>No recent reviews from people you follow yet.</p>
                <Link
                  to="/community"
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#FF3D5A] hover:underline"
                >
                  Find people to follow <ArrowRight size={13} />
                </Link>
              </div>
            )}
          </div>

          {data.featuredLists.length > 0 && (
            <div className="lg:col-span-5">
              <div className="mb-4 flex items-end justify-between border-b border-[#242433] pb-2.5">
                <h2 className="font-display text-xl font-bold text-[#F5F3EE]">
                  Curated Ranked Lists
                </h2>
                <Link to="/lists" className="text-xs font-semibold text-[#FF3D5A] hover:underline">
                  View All Lists
                </Link>
              </div>
              <div className="stage-wall space-y-3">
                {data.featuredLists.map((list) => (
                  <Link
                    key={list._id}
                    to={`/lists/${list.slug}`}
                    className="stage-tile block rounded-xl border border-[#242433] bg-[#14141C] p-3.5"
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
                          className="rounded-md"
                        />
                      ))}
                    </div>
                    <h3 className="font-display mt-3 text-base font-bold text-[#F5F3EE]">
                      {list.title}
                    </h3>
                    <div className="mt-1 flex items-center justify-between text-xs text-[#A9A6B3]">
                      <span>
                        by <strong className="text-[#F5F3EE]">{list.owner.displayName}</strong>
                      </span>
                      <span className="font-mono-num">
                        {list.items.length} albums · {list.likesCount} likes
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
