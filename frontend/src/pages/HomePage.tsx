import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Disc3,
  ListMusic,
  Loader2,
  MessageSquareQuote,
  Scale,
  Search,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../lib/api';
import type {
  AlbumListDoc,
  AlbumSummary,
  ExternalAlbumSearchItem,
  MetadataProvider,
  ReviewItem,
} from '../types';
import { AlbumArtwork } from '../components/album/AlbumArtwork';
import { AlbumCard } from '../components/album/AlbumCard';
import { ScoreBadge } from '../components/album/ScoreBadge';
import { HalfStarRating } from '../components/album/HalfStarRating';

interface HomeSpotlightResponse {
  heroAlbum: AlbumSummary | null;
  topRated: AlbumSummary[];
  debates: AlbumSummary[];
  recentReviews: ReviewItem[];
  featuredLists: AlbumListDoc[];
  counts: {
    totalAlbums: number;
    totalReviews: number;
    totalDiaryEntries: number;
  };
}

export function HomePage({ onLogAlbum }: { onLogAlbum: (album?: AlbumSummary) => void }) {
  const navigate = useNavigate();
  const [data, setData] = useState<HomeSpotlightResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Live metadata search bar state
  const [query, setQuery] = useState('');
  const [liveResults, setLiveResults] = useState<ExternalAlbumSearchItem[]>([]);
  const [provider, setProvider] = useState<MetadataProvider>('itunes');
  const [searching, setSearching] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<HomeSpotlightResponse>('/api/albums/spotlight/home')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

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
          provider: MetadataProvider;
          items: ExternalAlbumSearchItem[];
        }>(`/api/metadata/search?q=${encodeURIComponent(trimmed)}&limit=6`, {
          signal: controller.signal,
        });
        setProvider(res.provider);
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
  }, [query]);

  const handlePickLiveAlbum = async (item: ExternalAlbumSearchItem) => {
    if (item.existingSlug) {
      navigate(`/albums/${item.existingSlug}`);
      return;
    }
    setImportingId(item.externalId);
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
      navigate(`/albums/${res.album.slug}`);
    } catch (err: any) {
      toast.error(err.message || 'Could not import album');
    } finally {
      setImportingId(null);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="h-72 animate-pulse rounded-lg border border-[#2A2A34] bg-[#16161B]" />
      </div>
    );
  }

  const hero = data?.heroAlbum ?? null;

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6">
      {/* Live Metadata Search Hero */}
      <section className="rounded-lg border border-[#2A2A34] bg-[#16161B] p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <h1 className="font-display text-3xl font-bold text-[#F3EFE6] sm:text-4xl">
              Discover, Rate &amp; Log Every Album
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#A6A096]">
              Search any album or paste a Spotify link to fetch cover art, tracklists, and exact song durations automatically.
            </p>
          </div>
          {data && (
            <div className="font-mono-num text-xs text-[#767169]">
              {data.counts.totalAlbums} Albums · {data.counts.totalReviews} Ratings ·{' '}
              {data.counts.totalDiaryEntries} Diary Spins
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (query.trim()) {
              navigate(`/albums?q=${encodeURIComponent(query.trim())}`);
            }
          }}
          className="relative mt-5"
        >
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#34C77B]"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search any album, artist, or Spotify album URL..."
                className="w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] py-3 pl-10 pr-4 text-sm text-[#F3EFE6] placeholder-[#767169] focus:border-[#34C77B]"
              />
            </div>
            <button
              type="submit"
              className="cursor-pointer whitespace-nowrap rounded-md bg-[#E5A93C] px-5 py-3 text-sm font-semibold text-[#0E0E11] hover:bg-[#EEB752]"
            >
              Search All
            </button>
          </div>

          {query.trim().length >= 2 && (
            <div className="mt-2 rounded-md border border-[#2A2A34] bg-[#0E0E11] p-2">
              <div className="mb-1.5 flex items-center justify-between px-2 text-[11px] text-[#767169]">
                <span>Live metadata ({provider})</span>
                <span>Click to import &amp; rate</span>
              </div>
              {searching ? (
                <div className="flex items-center gap-2 px-2 py-4 text-xs text-[#A6A096]">
                  <Loader2 size={14} className="animate-spin text-[#34C77B]" />
                  Searching live metadata...
                </div>
              ) : liveResults.length === 0 ? (
                <p className="px-2 py-4 text-xs text-[#767169]">
                  No albums matched “{query}”.
                </p>
              ) : (
                <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                  {liveResults.map((item) => {
                    const busy = importingId === item.externalId;
                    return (
                      <button
                        key={`${item.provider}:${item.externalId}`}
                        type="button"
                        disabled={Boolean(importingId)}
                        onClick={() => handlePickLiveAlbum(item)}
                        className="flex cursor-pointer items-center justify-between gap-2.5 rounded p-2 text-left hover:bg-[#1F1F26] disabled:opacity-60"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          {item.coverImageUrl && (
                            <img
                              src={item.coverImageUrl}
                              alt={item.title}
                              className="h-11 w-11 shrink-0 rounded-sm border border-[#2A2A34] object-cover"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#F3EFE6]">
                              {item.title}
                            </p>
                            <p className="truncate text-[11px] text-[#A6A096]">
                              {item.artist} · {item.releaseYear} · {item.trackCount} tracks
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 text-[11px] font-semibold text-[#34C77B]">
                          {busy ? '...' : item.existingSlug ? 'Open' : 'Import'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </form>
      </section>

      {/* Consensus Spotlight (once albums are rated) */}
      {hero && (
        <section className="relative overflow-hidden rounded-lg border border-[#2A2A34] bg-[#16161B] p-6 sm:p-8">
          <div
            className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-20 blur-3xl"
            style={{ backgroundColor: hero.coverArt.accentColor }}
          />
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
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#A6A096]">
                <span className="inline-flex items-center gap-1 rounded border border-[#E5A93C]/40 bg-[#E5A93C]/10 px-2 py-0.5 text-[#E5A93C]">
                  <Sparkles size={12} /> Consensus Spotlight
                </span>
              </div>

              <div>
                <h2 className="font-display text-3xl font-bold text-[#F3EFE6] sm:text-4xl">
                  <Link to={`/albums/${hero.slug}`} className="hover:text-[#E5A93C]">
                    {hero.title}
                  </Link>
                </h2>
                <p className="mt-1 text-base text-[#A6A096]">
                  {hero.artist} · <span className="font-mono-num">{hero.releaseYear}</span> ·{' '}
                  {hero.genres.join(' / ')}
                </p>
              </div>

              <p className="max-w-2xl text-sm leading-relaxed text-[#A6A096]">
                {hero.description}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <ScoreBadge
                  label="Verified Critics"
                  score={hero.stats.criticScore}
                  count={hero.stats.criticCount}
                  variant="critic"
                />
                <ScoreBadge
                  label="Audience Score"
                  score={hero.stats.audienceScore}
                  count={hero.stats.audienceCount}
                  variant="audience"
                />
                <div className="flex flex-wrap items-center gap-2 pl-1">
                  <Link
                    to={`/albums/${hero.slug}`}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#E5A93C] px-4 py-2.5 text-sm font-semibold text-[#0E0E11] hover:bg-[#EEB752]"
                  >
                    Read Reviews <ArrowRight size={15} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => onLogAlbum(hero)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#2A2A34] bg-[#0E0E11] px-4 py-2.5 text-sm font-medium text-[#F3EFE6] hover:border-[#34C77B]"
                  >
                    <Disc3 size={15} className="text-[#34C77B]" /> Log Listen
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Highest Rated Canon (when albums have been rated) */}
      {data && data.topRated.length > 0 && (
        <section>
          <div className="mb-4 flex items-end justify-between border-b border-[#2A2A34] pb-2.5">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F3EFE6]">
                Highest Rated Canon
              </h2>
              <p className="text-sm text-[#A6A096]">
                Top consensus releases across verified critics and listeners
              </p>
            </div>
            <Link
              to="/charts"
              className="inline-flex items-center gap-1 text-sm font-medium text-[#E5A93C] hover:underline"
            >
              Weighted Charts <ArrowRight size={14} />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {data.topRated.map((album) => (
              <AlbumCard key={album._id} album={album} />
            ))}
          </div>
        </section>
      )}

      {/* Critic vs Audience Debates */}
      {data && data.debates.length > 0 && (
        <section>
          <div className="mb-4 flex items-end justify-between border-b border-[#2A2A34] pb-2.5">
            <div>
              <h2 className="font-display flex items-center gap-2 text-2xl font-bold text-[#F3EFE6]">
                <Scale size={20} className="text-[#E5A93C]" />
                Critics vs. Audience Split
              </h2>
              <p className="text-sm text-[#A6A096]">
                Records sparking the sharpest divide between publications and listeners
              </p>
            </div>
            <Link
              to="/albums?sort=critic"
              className="inline-flex items-center gap-1 text-sm font-medium text-[#E5A93C] hover:underline"
            >
              Browse Catalog <ArrowRight size={14} />
            </Link>
          </div>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {data.debates.map((album) => {
              const spread = album.stats.scoreSpread ?? 0;
              const criticFavors = spread > 0;
              return (
                <Link
                  key={album._id}
                  to={`/albums/${album.slug}`}
                  className="flex items-center gap-3.5 rounded-md border border-[#2A2A34] bg-[#16161B] p-3 transition hover:border-[#E5A93C]/50"
                >
                  <AlbumArtwork
                    title={album.title}
                    artist={album.artist}
                    releaseYear={album.releaseYear}
                    coverArt={album.coverArt}
                    coverImageUrl={album.coverImageUrl}
                    compact
                    className="h-16 w-16 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display truncate text-sm font-semibold text-[#F3EFE6]">
                      {album.title}
                    </h3>
                    <p className="truncate text-xs text-[#A6A096]">
                      {album.artist} · {album.releaseYear}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <ScoreBadge label="Critics" score={album.stats.criticScore} variant="critic" compact />
                      <ScoreBadge label="Audience" score={album.stats.audienceScore} variant="audience" compact />
                      <span
                        className={`font-mono-num ml-auto text-xs font-semibold ${
                          criticFavors ? 'text-[#E5A93C]' : 'text-[#34C77B]'
                        }`}
                      >
                        {spread > 0 ? `+${spread}` : spread}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Activity + Lists (when present) */}
      {data && (data.recentReviews.length > 0 || data.featuredLists.length > 0) && (
        <section className="grid gap-8 lg:grid-cols-12">
          {data.recentReviews.length > 0 && (
            <div className="lg:col-span-7">
              <div className="mb-4 flex items-end justify-between border-b border-[#2A2A34] pb-2.5">
                <h2 className="font-display flex items-center gap-2 text-xl font-bold text-[#F3EFE6]">
                  <MessageSquareQuote size={18} className="text-[#34C77B]" />
                  Recent Liner Notes
                </h2>
                <Link to="/community" className="text-xs font-medium text-[#E5A93C] hover:underline">
                  Community &amp; Taste-Match
                </Link>
              </div>
              <div className="space-y-3">
                {data.recentReviews.slice(0, 6).map((rev) => (
                  <div
                    key={rev._id}
                    className="flex gap-3.5 rounded-md border border-[#2A2A34] bg-[#16161B] p-3.5"
                  >
                    <Link to={`/albums/${rev.album.slug}`} className="shrink-0">
                      <AlbumArtwork
                        title={rev.album.title}
                        artist={rev.album.artist}
                        releaseYear={rev.album.releaseYear}
                        coverArt={rev.album.coverArt}
                        coverImageUrl={rev.album.coverImageUrl}
                        compact
                        className="h-14 w-14"
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs">
                          <Link
                            to={`/u/${rev.user.username}`}
                            className="font-semibold text-[#F3EFE6] hover:text-[#E5A93C]"
                          >
                            {rev.user.displayName}
                          </Link>
                          {rev.authorRoleSnapshot === 'critic' && (
                            <span className="rounded bg-[#E5A93C]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#E5A93C]">
                              {rev.user.criticPublication || 'Verified Critic'}
                            </span>
                          )}
                          <span className="text-[#767169]">on</span>
                          <Link
                            to={`/albums/${rev.album.slug}`}
                            className="font-medium text-[#A6A096] hover:text-[#F3EFE6]"
                          >
                            {rev.album.title}
                          </Link>
                        </div>
                        <HalfStarRating
                          value={rev.rating}
                          readOnly
                          size="sm"
                          accent={rev.authorRoleSnapshot === 'critic' ? 'amber' : 'emerald'}
                        />
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-sm text-[#A6A096]">
                        {rev.reviewText}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {data.featuredLists.length > 0 && (
            <div className="lg:col-span-5">
              <div className="mb-4 flex items-end justify-between border-b border-[#2A2A34] pb-2.5">
                <h2 className="font-display flex items-center gap-2 text-xl font-bold text-[#F3EFE6]">
                  <ListMusic size={18} className="text-[#E5A93C]" />
                  Curated Ranked Lists
                </h2>
                <Link to="/lists" className="text-xs font-medium text-[#E5A93C] hover:underline">
                  View All Lists
                </Link>
              </div>
              <div className="space-y-3">
                {data.featuredLists.map((list) => (
                  <Link
                    key={list._id}
                    to={`/lists/${list.slug}`}
                    className="block rounded-md border border-[#2A2A34] bg-[#16161B] p-3.5 transition hover:border-[#E5A93C]/50"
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
                    <h3 className="font-display mt-3 text-base font-bold text-[#F3EFE6]">
                      {list.title}
                    </h3>
                    <div className="mt-1 flex items-center justify-between text-xs text-[#A6A096]">
                      <span>
                        by <strong className="text-[#F3EFE6]">{list.owner.displayName}</strong>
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
