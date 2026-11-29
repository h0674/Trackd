import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Disc3, Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../lib/api';
import { openExternalRelease } from '../lib/catalog';
import type {
  AlbumSummary,
  ExternalAlbumSearchItem,
  GlobalChartSong,
} from '../types';
import { ScoreBadge } from '../components/album/ScoreBadge';
import { ItemOptionsMenu } from '../components/lists/ItemOptionsMenu';

const EXPLORE_GENRES = [
  'Pop',
  'Hip-Hop',
  'Rap',
  'Indie Rock',
  'Shoegaze',
  'Bollywood',
  'R&B / Neo-Soul',
  'Electronic',
  'Jazz',
  'Rock',
  'Alternative',
] as const;

type ExploreGenre = (typeof EXPLORE_GENRES)[number];

interface RecommendationsResponse {
  items: ExternalAlbumSearchItem[];
  totalPool: number;
  nextOffset: number;
}

interface Top50Response {
  items: GlobalChartSong[];
  updatedAt: string;
  source: string;
}

export function ExplorePage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialGenre = EXPLORE_GENRES.includes(
    (searchParams.get('genre') || 'Shoegaze') as ExploreGenre
  )
    ? ((searchParams.get('genre') || 'Shoegaze') as ExploreGenre)
    : 'Pop';

  const [activeGenre, setActiveGenre] = useState<ExploreGenre>(initialGenre);
  const [items, setItems] = useState<ExternalAlbumSearchItem[]>([]);
  const [indiaTop50, setIndiaTop50] = useState<GlobalChartSong[]>([]);
  const [nextOffset, setNextOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [indiaLoading, setIndiaLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);

  const loadGenreFeed = useCallback(
    async (genre: ExploreGenre, offset = 0, forceRefresh = false) => {
      if (forceRefresh) setRefreshing(true);
      else setLoading(true);

      const recPromise = apiFetch<RecommendationsResponse>(
        `/api/albums/discover/recommendations?genre=${encodeURIComponent(
          genre
        )}&offset=${offset}${forceRefresh ? '&refresh=true' : ''}`
      );

      if (genre === 'Bollywood' && !forceRefresh) {
        setIndiaLoading(true);
        try {
          const [recRes, indiaRes] = await Promise.allSettled([
            recPromise,
            apiFetch<Top50Response>('/api/charts/india-50'),
          ]);

          if (recRes.status === 'fulfilled') {
            setItems(recRes.value.items);
            setNextOffset(recRes.value.nextOffset ?? 0);
          } else {
            toast.error(`Could not load Bollywood recommendations`);
          }

          if (indiaRes.status === 'fulfilled') {
            setIndiaTop50(indiaRes.value.items);
          } else {
            toast.error('Could not load India Top 50');
          }
        } finally {
          setLoading(false);
          setIndiaLoading(false);
          setRefreshing(false);
        }
        return;
      }

      try {
        const res = await recPromise;
        setItems(res.items);
        setNextOffset(res.nextOffset ?? 0);
      } catch (err: any) {
        toast.error(err.message || `Could not load ${genre} releases`);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    setNextOffset(0);
    loadGenreFeed(activeGenre, 0, false);
  }, [activeGenre, loadGenreFeed]);

  const handleSelectGenre = (genre: ExploreGenre) => {
    setActiveGenre(genre);
    const next = new URLSearchParams(searchParams);
    next.set('genre', genre);
    setSearchParams(next);
  };

  const handleRefreshGenre = () => {
    const shouldForcePlaylistRotate = nextOffset === 0;
    loadGenreFeed(activeGenre, nextOffset, shouldForcePlaylistRotate);
  };

  const handleOpenRelease = async (item: ExternalAlbumSearchItem) => {
    if (item.existingSlug) {
      navigate(`/albums/${item.existingSlug}`);
      return;
    }
    const key = `${item.resultType || 'album'}:${item.externalId}`;
    setOpeningId(key);
    try {
      const album = await openExternalRelease(item);
      navigate(`/albums/${album.slug}`);
    } catch (err: any) {
      toast.error(err.message || 'Could not open release');
    } finally {
      setOpeningId(null);
    }
  };

  const handleOpenIndiaSong = async (song: GlobalChartSong) => {
    if (song.existingSlug) {
      navigate(`/albums/${song.existingSlug}`);
      return;
    }
    setOpeningId(`song:${song.trackId}`);
    try {
      const res = await apiFetch<{ album: AlbumSummary }>('/api/metadata/import-song', {
        method: 'POST',
        body: JSON.stringify({
          trackId: song.trackId,
          title: song.title,
          artist: song.artist,
          coverImageUrl: song.coverImageUrl,
          appleMusicUrl: song.appleMusicUrl,
          genres: song.genres,
          releaseYear: song.releaseYear,
        }),
      });
      navigate(`/albums/${res.album.slug}`);
    } catch (err: any) {
      toast.error(err.message || 'Could not open song page');
    } finally {
      setOpeningId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="border-b border-[#242433] pb-5">
        <h1 className="font-display text-3xl font-extrabold text-[#F5F3EE]">
          Explore
        </h1>
        <p className="mt-1 text-sm text-[#A9A6B3]">
          Browse streaming platform genre playlists and charts — click any release to listen, review, and rate
        </p>
      </div>

      {/* Genre Pills */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {EXPLORE_GENRES.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => handleSelectGenre(g)}
            className={`cursor-pointer whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              activeGenre === g
                ? 'bg-[#FF3D5A] text-white'
                : 'border border-[#242433] bg-[#14141C] text-[#A9A6B3] hover:text-[#F5F3EE]'
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      {/* Active Genre Header + Refresh Control */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold text-[#F5F3EE]">
          {activeGenre === 'Bollywood' ? 'Bollywood Recommendations' : activeGenre}
        </h2>
        <button
          type="button"
          disabled={loading || refreshing}
          onClick={handleRefreshGenre}
          className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[#242433] bg-[#14141C] px-4 py-1.5 text-xs font-semibold text-[#F5F3EE] transition hover:border-[#38E08D] hover:text-[#38E08D] disabled:opacity-50"
        >
          <RefreshCw size={13} className={refreshing ? 'animate-spin text-[#38E08D]' : ''} />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <div
              key={i}
              className="aspect-[3/4] animate-pulse rounded-xl border border-[#242433] bg-[#14141C]"
            />
          ))}
        </div>
      ) : items.length > 0 ? (
        <div className="stage-wall mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {items.slice(0, 10).map((item) => {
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
        <div className="mt-4 rounded-2xl border border-[#242433] bg-[#14141C] p-10 text-center text-sm text-[#A9A6B3]">
          No releases available for {activeGenre}. Try refreshing.
        </div>
      )}

      {/* India Top 50 Chart directly below Bollywood Recommendations */}
      {activeGenre === 'Bollywood' && (
        <section className="mt-10">
          <div className="mb-4 border-b border-[#242433] pb-3">
            <h2 className="font-display text-xl font-bold text-[#F5F3EE]">
              India Top 50
            </h2>
            <p className="mt-0.5 text-sm text-[#A9A6B3]">
              Live India Top 50 chart — click any song to listen, rate, or add to a list
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#242433] bg-[#14141C]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#242433] bg-[#0A0A0E] text-xs uppercase text-[#8D8A9B]">
                  <tr>
                    <th className="w-16 px-4 py-3 text-center">Rank</th>
                    <th className="px-4 py-3">Song</th>
                    <th className="hidden px-4 py-3 md:table-cell">Genres</th>
                    <th className="px-4 py-3 text-right">User Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#242433]">
                  {indiaLoading ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-12 text-center text-[#A9A6B3]">
                        <span className="inline-flex items-center gap-2">
                          <Loader2 size={16} className="animate-spin text-[#FF3D5A]" />
                          Loading India Top 50...
                        </span>
                      </td>
                    </tr>
                  ) : indiaTop50.length > 0 ? (
                    indiaTop50.map((song) => {
                      const busy = openingId === `song:${song.trackId}`;
                      return (
                        <tr
                          key={song.trackId}
                          onClick={() => !openingId && handleOpenIndiaSong(song)}
                          className="cursor-pointer transition hover:bg-[#1C1C28]/75"
                        >
                          <td className="font-mono-num px-4 py-3 text-center text-base font-bold text-[#FF3D5A]">
                            {busy ? (
                              <Loader2 size={15} className="mx-auto animate-spin text-[#38E08D]" />
                            ) : (
                              song.rank
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3.5">
                              {song.coverImageUrl ? (
                                <img
                                  src={song.coverImageUrl}
                                  alt={song.title}
                                  loading="lazy"
                                  className="h-12 w-12 shrink-0 rounded-lg border border-[#242433] object-cover"
                                />
                              ) : (
                                <div className="h-12 w-12 shrink-0 rounded-lg bg-[#0A0A0E]" />
                              )}
                              <div className="min-w-0">
                                <p className="font-display truncate font-bold text-[#F5F3EE]">
                                  {song.title}
                                </p>
                                <p className="truncate text-xs text-[#A9A6B3]">
                                  {song.artist} ·{' '}
                                  <span className="font-mono-num">{song.releaseYear}</span>
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="hidden px-4 py-3 md:table-cell">
                            <div className="flex flex-wrap gap-1">
                              {song.genres.map((g) => (
                                <span
                                  key={g}
                                  className="rounded-full border border-[#242433] bg-[#0A0A0E] px-2.5 py-0.5 text-[11px] text-[#A9A6B3]"
                                >
                                  {g}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              <ScoreBadge
                                label="Rating"
                                score={song.userScore ?? null}
                                avgStars={song.avgStars ?? null}
                                compact
                              />
                              <ItemOptionsMenu target={{ type: 'chartSong', song }} />
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={4} className="px-4 py-12 text-center text-[#A9A6B3]">
                        Unable to load India Top 50 right now.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
