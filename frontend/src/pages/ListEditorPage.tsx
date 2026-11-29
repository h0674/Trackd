import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, Loader2, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { AlbumSummary, ExternalAlbumSearchItem } from '../types';
import { AlbumArtwork } from '../components/album/AlbumArtwork';

interface DraftItem {
  album: AlbumSummary;
  note: string;
}

export function ListEditorPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tagsRaw, setTagsRaw] = useState('Jazz, Late Night');
  const [isRanked, setIsRanked] = useState(true);
  const [items, setItems] = useState<DraftItem[]>([]);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ExternalAlbumSearchItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      return;
    }
    const controller = new AbortController();
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch<{ items: ExternalAlbumSearchItem[] }>(
          `/api/metadata/search?q=${encodeURIComponent(trimmed)}&limit=10`,
          { signal: controller.signal }
        );
        setResults(res.items);
      } catch {
        // ignore
      } finally {
        setSearching(false);
      }
    }, 260);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center text-[#A6A096]">
        Please sign in to publish a curated list.
      </div>
    );
  }

  const handleAddExternalAlbum = async (item: ExternalAlbumSearchItem) => {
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
      if (items.some((i) => i.album._id === res.album._id)) {
        toast.info('Album is already in your list');
        return;
      }
      setItems((prev) => [...prev, { album: res.album, note: '' }]);
    } catch (err: any) {
      toast.error(err.message || 'Could not import album');
    } finally {
      setImportingId(null);
    }
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    const copy = [...items];
    const [removed] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, removed);
    setItems(copy);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      toast.error('Add at least 1 album to your list');
      return;
    }
    setSaving(true);
    try {
      const tags = tagsRaw
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 6);
      const res = await apiFetch<{ list: { slug: string } }>('/api/lists', {
        method: 'POST',
        body: JSON.stringify({
          title,
          description,
          isRanked,
          tags,
          items: items.map((i) => ({ albumId: i.album._id, note: i.note })),
        }),
      });
      toast.success('Curated list published');
      navigate(`/lists/${res.list.slug}`);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-[#F3EFE6]">
        Create a Curated List
      </h1>
      <p className="mt-1 text-sm text-[#A6A096]">
        Search live metadata to add any album with liner notes and share your sequence with Trackd.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-lg border border-[#2A2A34] bg-[#16161B] p-5 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#A6A096]">
                List Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Best Rainy Midnight Jazz Pressings"
                className="w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3 py-2 text-sm text-[#F3EFE6]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#A6A096]">
                Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What connects these records?"
                className="w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3 py-2 text-sm text-[#F3EFE6]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#A6A096]">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={tagsRaw}
                  onChange={(e) => setTagsRaw(e.target.value)}
                  className="w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3 py-2 text-sm text-[#F3EFE6]"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-[#F3EFE6]">
                  <input
                    type="checkbox"
                    checked={isRanked}
                    onChange={(e) => setIsRanked(e.target.checked)}
                    className="accent-[#E5A93C]"
                  />
                  Numbered / Ranked List
                </label>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <h2 className="font-display text-lg font-bold text-[#F3EFE6]">
              Entries ({items.length})
            </h2>
            {items.length === 0 ? (
              <div className="rounded-md border border-dashed border-[#2A2A34] bg-[#16161B] p-8 text-center text-sm text-[#767169]">
                Search live metadata on the right to add albums.
              </div>
            ) : (
              items.map((item, idx) => (
                <div
                  key={item.album._id}
                  className="rounded-md border border-[#2A2A34] bg-[#16161B] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono-num w-6 text-sm font-bold text-[#E5A93C]">
                        #{idx + 1}
                      </span>
                      <AlbumArtwork
                        title={item.album.title}
                        artist={item.album.artist}
                        releaseYear={item.album.releaseYear}
                        coverArt={item.album.coverArt}
                        coverImageUrl={item.album.coverImageUrl}
                        compact
                        className="h-10 w-10 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#F3EFE6]">
                          {item.album.title}
                        </p>
                        <p className="truncate text-xs text-[#A6A096]">
                          {item.album.artist}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveItem(idx, -1)}
                        className="cursor-pointer rounded p-1 text-[#A6A096] hover:bg-[#1F1F26]"
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(idx, 1)}
                        className="cursor-pointer rounded p-1 text-[#A6A096] hover:bg-[#1F1F26]"
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setItems((prev) =>
                            prev.filter((i) => i.album._id !== item.album._id)
                          )
                        }
                        className="cursor-pointer rounded p-1 text-[#A6A096] hover:text-[#E05252]"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={item.note}
                    onChange={(e) => {
                      const val = e.target.value;
                      setItems((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, note: val } : x))
                      );
                    }}
                    placeholder="Curator note for this album (optional)"
                    className="mt-2 w-full rounded border border-[#2A2A34] bg-[#0E0E11] px-2.5 py-1.5 text-xs text-[#F3EFE6]"
                  />
                </div>
              ))
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="cursor-pointer rounded-md bg-[#E5A93C] px-6 py-2.5 text-sm font-semibold text-[#0E0E11] hover:bg-[#EEB752] disabled:opacity-50"
          >
            {saving ? 'Publishing...' : 'Publish List'}
          </button>
        </div>

        <aside className="lg:col-span-5">
          <div className="sticky top-20 rounded-lg border border-[#2A2A34] bg-[#16161B] p-4">
            <h2 className="font-display text-base font-bold text-[#F3EFE6]">
              Search Live Metadata to Add
            </h2>
            <div className="relative mt-3">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#34C77B]"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type album title or artist..."
                className="w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] py-2 pl-9 pr-3 text-sm text-[#F3EFE6]"
              />
            </div>
            <div className="mt-3 max-h-96 space-y-1.5 overflow-y-auto">
              {searching ? (
                <div className="flex items-center justify-center gap-2 py-6 text-xs text-[#A6A096]">
                  <Loader2 size={14} className="animate-spin text-[#34C77B]" />
                  Searching live metadata...
                </div>
              ) : results.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#767169]">
                  {query.trim().length < 2
                    ? 'Type at least 2 characters to search any album'
                    : 'No matches found'}
                </p>
              ) : (
                results.map((item) => {
                  const already = items.some(
                    (i) =>
                      i.album._id === item.existingAlbumId ||
                      (i.album.title.toLowerCase() === item.title.toLowerCase() &&
                        i.album.artist.toLowerCase() === item.artist.toLowerCase())
                  );
                  const busy = importingId === item.externalId;
                  return (
                    <button
                      key={`${item.provider}:${item.externalId}`}
                      type="button"
                      disabled={already || Boolean(importingId)}
                      onClick={() => handleAddExternalAlbum(item)}
                      className="flex w-full cursor-pointer items-center justify-between rounded-md border border-[#2A2A34] bg-[#0E0E11] p-2 text-left hover:border-[#34C77B]/50 disabled:opacity-40"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {item.coverImageUrl && (
                          <img
                            src={item.coverImageUrl}
                            alt={item.title}
                            className="h-10 w-10 shrink-0 rounded-sm border border-[#2A2A34] object-cover"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[#F3EFE6]">
                            {item.title}
                          </p>
                          <p className="truncate text-[11px] text-[#A6A096]">
                            {item.artist} · {item.releaseYear}
                          </p>
                        </div>
                      </div>
                      {busy ? (
                        <Loader2 size={14} className="shrink-0 animate-spin text-[#34C77B]" />
                      ) : (
                        <Plus size={15} className="shrink-0 text-[#34C77B]" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
