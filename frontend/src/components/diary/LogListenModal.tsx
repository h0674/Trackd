import { useEffect, useState } from 'react';
import { X, Search, Loader2, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../../lib/api';
import type {
  AlbumSummary,
  ExternalAlbumSearchItem,
  ListenFormat,
  MetadataProvider,
} from '../../types';
import { HalfStarRating } from '../album/HalfStarRating';
import { AlbumArtwork } from '../album/AlbumArtwork';

interface LogListenModalProps {
  open: boolean;
  onClose: () => void;
  initialAlbum?: AlbumSummary | null;
  onSaved?: () => void;
}

const FORMATS: ListenFormat[] = ['Vinyl', 'Digital', 'CD', 'Cassette', 'Live'];

export function LogListenModal({
  open,
  onClose,
  initialAlbum = null,
  onSaved,
}: LogListenModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ExternalAlbumSearchItem[]>([]);
  const [provider, setProvider] = useState<MetadataProvider>('itunes');
  const [spotifyConfigured, setSpotifyConfigured] = useState(false);
  const [searching, setSearching] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);

  const [selectedAlbum, setSelectedAlbum] = useState<AlbumSummary | null>(initialAlbum);
  const [listenedOn, setListenedOn] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [format, setFormat] = useState<ListenFormat>('Vinyl');
  const [rating, setRating] = useState<number>(4);
  const [includeRating, setIncludeRating] = useState(true);
  const [isRelisten, setIsRelisten] = useState(false);
  const [favoriteTrack, setFavoriteTrack] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSelectedAlbum(initialAlbum);
    setFavoriteTrack('');
  }, [initialAlbum, open]);

  useEffect(() => {
    if (!open) return;
    apiFetch<{ activeProvider: MetadataProvider; spotifyConfigured: boolean }>(
      '/api/metadata/status'
    )
      .then((res) => {
        setProvider(res.activeProvider);
        setSpotifyConfigured(res.spotifyConfigured);
      })
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    if (!open || selectedAlbum) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      return;
    }

    const controller = new AbortController();
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch<{
          provider: MetadataProvider;
          spotifyConfigured: boolean;
          items: ExternalAlbumSearchItem[];
        }>(`/api/metadata/search?q=${encodeURIComponent(trimmed)}&limit=8`, {
          signal: controller.signal,
        });
        setProvider(res.provider);
        setSpotifyConfigured(res.spotifyConfigured);
        setResults(res.items);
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
  }, [query, open, selectedAlbum]);

  if (!open) return null;

  const handleSelectAndImport = async (item: ExternalAlbumSearchItem) => {
    setImportingId(item.externalId);
    try {
      const res = await apiFetch<{ album: AlbumSummary; created: boolean }>(
        '/api/metadata/import',
        {
          method: 'POST',
          body: JSON.stringify({
            provider: item.provider,
            externalId: item.externalId,
          }),
        }
      );
      setSelectedAlbum(res.album);
      if (res.created) {
        toast.success(
          `Imported "${res.album.title}" (${res.album.tracklist?.length ?? 0} tracks)`
        );
      }
    } catch (err: any) {
      toast.error(err.message || 'Could not import album metadata');
    } finally {
      setImportingId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAlbum) {
      toast.error('Search and pick an album first');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/diary', {
        method: 'POST',
        body: JSON.stringify({
          albumId: selectedAlbum._id,
          listenedOn,
          format,
          isRelisten,
          rating: includeRating ? rating : undefined,
          favoriteTrack: favoriteTrack || undefined,
          notes,
          syncReview: includeRating,
        }),
      });
      toast.success(`Logged "${selectedAlbum.title}" to your listening diary`);
      setNotes('');
      setFavoriteTrack('');
      onSaved?.();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Could not save diary entry');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-lg border border-[#2A2A34] bg-[#16161B] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#2A2A34] pb-3">
          <h2 className="font-display text-xl font-bold text-[#F3EFE6]">
            Log &amp; Rate an Album
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded p-1 text-[#A6A096] hover:bg-[#1F1F26] hover:text-[#F3EFE6]"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {!selectedAlbum ? (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium text-[#A6A096]">
                  Search live metadata (auto-imports on selection)
                </label>
                <span className="font-mono-num text-[11px] text-[#767169]">
                  {spotifyConfigured ? 'Spotify API' : `Live (${provider})`}
                </span>
              </div>
              <div className="relative">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#34C77B]"
                />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Type album, artist, or paste Spotify album URL..."
                  className="w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] py-2 pl-9 pr-3 text-sm text-[#F3EFE6]"
                />
              </div>
              <div className="mt-2 max-h-56 space-y-1 overflow-y-auto rounded-md border border-[#2A2A34] bg-[#0E0E11] p-1.5">
                {searching ? (
                  <div className="flex items-center justify-center gap-2 py-6 text-xs text-[#A6A096]">
                    <Loader2 size={14} className="animate-spin text-[#34C77B]" />
                    Searching live metadata...
                  </div>
                ) : results.length === 0 ? (
                  <p className="py-5 text-center text-xs text-[#767169]">
                    {query.trim().length < 2
                      ? 'Type at least 2 characters (e.g. "Kind of Blue" or "Blonde")'
                      : 'No live matches found'}
                  </p>
                ) : (
                  results.map((item) => {
                    const busy = importingId === item.externalId;
                    return (
                      <button
                        key={`${item.provider}:${item.externalId}`}
                        type="button"
                        disabled={Boolean(importingId)}
                        onClick={() => handleSelectAndImport(item)}
                        className="flex w-full cursor-pointer items-center justify-between gap-3 rounded p-1.5 text-left hover:bg-[#1F1F26] disabled:opacity-60"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {item.coverImageUrl ? (
                            <img
                              src={item.coverImageUrl}
                              alt={item.title}
                              className="h-10 w-10 shrink-0 rounded-sm border border-[#2A2A34] object-cover"
                            />
                          ) : (
                            <div className="h-10 w-10 shrink-0 rounded-sm bg-[#1F1F26]" />
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[#F3EFE6]">
                              {item.title}
                            </p>
                            <p className="truncate text-xs text-[#A6A096]">
                              {item.artist} · {item.releaseYear} ·{' '}
                              <span className="font-mono-num">
                                {item.trackCount} tracks
                              </span>
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 text-[11px] font-semibold text-[#34C77B]">
                          {busy ? 'Importing...' : 'Select'}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-md border border-[#2A2A34] bg-[#0E0E11] p-3">
              <div className="flex min-w-0 items-center gap-3">
                <AlbumArtwork
                  title={selectedAlbum.title}
                  artist={selectedAlbum.artist}
                  releaseYear={selectedAlbum.releaseYear}
                  coverArt={selectedAlbum.coverArt}
                  coverImageUrl={selectedAlbum.coverImageUrl}
                  compact
                  className="h-12 w-12 shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-display truncate text-sm font-semibold text-[#F3EFE6]">
                    {selectedAlbum.title}
                  </p>
                  <p className="truncate text-xs text-[#A6A096]">
                    {selectedAlbum.artist} · {selectedAlbum.releaseYear}
                    {selectedAlbum.tracklist && selectedAlbum.tracklist.length > 0 && (
                      <span className="font-mono-num">
                        {' '}
                        · {selectedAlbum.tracklist.length} tracks
                      </span>
                    )}
                  </p>
                  {selectedAlbum.spotifyUrl && (
                    <a
                      href={selectedAlbum.spotifyUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#34C77B] hover:underline"
                    >
                      Spotify <ExternalLink size={10} />
                    </a>
                  )}
                </div>
              </div>
              {!initialAlbum && (
                <button
                  type="button"
                  onClick={() => setSelectedAlbum(null)}
                  className="shrink-0 cursor-pointer text-xs text-[#E5A93C] hover:underline"
                >
                  Change
                </button>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#A6A096]">
                Listened on
              </label>
              <input
                type="date"
                value={listenedOn}
                onChange={(e) => setListenedOn(e.target.value)}
                className="font-mono-num w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3 py-2 text-sm text-[#F3EFE6]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#A6A096]">
                Format
              </label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as ListenFormat)}
                className="w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3 py-2 text-sm text-[#F3EFE6]"
              >
                {FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#2A2A34] bg-[#0E0E11] p-3">
            <div className="flex items-center gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-[#A6A096]">
                <input
                  type="checkbox"
                  checked={includeRating}
                  onChange={(e) => setIncludeRating(e.target.checked)}
                  className="accent-[#34C77B]"
                />
                Rate album
              </label>
              {includeRating && (
                <div className="flex items-center gap-2">
                  <HalfStarRating value={rating} onChange={setRating} size="md" />
                  <span className="font-mono-num text-sm font-semibold text-[#34C77B]">
                    {rating.toFixed(1)}
                  </span>
                </div>
              )}
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-[#A6A096]">
              <input
                type="checkbox"
                checked={isRelisten}
                onChange={(e) => setIsRelisten(e.target.checked)}
                className="accent-[#E5A93C]"
              />
              Relisten
            </label>
          </div>

          {selectedAlbum?.tracklist && selectedAlbum.tracklist.length > 0 && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[#A6A096]">
                Standout song (optional)
              </label>
              <select
                value={favoriteTrack}
                onChange={(e) => setFavoriteTrack(e.target.value)}
                className="w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3 py-2 text-sm text-[#F3EFE6]"
              >
                <option value="">Pick a track from the album...</option>
                {selectedAlbum.tracklist.map((tr) => (
                  <option key={tr.number} value={tr.title}>
                    {String(tr.number).padStart(2, '0')}. {tr.title} ({tr.duration})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-[#A6A096]">
              Liner notes (optional)
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Standout moments, mood, pressing notes..."
              className="w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3 py-2 text-sm text-[#F3EFE6] placeholder-[#767169]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-md border border-[#2A2A34] px-4 py-2 text-sm text-[#A6A096] hover:text-[#F3EFE6]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer rounded-md bg-[#34C77B] px-5 py-2 text-sm font-semibold text-[#0E0E11] hover:bg-[#3FD688] disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save to Diary'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
