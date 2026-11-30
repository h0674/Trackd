import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Info, Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../lib/api';
import type { AlbumSummary, GlobalChartSong } from '../types';
import { AlbumArtwork } from '../components/album/AlbumArtwork';
import { ScoreBadge } from '../components/album/ScoreBadge';
import { ItemOptionsMenu } from '../components/lists/ItemOptionsMenu';
import { FilteredAnalyticsPanel } from '../components/charts/FilteredAnalyticsPanel';

interface ChartAlbumItem {
  rank: number;
  _id: string;
  slug: string;
  title: string;
  artist: string;
  releaseYear: number;
  label: string;
  releaseType?: 'album' | 'song';
  genres: string[];
  coverArt: any;
  coverImageUrl?: string;
  stats: {
    userScore: number | null;
    overallAvgStars: number | null;
    totalRatings: number;
  };
  weightedScore: number;
  weightedStars: number;
  rawStars: number;
  voteCount: number;
}

interface ChartsResponse {
  items: ChartAlbumItem[];
  total: number;
  page: number;
  totalPages: number;
  formula: {
    C: number;
    CScore: number;
    m: number;
  };
  facets: {
    genres: { genre: string; count: number }[];
    decades: { decade: number; count: number }[];
  };
}

interface Global50Response {
  items: GlobalChartSong[];
  updatedAt: string;
  source: string;
}

