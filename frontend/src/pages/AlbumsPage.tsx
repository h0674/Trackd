import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, Search, SlidersHorizontal, Disc3 } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../lib/api';
import { openExternalRelease } from '../lib/catalog';
import { useAuth } from '../context/AuthContext';
import type { AlbumSummary, ExternalAlbumSearchItem } from '../types';
import { AlbumCard } from '../components/album/AlbumCard';
import { ItemOptionsMenu } from '../components/lists/ItemOptionsMenu';

interface AlbumsResponse {
  items: AlbumSummary[];
  total: number;
  page: number;
  totalPages: number;
  genres: string[];
  requiresAuth?: boolean;
}

const DECADES = [2020, 2010, 2000, 1990, 1980, 1970, 1960, 1950];

export function AlbumsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<AlbumsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const q = searchParams.get('q') || '';
  const searchType: 'all' | 'artist' =
    searchParams.get('type') === 'artist' ? 'artist' : 'all';
  const genre = searchParams.get('genre') || 'all';
  const decade = searchParams.get('decade') || '';
  const sort = searchParams.get('sort') || 'weighted';
  const page = Number(searchParams.get('page') || '1');

  const [inputQ, setInputQ] = useState(q);
  const [inputType, setInputType] = useState<'all' | 'artist'>(searchType);

  const [liveResults, setLiveResults] = useState<ExternalAlbumSearchItem[]>([]);
  const [liveSearching, setLiveSearching] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);

  useEffect(() => {
    setInputQ(q);
  }, [q]);

  useEffect(() => {
    setInputType(searchType);
  }, [searchType]);

  useEffect(() => {
    const trimmed = q.trim();
    if (trimmed.length < 2) {
      setLiveResults([]);
      return;
    }

    setLiveSearching(true);
    apiFetch<{ items: ExternalAlbumSearchItem[] }>(
      `/api/metadata/search?q=${encodeURIComponent(trimmed)}&limit=18&type=${searchType}`
    )
      .then((res) => {
        setLiveResults(res.items);
      })
      .catch((err: any) => {
        toast.error(err.message || 'Search failed');
      })
      .finally(() => setLiveSearching(false));
  }, [q, searchType]);

  useEffect(() => {
    if (q.trim().length >= 2) {
      setLoading(false);
      return;
    }
    if (!user) {
      setData({
        items: [],
        total: 0,
        page: 1,
        totalPages: 1,
        genres: [],
        requiresAuth: true,
      });
      setLoading(false);
      return;
    }
    setLoading(true);
    const params = new URLSearchParams();
    params.set('mine', 'true');
    if (genre && genre !== 'all') params.set('genre', genre);
    if (decade) params.set('decade', decade);
    params.set('sort', sort);
    params.set('page', String(page));
    params.set('limit', '24');

    apiFetch<AlbumsResponse>(`/api/albums?${params.toString()}`)
      .then(setData)
      .finally(() => setLoading(false));
  }, [q, genre, decade, sort, page, user?._id]);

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

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all') next.delete(key);
    else next.set(key, value);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams(searchParams);
    const trimmed = inputQ.trim();
    if (!trimmed) {
      next.delete('q');
      next.delete('type');
    } else {
      next.set('q', trimmed);
      if (inputType === 'artist') next.set('type', 'artist');
      else next.delete('type');
    }
    next.delete('page');
    setSearchParams(next);
  };

  const handleSelectSearchType = (mode: 'all' | 'artist') => {
    setInputType(mode);
    if (q.trim().length >= 2) {
      updateParam('type', mode === 'artist' ? 'artist' : '');
    }
  };

  const isSearchMode = q.trim().length >= 2;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#242433] pb-5 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-[#F5F3EE]">
            {isSearchMode ? 'Search Results' : 'Your Catalog'}
          </h1>
          <p className="mt-1 text-sm text-[#A9A6B3]">
            {isSearchMode
              ? 'Click any song or album to read reviews, listen, or rate'
              : user
              ? data && data.total > 0
                ? `${data.total} rated or reviewed ${data.total === 1 ? 'release' : 'releases'}`
                : 'Music you have rated or reviewed appears here'
              : 'Sign in to view the music you have rated and reviewed'}
          </p>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              size={15}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#38E08D]"
            />
            <input
              type="search"
              value={inputQ}
              onChange={(e) => setInputQ(e.target.value)}
              placeholder={
                inputType === 'artist'
                  ? 'Search by artist name...'
                  : 'Search any album, song, or artist...'
              }
              className="w-60 rounded-full border border-[#242433] bg-[#14141C] py-2 pl-9 pr-4 text-sm text-[#F5F3EE] placeholder-[#8D8A9B] sm:w-72"
            />
          </div>
          <div
            role="group"
            aria-label="Search filter"
            className="inline-flex items-center rounded-full border border-[#242433] bg-[#14141C] p-0.5"
          >
            {(['all', 'artist'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => handleSelectSearchType(mode)}
                className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  inputType === mode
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
            className="cursor-pointer whitespace-nowrap rounded-full bg-[#FF3D5A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#FF556E]"
          >
            Search
          </button>
          {isSearchMode && (
            <button
              type="button"
              onClick={() => {
                setInputQ('');
                setSearchParams({});
              }}
              className="cursor-pointer text-xs font-medium text-[#A9A6B3] hover:text-[#F5F3EE]"
            >
              Clear
            </button>
          )}
        </form>
      </div>

      {isSearchMode ? (
        liveSearching ? (
          <div className="mt-12 flex items-center justify-center gap-2 text-sm text-[#A9A6B3]">
            <Loader2 size={18} className="animate-spin text-[#38E08D]" />
            Searching for “{q}”...
          </div>
        ) : liveResults.length > 0 ? (
          <div className="stage-wall mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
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
                    {busy && (
                      <div className="absolute inset-0 flex items-center justify-center bg-[#0A0A0E]/60">
                        <Loader2 size={22} className="animate-spin text-[#FF3D5A]" />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col justify-between gap-1.5 p-3">
                    <div>
                      <h3 className="font-display line-clamp-1 text-sm font-bold text-[#F5F3EE] group-hover:text-[#FF3D5A]">
                        {item.title}
                      </h3>
                      <p className="line-clamp-1 text-xs text-[#A9A6B3]">
                        {item.artist} · <span className="font-mono-num">{item.releaseYear}</span>
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-1 text-[11px]">
                      <span className="font-mono-num text-[#8D8A9B]">
                        {item.resultType === 'song'
                          ? `Song${item.duration ? ` · ${item.duration}` : ''}`
                          : `${item.trackCount} ${
                              item.trackCount === 1 ? 'track' : 'tracks'
                            }`}
                      </span>
                      <ItemOptionsMenu
                        target={{ type: 'external', item }}
                        className="-mr-1"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-12 rounded-2xl border border-[#242433] bg-[#14141C] p-10 text-center">
            <p className="font-display text-lg font-bold text-[#F5F3EE]">
              No songs or albums found for “{q}”
            </p>
            <p className="mt-1 text-sm text-[#A9A6B3]">
              Try a different song title, album name, or artist.
            </p>
          </div>
        )
      ) : !user ? (
        <div className="mt-12 rounded-2xl border border-[#242433] bg-[#14141C] p-10 text-center">
          <Disc3 size={32} className="mx-auto text-[#38E08D]" />
          <h2 className="font-display mt-3 text-xl font-bold text-[#F5F3EE]">
            Sign in to view your rated catalog
          </h2>
          <p className="mt-1.5 text-sm text-[#A9A6B3]">
            Every song and album you rate or review is collected here, or use the search bar above anytime.
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <Link
              to="/login"
              className="rounded-full bg-[#FF3D5A] px-5 py-2 text-sm font-semibold text-white hover:bg-[#FF556E]"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="rounded-full bg-[#FF3D5A] px-5 py-2 text-sm font-semibold text-white hover:bg-[#FF556E]"
            >
              Sign up
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl border border-[#242433] bg-[#14141C] p-3">
            <SlidersHorizontal size={15} className="text-[#FF3D5A]" />
            <select
              value={genre}
              onChange={(e) => updateParam('genre', e.target.value)}
              className="rounded-lg border border-[#242433] bg-[#0A0A0E] px-3 py-1.5 text-sm text-[#F5F3EE]"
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
              className="rounded-lg border border-[#242433] bg-[#0A0A0E] px-3 py-1.5 text-sm text-[#F5F3EE]"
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
              className="rounded-lg border border-[#242433] bg-[#0A0A0E] px-3 py-1.5 text-sm text-[#F5F3EE]"
            >
              <option value="weighted">Highest Rated</option>
              <option value="popular">Most Rated</option>
              <option value="recent">Recently Rated</option>
              <option value="year_desc">Release Year (Newest)</option>
              <option value="year_asc">Release Year (Oldest)</option>
              <option value="title">Title (A–Z)</option>
            </select>

            {(genre !== 'all' || decade) && (
              <button
                type="button"
                onClick={() => setSearchParams({})}
                className="ml-auto cursor-pointer text-xs font-semibold text-[#FF3D5A] hover:underline"
              >
                Reset filters
              </button>
            )}
          </div>

          {loading ? (
            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {Array.from({ length: 10 }).map((_, i) => (
                <div
                  key={i}
                  className="aspect-[3/4] animate-pulse rounded-xl border border-[#242433] bg-[#14141C]"
                />
              ))}
            </div>
          ) : data && data.items.length > 0 ? (
            <>
              <div className="stage-wall mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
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
                    className="cursor-pointer rounded-full border border-[#242433] bg-[#14141C] px-4 py-1.5 text-sm text-[#F5F3EE] disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="font-mono-num px-3 text-sm text-[#A9A6B3]">
                    Page {data.page} of {data.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= data.totalPages}
                    onClick={() => updateParam('page', String(page + 1))}
                    className="cursor-pointer rounded-full border border-[#242433] bg-[#14141C] px-4 py-1.5 text-sm text-[#F5F3EE] disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="mt-12 rounded-2xl border border-[#242433] bg-[#14141C] p-10 text-center">
              <Disc3 size={30} className="mx-auto text-[#38E08D]" />
              <p className="font-display mt-3 text-lg font-bold text-[#F5F3EE]">
                No rated songs or albums yet
              </p>
              <p className="mt-1 text-sm text-[#A9A6B3]">
                Search above or pick a song from Global Top 50 to publish your first rating or review.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
