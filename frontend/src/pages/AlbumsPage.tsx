import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, Search, SlidersHorizontal, Disc3 } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../lib/api';
import type {
  AlbumSummary,
  ExternalAlbumSearchItem,
  MetadataProvider,
} from '../types';
import { AlbumCard } from '../components/album/AlbumCard';

interface AlbumsResponse {
  items: AlbumSummary[];
  total: number;
  page: number;
  totalPages: number;
  genres: string[];
}

const DECADES = [2020, 2010, 2000, 1990, 1980, 1970, 1960, 1950];

export function AlbumsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<AlbumsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const q = searchParams.get('q') || '';
  const genre = searchParams.get('genre') || 'all';
  const decade = searchParams.get('decade') || '';
  const sort = searchParams.get('sort') || 'weighted';
  const page = Number(searchParams.get('page') || '1');

  const [inputQ, setInputQ] = useState(q);

  // Live metadata search results when `q` is non-empty
  const [liveResults, setLiveResults] = useState<ExternalAlbumSearchItem[]>([]);
  const [liveProvider, setLiveProvider] = useState<MetadataProvider>('itunes');
  const [liveSearching, setLiveSearching] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);

  useEffect(() => {
    setInputQ(q);
  }, [q]);

  // When `q` is provided, search live metadata directly
  useEffect(() => {
    const trimmed = q.trim();
    if (trimmed.length < 2) {
      setLiveResults([]);
      return;
    }

    setLiveSearching(true);
    apiFetch<{
      provider: MetadataProvider;
      items: ExternalAlbumSearchItem[];
    }>(`/api/metadata/search?q=${encodeURIComponent(trimmed)}&limit=12`)
      .then((res) => {
        setLiveProvider(res.provider);
        setLiveResults(res.items);
      })
      .catch((err: any) => {
        toast.error(err.message || 'Live metadata search failed');
      })
      .finally(() => setLiveSearching(false));
  }, [q]);

  // When `q` is empty, load Trackd's imported/rated community catalog
  useEffect(() => {
    if (q.trim().length >= 2) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const params = new URLSearchParams();
    if (genre && genre !== 'all') params.set('genre', genre);
    if (decade) params.set('decade', decade);
    params.set('sort', sort);
    params.set('page', String(page));
    params.set('limit', '24');

    apiFetch<AlbumsResponse>(`/api/albums?${params.toString()}`)
      .then(setData)
      .finally(() => setLoading(false));
  }, [q, genre, decade, sort, page]);

  const handleOpenOrAutoImport = async (item: ExternalAlbumSearchItem) => {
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

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all') next.delete(key);
    else next.set(key, value);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateParam('q', inputQ.trim());
  };

  const isLiveSearchMode = q.trim().length >= 2;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#2A2A34] pb-5 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#F3EFE6]">
            {isLiveSearchMode ? 'Live Album Search' : 'Catalog Explorer'}
          </h1>
          <p className="mt-1 text-sm text-[#A6A096]">
            {isLiveSearchMode
              ? `Searching live metadata (${liveProvider}) — click any release to import & rate automatically`
              : data && data.total > 0
              ? `${data.total} imported & community-rated releases`
              : 'Search any album above to import its cover art, songs, and durations automatically'}
          </p>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
          <div className="relative">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#34C77B]"
            />
            <input
              type="search"
              value={inputQ}
              onChange={(e) => setInputQ(e.target.value)}
              placeholder="Search any album or paste Spotify URL..."
              className="w-64 rounded-md border border-[#2A2A34] bg-[#16161B] py-2 pl-9 pr-3 text-sm text-[#F3EFE6] sm:w-72"
            />
          </div>
          <button
            type="submit"
            className="cursor-pointer whitespace-nowrap rounded-md bg-[#E5A93C] px-4 py-2 text-sm font-semibold text-[#0E0E11] hover:bg-[#EEB752]"
          >
            Search
          </button>
          {isLiveSearchMode && (
            <button
              type="button"
              onClick={() => {
                setInputQ('');
                setSearchParams({});
              }}
              className="cursor-pointer text-xs font-medium text-[#A6A096] hover:text-[#F3EFE6]"
            >
              Clear
            </button>
          )}
        </form>
      </div>

      {isLiveSearchMode ? (
        liveSearching ? (
          <div className="mt-12 flex items-center justify-center gap-2 text-sm text-[#A6A096]">
            <Loader2 size={18} className="animate-spin text-[#34C77B]" />
            Searching live metadata for “{q}”...
          </div>
        ) : liveResults.length > 0 ? (
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {liveResults.map((item) => {
              const busy = importingId === item.externalId;
              return (
                <button
                  key={`${item.provider}:${item.externalId}`}
                  type="button"
                  disabled={Boolean(importingId)}
                  onClick={() => handleOpenOrAutoImport(item)}
                  className="group flex cursor-pointer flex-col rounded-md border border-[#2A2A34] bg-[#16161B] p-2.5 text-left transition hover:border-[#34C77B]/60 hover:bg-[#1C1C23] disabled:opacity-60"
                >
                  <div className="relative aspect-square overflow-hidden rounded-sm border border-[#2A2A34] bg-[#0E0E11]">
                    {item.coverImageUrl ? (
                      <img
                        src={item.coverImageUrl}
                        alt={item.title}
                        loading="lazy"
                        className="block h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[#767169]">
                        <Disc3 size={28} />
                      </div>
                    )}
                  </div>
                  <div className="mt-2.5 flex flex-1 flex-col justify-between gap-1.5">
                    <div>
                      <h3 className="font-display line-clamp-1 text-sm font-semibold text-[#F3EFE6] group-hover:text-[#34C77B]">
                        {item.title}
                      </h3>
                      <p className="line-clamp-1 text-xs text-[#A6A096]">
                        {item.artist} · <span className="font-mono-num">{item.releaseYear}</span>
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-1 text-[11px]">
                      <span className="font-mono-num text-[#767169]">
                        {item.trackCount} tracks
                      </span>
                      <span className="font-semibold text-[#34C77B]">
                        {busy ? 'Importing...' : item.existingSlug ? 'Open' : 'Import & Rate'}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-12 rounded-lg border border-[#2A2A34] bg-[#16161B] p-10 text-center">
            <p className="font-display text-lg font-semibold text-[#F3EFE6]">
              No live metadata results found for “{q}”
            </p>
            <p className="mt-1 text-sm text-[#A6A096]">
              Check the spelling, or propose a rare release via Submit Album.
            </p>
          </div>
        )
      ) : (
        <>
          {/* Filters Bar */}
          <div className="mt-5 flex flex-wrap items-center gap-3 rounded-md border border-[#2A2A34] bg-[#16161B] p-3">
            <SlidersHorizontal size={15} className="text-[#E5A93C]" />
            <select
              value={genre}
              onChange={(e) => updateParam('genre', e.target.value)}
              className="rounded border border-[#2A2A34] bg-[#0E0E11] px-3 py-1.5 text-sm text-[#F3EFE6]"
            >
              <option value="all">All Genres</option>
              {(data?.genres ?? []).map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            <select
              value={decade}
              onChange={(e) => updateParam('decade', e.target.value)}
              className="rounded border border-[#2A2A34] bg-[#0E0E11] px-3 py-1.5 text-sm text-[#F3EFE6]"
            >
              <option value="">All Decades</option>
              {DECADES.map((d) => (
                <option key={d} value={String(d)}>
                  {d}s
                </option>
              ))}
            </select>

            <select
              value={sort}
              onChange={(e) => updateParam('sort', e.target.value)}
              className="rounded border border-[#2A2A34] bg-[#0E0E11] px-3 py-1.5 text-sm text-[#F3EFE6]"
            >
              <option value="weighted">Highest Rated</option>
              <option value="critic">Critic Score</option>
              <option value="audience">Audience Score</option>
              <option value="popular">Most Rated</option>
              <option value="recent">Recently Imported</option>
              <option value="year_desc">Release Year (Newest)</option>
              <option value="year_asc">Release Year (Oldest)</option>
              <option value="title">Title (A–Z)</option>
            </select>

            {(genre !== 'all' || decade) && (
              <button
                type="button"
                onClick={() => setSearchParams({})}
                className="ml-auto cursor-pointer text-xs font-medium text-[#E5A93C] hover:underline"
              >
                Reset filters
              </button>
            )}
          </div>

          {loading ? (
            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="aspect-[3/4] animate-pulse rounded-md border border-[#2A2A34] bg-[#16161B]"
                />
              ))}
            </div>
          ) : data && data.items.length > 0 ? (
            <>
              <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {data.items.map((album) => (
                  <AlbumCard key={album._id} album={album} />
                ))}
              </div>

              {data.totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => updateParam('page', String(page - 1))}
                    className="cursor-pointer rounded border border-[#2A2A34] bg-[#16161B] px-3.5 py-1.5 text-sm text-[#F3EFE6] disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="font-mono-num px-3 text-sm text-[#A6A096]">
                    Page {data.page} of {data.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= data.totalPages}
                    onClick={() => updateParam('page', String(page + 1))}
                    className="cursor-pointer rounded border border-[#2A2A34] bg-[#16161B] px-3.5 py-1.5 text-sm text-[#F3EFE6] disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="mt-12 rounded-lg border border-[#2A2A34] bg-[#16161B] p-10 text-center">
              <Disc3 size={30} className="mx-auto text-[#34C77B]" />
              <p className="font-display mt-3 text-lg font-semibold text-[#F3EFE6]">
                No albums imported yet
              </p>
              <p className="mt-1 text-sm text-[#A6A096]">
                Use the live search bar above to find any album — it will import automatically with cover art, songs, and durations.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
