import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BarChart3, Info } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AlbumArtwork } from '../components/album/AlbumArtwork';
import { ScoreBadge } from '../components/album/ScoreBadge';

interface ChartAlbumItem {
  rank: number;
  _id: string;
  slug: string;
  title: string;
  artist: string;
  releaseYear: number;
  label: string;
  genres: string[];
  coverArt: any;
  coverImageUrl?: string;
  stats: {
    criticScore: number | null;
    audienceScore: number | null;
    totalRatings: number;
    scoreSpread: number | null;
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
    scoreMode: 'blended' | 'critic' | 'audience';
  };
  facets: {
    genres: { genre: string; count: number }[];
    decades: { decade: number; count: number }[];
  };
}

export function ChartsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<ChartsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const genre = searchParams.get('genre') || 'all';
  const decade = searchParams.get('decade') || '';
  const scoreMode = (searchParams.get('scoreMode') || 'blended') as
    | 'blended'
    | 'critic'
    | 'audience';
  const minRatings = searchParams.get('minRatings') || '1';
  const page = Number(searchParams.get('page') || '1');

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (genre !== 'all') params.set('genre', genre);
    if (decade) params.set('decade', decade);
    params.set('scoreMode', scoreMode);
    params.set('minRatings', minRatings);
    params.set('page', String(page));
    params.set('limit', '25');

    apiFetch<ChartsResponse>(`/api/charts?${params.toString()}`)
      .then(setData)
      .finally(() => setLoading(false));
  }, [genre, decade, scoreMode, minRatings, page]);

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all') next.delete(key);
    else next.set(key, value);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#2A2A34] pb-5 lg:flex-row lg:items-end">
        <div>
          <h1 className="font-display flex items-center gap-2.5 text-3xl font-bold text-[#F3EFE6]">
            <BarChart3 size={26} className="text-[#E5A93C]" />
            Weighted Genre Charts
          </h1>
          <p className="mt-1 text-sm text-[#A6A096]">
            Live Bayesian rankings computed directly inside MongoDB aggregation pipelines
          </p>
        </div>

        {/* Score Mode Switch */}
        <div className="inline-flex rounded-md border border-[#2A2A34] bg-[#16161B] p-1 text-xs">
          {(
            [
              { key: 'blended', label: 'Blended (40/60)' },
              { key: 'critic', label: 'Verified Critics' },
              { key: 'audience', label: 'Audience Only' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.key}
              type="button"
              onClick={() => setParam('scoreMode', mode.key)}
              className={`cursor-pointer rounded px-3 py-1.5 font-medium transition ${
                scoreMode === mode.key
                  ? 'bg-[#E5A93C] font-semibold text-[#0E0E11]'
                  : 'text-[#A6A096] hover:text-[#F3EFE6]'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* Genre Chips & Decade/Threshold Controls */}
      <div className="mt-5 space-y-3 rounded-md border border-[#2A2A34] bg-[#16161B] p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setParam('genre', 'all')}
            className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium ${
              genre === 'all'
                ? 'bg-[#F3EFE6] text-[#0E0E11]'
                : 'border border-[#2A2A34] bg-[#0E0E11] text-[#A6A096] hover:text-[#F3EFE6]'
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
                  ? 'bg-[#E5A93C] font-semibold text-[#0E0E11]'
                  : 'border border-[#2A2A34] bg-[#0E0E11] text-[#A6A096] hover:text-[#F3EFE6]'
              }`}
            >
              {g.genre} <span className="font-mono-num opacity-70">({g.count})</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#2A2A34] pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={decade}
              onChange={(e) => setParam('decade', e.target.value)}
              className="rounded border border-[#2A2A34] bg-[#0E0E11] px-2.5 py-1.5 text-xs text-[#F3EFE6]"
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
              className="rounded border border-[#2A2A34] bg-[#0E0E11] px-2.5 py-1.5 text-xs text-[#F3EFE6]"
            >
              <option value="1">Min 1 rating</option>
              <option value="3">Min 3 ratings</option>
              <option value="5">Min 5 ratings</option>
            </select>
          </div>

          {data && (
            <div className="font-mono-num flex items-center gap-2 text-[#A6A096]">
              <Info size={13} className="text-[#E5A93C]" />
              <span>
                WR = (v/(v+{data.formula.m}))·R + ({data.formula.m}/(v+{data.formula.m}))·C · C ={' '}
                {data.formula.C.toFixed(2)}★ ({data.formula.CScore})
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Dense Chart Table */}
      <div className="mt-6 overflow-hidden rounded-lg border border-[#2A2A34] bg-[#16161B]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#2A2A34] bg-[#0E0E11] text-xs uppercase text-[#767169]">
              <tr>
                <th className="w-14 px-4 py-3 text-center">Rank</th>
                <th className="px-4 py-3">Album</th>
                <th className="hidden px-4 py-3 md:table-cell">Genres</th>
                <th className="px-4 py-3 text-right">Weighted</th>
                <th className="hidden px-4 py-3 text-right sm:table-cell">Critics</th>
                <th className="hidden px-4 py-3 text-right sm:table-cell">Audience</th>
                <th className="px-4 py-3 text-right">Votes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A2A34]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-[#A6A096]">
                    Running MongoDB weighted chart aggregation...
                  </td>
                </tr>
              ) : data && data.items.length > 0 ? (
                data.items.map((row) => (
                  <tr key={row._id} className="transition hover:bg-[#1F1F26]/70">
                    <td className="font-mono-num px-4 py-3 text-center text-base font-bold text-[#E5A93C]">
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
                          className="h-12 w-12 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-display truncate font-semibold text-[#F3EFE6] hover:text-[#E5A93C]">
                            {row.title}
                          </p>
                          <p className="truncate text-xs text-[#A6A096]">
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
                            className="rounded border border-[#2A2A34] bg-[#0E0E11] px-2 py-0.5 text-[11px] text-[#A6A096]"
                          >
                            {g}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="font-mono-num text-base font-bold text-[#F3EFE6]">
                        {row.weightedScore.toFixed(1)}
                      </div>
                      <div className="font-mono-num text-[11px] text-[#767169]">
                        {row.weightedStars.toFixed(2)}★
                      </div>
                    </td>
                    <td className="hidden px-4 py-3 text-right sm:table-cell">
                      <ScoreBadge
                        label="C"
                        score={row.stats.criticScore}
                        variant="critic"
                        compact
                      />
                    </td>
                    <td className="hidden px-4 py-3 text-right sm:table-cell">
                      <ScoreBadge
                        label="A"
                        score={row.stats.audienceScore}
                        variant="audience"
                        compact
                      />
                    </td>
                    <td className="font-mono-num px-4 py-3 text-right text-xs text-[#A6A096]">
                      {row.voteCount}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-[#A6A096]">
                    No albums matched these chart filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