export function ChartsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialView: 'global50' | 'india50' | 'community' =
    searchParams.get('view') === 'india50'
      ? 'india50'
      : searchParams.get('view') === 'community' ||
        searchParams.has('genre') ||
        searchParams.has('decade') ||
        searchParams.has('scope') ||
        searchParams.has('days') ||
        searchParams.has('releaseType') ||
        searchParams.has('minRating')
      ? 'community'
      : 'global50';
  const [view, setView] = useState<'global50' | 'india50' | 'community'>(initialView);

  const [global50, setGlobal50] = useState<Global50Response | null>(null);
  const [globalLoading, setGlobalLoading] = useState(true);
  const [india50, setIndia50] = useState<Global50Response | null>(null);
  const [indiaLoading, setIndiaLoading] = useState(false);
  const [filterText, setFilterText] = useState('');
  const [importingTrackId, setImportingTrackId] = useState<string | null>(null);

  const [data, setData] = useState<ChartsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const genre = searchParams.get('genre') || 'all';
  const decade = searchParams.get('decade') || '';
  const minRatings = searchParams.get('minRatings') || '1';
  const releaseTypeParam = searchParams.get('releaseType');
  const releaseType: 'all' | 'album' | 'song' =
    releaseTypeParam === 'album' || releaseTypeParam === 'song'
      ? releaseTypeParam
      : 'all';
  const days = searchParams.get('days') || '';
  const minRating = searchParams.get('minRating') || '';
  const scope: 'community' | 'mine' =
    searchParams.get('scope') === 'mine' ? 'mine' : 'community';
  const page = Number(searchParams.get('page') || '1');

  useEffect(() => {
    if (view !== 'global50') return;
    setGlobalLoading(true);
    apiFetch<Global50Response>('/api/charts/global-50')
      .then(setGlobal50)
      .catch((err: any) => {
        toast.error(err.message || 'Could not load Global Top 50 songs');
      })
      .finally(() => setGlobalLoading(false));
  }, [view]);

  useEffect(() => {
    if (view !== 'india50') return;
    setIndiaLoading(true);
    apiFetch<Global50Response>('/api/charts/india-50')
      .then(setIndia50)
      .catch((err: any) => {
        toast.error(err.message || 'Could not load India Top 50 songs');
      })
      .finally(() => setIndiaLoading(false));
  }, [view]);

  useEffect(() => {
    if (view !== 'community') return;
    setLoading(true);
    const params = new URLSearchParams();
    if (genre !== 'all') params.set('genre', genre);
    if (decade) params.set('decade', decade);
    if (releaseType !== 'all') params.set('releaseType', releaseType);
    params.set('minRatings', minRatings);
    params.set('page', String(page));
    params.set('limit', '50');

    apiFetch<ChartsResponse>(`/api/charts?${params.toString()}`)
      .then(setData)
      .finally(() => setLoading(false));
  }, [view, genre, decade, releaseType, minRatings, page]);

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all') next.delete(key);
    else next.set(key, value);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  const handleSwitchView = (nextView: 'global50' | 'india50' | 'community') => {
    setView(nextView);
    setFilterText('');
    const next = new URLSearchParams(searchParams);
    if (nextView === 'global50') {
      next.delete('view');
    } else {
      next.set('view', nextView);
    }
    setSearchParams(next);
  };

  const handleOpenGlobalSong = async (song: GlobalChartSong) => {
    if (song.existingSlug) {
      navigate(`/albums/${song.existingSlug}`);
      return;
    }
    setImportingTrackId(song.trackId);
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
      toast.error(err.message || 'Could not open song review page');
    } finally {
      setImportingTrackId(null);
    }
  };

  const isTop50View = view === 'global50' || view === 'india50';
  const activeTop50 = view === 'india50' ? india50 : global50;
  const activeTop50Loading = view === 'india50' ? indiaLoading : globalLoading;
  const activeChartLabel = view === 'india50' ? 'India Top 50' : 'Global Top 50';

  const filteredTopSongs = (activeTop50?.items ?? []).filter((song) => {
    const q = filterText.trim().toLowerCase();
    if (!q) return true;
    return (
      song.title.toLowerCase().includes(q) ||
      song.artist.toLowerCase().includes(q) ||
      song.genres.some((g) => g.toLowerCase().includes(q))
    );
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#242433] pb-5 lg:flex-row lg:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-[#F5F3EE]">
            {view === 'global50'
              ? 'Global Top 50 Songs'
              : view === 'india50'
              ? 'India Top 50 Songs'
              : 'Community Top Rated Charts'}
          </h1>
          <p className="mt-1 text-sm text-[#A9A6B3]">
            {isTop50View
              ? 'Click any song to rate it, share reviews, or open it in your streaming app'
              : 'User-only Bayesian weighted rankings powered exclusively by listener ratings'}
          </p>
        </div>

        <div className="inline-flex rounded-full border border-[#242433] bg-[#14141C] p-1 text-xs">
          <button
            type="button"
            onClick={() => handleSwitchView('global50')}
            className={`cursor-pointer whitespace-nowrap rounded-full px-4 py-1.5 font-semibold transition ${
              view === 'global50'
                ? 'bg-[#FF3D5A] text-white'
                : 'text-[#A9A6B3] hover:text-[#F5F3EE]'
            }`}
          >
            Global Top 50
          </button>
          <button
            type="button"
            onClick={() => handleSwitchView('india50')}
            className={`cursor-pointer whitespace-nowrap rounded-full px-4 py-1.5 font-semibold transition ${
              view === 'india50'
                ? 'bg-[#FF3D5A] text-white'
                : 'text-[#A9A6B3] hover:text-[#F5F3EE]'
            }`}
          >
            India Top 50
          </button>
          <button
            type="button"
            onClick={() => handleSwitchView('community')}
            className={`cursor-pointer whitespace-nowrap rounded-full px-4 py-1.5 font-semibold transition ${
              view === 'community'
                ? 'bg-[#FF3D5A] text-white'
                : 'text-[#A9A6B3] hover:text-[#F5F3EE]'
            }`}
          >
            Community Charts
          </button>
        </div>
      </div>

      {isTop50View ? (
        <>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#242433] bg-[#14141C] p-4">
            <div className="relative min-w-60 flex-1 sm:max-w-md">
              <Search
                size={14}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8D8A9B]"
              />
              <input
                type="search"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder={`Filter ${activeChartLabel} by song, artist, or genre...`}
                className="w-full rounded-full border border-[#2F2F42] bg-[#0A0A0E] py-2 pl-9 pr-4 text-sm text-[#F5F3EE] placeholder:text-[#8D8A9B] focus:border-[#FF3D5A] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-6 overflow-hidden rounded-2xl border border-[#242433] bg-[#14141C]">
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
                  {activeTop50Loading ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-12 text-center text-[#A9A6B3]">
                        <span className="inline-flex items-center gap-2">
                          <Loader2 size={16} className="animate-spin text-[#FF3D5A]" />
                          Loading {activeChartLabel} songs...
                        </span>
                      </td>
                    </tr>
                  ) : filteredTopSongs.length > 0 ? (
                    filteredTopSongs.map((song) => {
                      const busy = importingTrackId === song.trackId;
                      return (
                        <tr
                          key={song.trackId}
                          onClick={() => !importingTrackId && handleOpenGlobalSong(song)}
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
                        No songs in {activeChartLabel} matched “{filterText}”.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="mt-5 space-y-3 rounded-xl border border-[#242433] bg-[#14141C] p-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setParam('genre', 'all')}
                className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold ${
                  genre === 'all'
                    ? 'bg-[#F5F3EE] text-[#0A0A0E]'
                    : 'border border-[#242433] bg-[#0A0A0E] text-[#A9A6B3] hover:text-[#F5F3EE]'
                }`}
              >
                All Genres
              </button>
              {(data?.facets.genres ?? []).map((g) => (
                <button
                  key={g.genre}
                  type="button"
                  onClick={() => setParam('genre', g.genre)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium ${
                    genre === g.genre
                      ? 'bg-[#FF3D5A] font-semibold text-white'
                      : 'border border-[#242433] bg-[#0A0A0E] text-[#A9A6B3] hover:text-[#F5F3EE]'
                  }`}
                >
                  {g.genre} <span className="font-mono-num opacity-75">({g.count})</span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#242433] pt-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={decade}
                  onChange={(e) => setParam('decade', e.target.value)}
                  className="rounded-lg border border-[#242433] bg-[#0A0A0E] px-2.5 py-1.5 text-xs text-[#F5F3EE]"
                >
                  <option value="">All Decades</option>
                  {(data?.facets.decades ?? []).map((d) => (
                    <option key={d.decade} value={String(d.decade)}>
                      {d.decade}s ({d.count})
                    </option>
                  ))}
                </select>

                <select
                  value={minRatings}
                  onChange={(e) => setParam('minRatings', e.target.value)}
                  className="rounded-lg border border-[#242433] bg-[#0A0A0E] px-2.5 py-1.5 text-xs text-[#F5F3EE]"
                >
                  <option value="1">Min 1 rating</option>
                  <option value="3">Min 3 ratings</option>
                  <option value="5">Min 5 ratings</option>
                </select>
              </div>

              {data && (
                <div className="font-mono-num flex items-center gap-2 text-[#A9A6B3]">
                  <Info size={13} className="text-[#38E08D]" />
                  <span>
                    WR = (v/(v+{data.formula.m}))·R + ({data.formula.m}/(v+{data.formula.m}))·C · C ={' '}
                    {data.formula.C.toFixed(2)} / 5
                  </span>
                </div>
              )}
            </div>
          </div>

          <FilteredAnalyticsPanel
            genre={genre}
            decade={decade}
            releaseType={releaseType}
            days={days}
            minRating={minRating}
            scope={scope}
            onReleaseTypeChange={(val) => setParam('releaseType', val)}
            onDaysChange={(val) => setParam('days', val)}
            onMinRatingChange={(val) => setParam('minRating', val)}
            onScopeChange={(val) => setParam('scope', val === 'community' ? '' : val)}
          />

          <div className="mt-6 overflow-hidden rounded-2xl border border-[#242433] bg-[#14141C]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#242433] bg-[#0A0A0E] text-xs uppercase text-[#8D8A9B]">
                  <tr>
                    <th className="w-14 px-4 py-3 text-center">Rank</th>
                    <th className="px-4 py-3">Release</th>
                    <th className="hidden px-4 py-3 md:table-cell">Genres</th>
                    <th className="px-4 py-3 text-right">Weighted Rating</th>
                    <th className="hidden px-4 py-3 text-right sm:table-cell">User Rating</th>
                    <th className="px-4 py-3 text-right">Votes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#242433]">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-[#A9A6B3]">
                        Running MongoDB user chart aggregation...
                      </td>
                    </tr>
                  ) : data && data.items.length > 0 ? (
                    data.items.map((row) => (
                      <tr key={row._id} className="transition hover:bg-[#1C1C28]/70">
                        <td className="font-mono-num px-4 py-3 text-center text-base font-bold text-[#FF3D5A]">
                          {row.rank}
                        </td>
                        <td className="px-4 py-3">
                          <Link to={`/albums/${row.slug}`} className="flex items-center gap-3">
                            <AlbumArtwork
                              title={row.title}
                              artist={row.artist}
                              releaseYear={row.releaseYear}
                              coverArt={row.coverArt}
                              coverImageUrl={row.coverImageUrl}
                              compact
                              className="h-12 w-12 shrink-0 rounded-md"
                            />
                            <div className="min-w-0">
                              <p className="font-display truncate font-bold text-[#F5F3EE] hover:text-[#FF3D5A]">
                                {row.title}
                              </p>
                              <p className="truncate text-xs text-[#A9A6B3]">
                                {row.artist} · <span className="font-mono-num">{row.releaseYear}</span>
                              </p>
                            </div>
                          </Link>
                        </td>
                        <td className="hidden px-4 py-3 md:table-cell">
                          <div className="flex flex-wrap gap-1">
                            {row.genres.map((g) => (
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
                          <div className="font-mono-num text-base font-bold text-[#F5F3EE]">
                            {row.weightedStars.toFixed(2)}
                            <span className="ml-0.5 text-xs font-normal text-[#8D8A9B]">/ 5</span>
                          </div>
                        </td>
                        <td className="hidden px-4 py-3 text-right sm:table-cell">
                          <ScoreBadge
                            label="Rating"
                            score={row.stats.userScore}
                            avgStars={row.stats.overallAvgStars}
                            compact
                          />
                        </td>
                        <td className="font-mono-num px-4 py-3 text-right text-xs text-[#A9A6B3]">
                          <div className="inline-flex items-center justify-end gap-2">
                            <span>{row.voteCount}</span>
                            <ItemOptionsMenu
                              target={{ type: 'album', album: row as unknown as AlbumSummary }}
                            />
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-[#A9A6B3]">
                        No releases rated yet — rate any song from the Global Top 50 or search above.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
