import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Plus, RotateCw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { DiaryItem, ListenFormat } from '../types';
import { AlbumArtwork } from '../components/album/AlbumArtwork';
import { HalfStarRating } from '../components/album/HalfStarRating';

const FORMAT_FILTERS: ('all' | ListenFormat)[] = [
  'all',
  'Vinyl',
  'Digital',
  'CD',
  'Cassette',
  'Live',
];

export function DiaryPage({
  onOpenLogModal,
  refreshKey,
}: {
  onOpenLogModal: () => void;
  refreshKey: number;
}) {
  const { user } = useAuth();
  const [entries, setEntries] = useState<DiaryItem[]>([]);
  const [format, setFormat] = useState<'all' | ListenFormat>('all');
  const [relistensOnly, setRelistensOnly] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadDiary = useCallback(async () => {
    if (!user) {
      setEntries([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams({
        username: user.username,
        format,
        limit: '60',
      });
      if (relistensOnly) params.set('relistensOnly', 'true');
      const res = await apiFetch<{ items: DiaryItem[] }>(
        `/api/diary?${params.toString()}`
      );
      setEntries(res.items);
    } catch {
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [user, format, relistensOnly]);

  useEffect(() => {
    loadDiary();
  }, [loadDiary, refreshKey]);

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/diary/${id}`, { method: 'DELETE' });
      setEntries((prev) => prev.filter((e) => e._id !== id));
      toast.success('Diary entry deleted');
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Calendar size={32} className="mx-auto text-[#34C77B]" />
        <h1 className="font-display mt-3 text-2xl font-bold text-[#F3EFE6]">
          Your Listening Diary
        </h1>
        <p className="mt-2 text-sm text-[#A6A096]">
          Sign in to log albums from live metadata, track formats, and build your chronological spin log.
        </p>
        <Link
          to="/login"
          className="mt-5 inline-block rounded-md bg-[#E5A93C] px-5 py-2.5 text-sm font-semibold text-[#0E0E11]"
        >
          Sign In
        </Link>
      </div>
    );
  }

  const grouped = entries.reduce<Record<string, DiaryItem[]>>((acc, item) => {
    const d = new Date(item.listenedOn);
    const key = d.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#2A2A34] pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display flex items-center gap-2.5 text-3xl font-bold text-[#F3EFE6]">
            <Calendar size={26} className="text-[#34C77B]" />
            Listening Diary
          </h1>
          <p className="mt-1 text-sm text-[#A6A096]">
            Your chronological turntable &amp; headphone log (@{user.username})
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenLogModal}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#34C77B] px-4 py-2 text-sm font-semibold text-[#0E0E11] hover:bg-[#3FD688]"
        >
          <Plus size={16} /> Log a Listen
        </button>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#2A2A34] bg-[#16161B] p-3">
        <div className="flex flex-wrap gap-1.5">
          {FORMAT_FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFormat(f)}
              className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium capitalize ${
                format === f
                  ? 'bg-[#34C77B] font-semibold text-[#0E0E11]'
                  : 'border border-[#2A2A34] bg-[#0E0E11] text-[#A6A096] hover:text-[#F3EFE6]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs text-[#A6A096]">
          <input
            type="checkbox"
            checked={relistensOnly}
            onChange={(e) => setRelistensOnly(e.target.checked)}
            className="accent-[#E5A93C]"
          />
          Relistens only
        </label>
      </div>

      {loading ? (
        <div className="mt-6 space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-md border border-[#2A2A34] bg-[#16161B]"
            />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="mt-10 rounded-lg border border-[#2A2A34] bg-[#16161B] p-10 text-center">
          <p className="font-display text-lg font-semibold text-[#F3EFE6]">
            No spins logged yet
          </p>
          <p className="mt-1 text-sm text-[#A6A096]">
            Use the Log Listen button to search any album and record today’s session.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-8">
          {Object.entries(grouped).map(([monthLabel, items]) => (
            <section key={monthLabel}>
              <h2 className="font-display mb-3 border-b border-[#2A2A34] pb-1.5 text-lg font-bold text-[#E5A93C]">
                {monthLabel}
              </h2>
              <div className="space-y-2.5">
                {items.map((entry) => {
                  const dateObj = new Date(entry.listenedOn);
                  return (
                    <div
                      key={entry._id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-[#2A2A34] bg-[#16161B] p-3.5"
                    >
                      <div className="flex items-center gap-4 min-w-0 flex-1">
                        <div className="font-mono-num w-11 shrink-0 rounded border border-[#2A2A34] bg-[#0E0E11] py-1 text-center">
                          <div className="text-[10px] uppercase text-[#767169]">
                            {dateObj.toLocaleDateString('en-US', { weekday: 'short' })}
                          </div>
                          <div className="text-base font-bold text-[#F3EFE6]">
                            {String(dateObj.getDate()).padStart(2, '0')}
                          </div>
                        </div>

                        <Link to={`/albums/${entry.album.slug}`} className="shrink-0">
                          <AlbumArtwork
                            title={entry.album.title}
                            artist={entry.album.artist}
                            releaseYear={entry.album.releaseYear}
                            coverArt={entry.album.coverArt}
                            coverImageUrl={entry.album.coverImageUrl}
                            compact
                            className="h-12 w-12"
                          />
                        </Link>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              to={`/albums/${entry.album.slug}`}
                              className="font-display truncate text-base font-semibold text-[#F3EFE6] hover:text-[#E5A93C]"
                            >
                              {entry.album.title}
                            </Link>
                            <span className="rounded border border-[#2A2A34] bg-[#0E0E11] px-2 py-0.5 text-[11px] text-[#A6A096]">
                              {entry.format}
                            </span>
                            {entry.isRelisten && (
                              <span className="inline-flex items-center gap-1 rounded bg-[#E5A93C]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#E5A93C]">
                                <RotateCw size={10} /> Relisten
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#A6A096]">
                            {entry.album.artist} · {entry.album.releaseYear}
                          </p>
                          {entry.notes && (
                            <p className="mt-1 line-clamp-2 text-xs text-[#A6A096]/90">
                              {entry.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        {entry.rating && (
                          <div className="flex items-center gap-1.5">
                            <HalfStarRating value={entry.rating} readOnly size="sm" />
                            <span className="font-mono-num text-xs font-semibold text-[#F3EFE6]">
                              {entry.rating.toFixed(1)}
                            </span>
                          </div>
                        )}
                        {user._id === entry.user && (
                          <button
                            type="button"
                            onClick={() => handleDelete(entry._id)}
                            className="cursor-pointer rounded p-1.5 text-[#767169] hover:text-[#E05252]"
                            title="Delete entry"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
