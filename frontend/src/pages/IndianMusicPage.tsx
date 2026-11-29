import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Disc3, Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../lib/api';
import { openExternalRelease } from '../lib/catalog';
import type {
  AlbumSummary,
  ExternalAlbumSearchItem,
  GlobalChartSong,
} from '../types';
import { ScoreBadge } from '../components/album/ScoreBadge';

const INDIAN_FILTERS = [
  'Bollywood',
  'India Top 50',
  'Punjabi',
  'Tamil',
  'Telugu',
  'Indie India',
  'Classical & Sufi',
] as const;

type IndianFilter = (typeof INDIAN_FILTERS)[number];

interface RecommendationsResponse {
  items: ExternalAlbumSearchItem[];
}

interface Top50Response {
  items: GlobalChartSong[];
  updatedAt: string;
  source: string;
}

export function IndianMusicPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialFilter = INDIAN_FILTERS.includes(
    (searchParams.get('filter') || 'Bollywood') as IndianFilter
  )
    ? ((searchParams.get('filter') || 'Bollywood') as IndianFilter)
    : 'Bollywood';

  const [activeFilter, setActiveFilter] = useState<IndianFilter>(initialFilter);
  const [filterText, setFilterText] = useState('');

  const [items, setItems] = useState<ExternalAlbumSearchItem[]>([]);
  const [top50, setTop50] = useState<GlobalChartSong[]>([]);
  const [loading, setLoading] = useState(true);
  const [openingId, setOpeningId] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    if (activeFilter === 'India Top 50') {
      apiFetch<Top50Response>('/api/charts/india-50')
        .then((res) => setTop50(res.items))
        .catch((err: any) => {
          toast.error(err.message || 'Could not load India Top 50 songs');
          setTop50([]);
        })
        .finally(() => setLoading(false));
      return;
    }

    apiFetch<RecommendationsResponse>(
      `/api/albums/discover/recommendations?genre=${encodeURIComponent(
        activeFilter
      )}&country=IN`
    )
      .then((res) => setItems(res.items))
      .catch((err: any) => {
        toast.error(err.message || 'Could not load Indian music');
        setItems([]);
      })
      .finally(() => setLoading(false));
  }, [activeFilter]);

  const handleSelectFilter = (filter: IndianFilter) => {
    setActiveFilter(filter);
    setFilterText('');
    const next = new URLSearchParams(searchParams);
    if (filter === 'Bollywood') next.delete('filter');
    else next.set('filter', filter);
    setSearchParams(next);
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

  const handleOpenTopSong = async (song: GlobalChartSong) => {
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
      toast.error(err.message || 'Could not open song review page');
    } finally {
      setOpeningId(null);
    }
  };

  const q = filterText.trim().toLowerCase();
  const filteredItems = q
    ? items.filter(
        (it) =>
          it.title.toLowerCase().includes(q) ||
          it.artist.toLowerCase().includes(q)
      )
    : items;

  const filteredTop50 = q
    ? top50.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.artist.toLowerCase().includes(q) ||
          s.genres.some((g) => g.toLowerCase().includes(q))
      )
    : top50;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#242433] pb-5 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-[#F5F3EE]">
            Indian Music
          </h1>
          <p className="mt-1 text-sm text-[#A9A6B3]">
            Explore Bollywood soundtracks, India Top 50 hits, and regional favorites — click any release to stream, rate, and review
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search
            size={14}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8D8A9B]"
          />
          <input
            type="search"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder={`Filter ${activeFilter} songs & albums...`}
            className="w-full rounded-full border border-[#2F2F42] bg-[#14141C] py-2 pl-9 pr-4 text-sm text-[#F5F3EE] placeholder:text-[#8D8A9B] focus:border-[#FF3D5A] focus:outline-none"
          />
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {INDIAN_FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => handleSelectFilter(f)}
            className={`cursor-pointer whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              activeFilter === f
                ? 'bg-[#FF3D5A] text-white'
                : 'border border-[#242433] bg-[#14141C] text-[#A9A6B3] hover:text-[#F5F3EE]'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {activeFilter === 'India Top 50' ? (
        <div className="mt-6 overflow-hidden rounded-2xl border border-[#242433] bg-[#14141C]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#242433] bg-[#0A0A0E] text-xs uppercase text-[#8D8A9B]">
                <tr>
                  <th className="w-16 px-4 py-3 text-center">Rank</th>
                  <th className="px-4 py-3">Song</th>
                  <th className="hidden px-4 py-3 md:table-cell">Genres</th>
                  <th className="hidden px-4 py-3 text-right sm:table-cell">User Rating</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#242433]">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center text-[#A9A6B3]">
                      <span className="inline-flex items-center gap-2">
                        <Loader2 size={16} className="animate-spin text-[#FF3D5A]" />
                        Loading India Top 50 songs...
                      </span>
                    </td>
                  </tr>
                ) : filteredTop50.length > 0 ? (
                  filteredTop50.map((song) => {
                    const busy = openingId === `song:${song.trackId}`;
                    return (
                      <tr
                        key={song.trackId}
                        onClick={() => !openingId && handleOpenTopSong(song)}
                        className="cursor-pointer transition hover:bg-[#1C1C28]/75"
                      >
                        <td className="font-mono-num px-4 py-3 text-center text-base font-bold text-[#FF3D5A]">
                          {song.rank}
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
                        <td className="hidden px-4 py-3 text-right sm:table-cell">
                          <ScoreBadge label="Rating" score={song.userScore ?? null} compact />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={Boolean(openingId)}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenTopSong(song);
                            }}
                            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-[#38E08D] px-3.5 py-1.5 text-xs font-bold text-[#0A0A0E] transition hover:bg-[#49EB9B] disabled:opacity-60"
                          >
                            {busy ? (
                              <>
                                <Loader2 size={12} className="animate-spin" /> Opening...
                              </>
                            ) : song.existingSlug ? (
                              'Open Review'
                            ) : (
                              'Review & Stream'
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center text-[#A9A6B3]">
                      No matching songs found in India Top 50.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : loading ? (
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 12 }).map((_, i) => (
            <div
              key={i}
              className="aspect-[3/4] animate-pulse rounded-xl border border-[#242433] bg-[#14141C]"
            />
          ))}
        </div>
      ) : filteredItems.length > 0 ? (
        <div className="stage-wall mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {filteredItems.map((item) => {
            const key = `${item.resultType || 'album'}:${item.externalId}`;
            const busy = openingId === key;
            return (
              <button
                key={`${item.provider}:${key}`}
                type="button"
                disabled={Boolean(openingId)}
                onClick={() => handleOpenRelease(item)}
                className="stage-tile group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-[#242433] bg-[#14141C] text-left disabled:opacity-60"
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
                    <span className="rounded-full bg-[#0A0A0E] px-2 py-0.5 text-[#8D8A9B]">
                      {item.resultType === 'song'
                        ? `Song${item.duration ? ` · ${item.duration}` : ''}`
                        : 'Album'}
                    </span>
                    <span className="font-semibold text-[#38E08D]">
                      {busy ? '...' : item.existingSlug ? 'Rated' : 'Listen & Rate'}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="mt-10 rounded-2xl border border-[#242433] bg-[#14141C] p-10 text-center text-sm text-[#A9A6B3]">
          No {activeFilter} songs or albums matched your filter.
        </div>
      )}
    </div>
  );
}
