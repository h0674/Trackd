import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, Loader2, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../lib/api';
import { openExternalRelease } from '../lib/catalog';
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
      <div className="mx-auto max-w-2xl px-4 py-16 text-center text-[#A9A6B3]">
        Please sign in to publish a curated list.
      </div>
    );
  }

  const handleAddExternalAlbum = async (item: ExternalAlbumSearchItem) => {
    setImportingId(`${item.resultType || 'album'}:${item.externalId}`);
    try {
      const album = await openExternalRelease(item);
      if (items.some((i) => i.album._id === album._id)) {
        toast.info('Already in your list');
        return;
      }
      setItems((prev) => [...prev, { album, note: '' }]);
    } catch (err: any) {
      toast.error(err.message || 'Could not add release');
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
      <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#F5F3EE]">
        Create a Curated List
      </h1>
      <p className="mt-1 text-sm text-[#A9A6B3]">
        Search any album or song, add notes, and share your sequence with Trackd.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="space-y-4 rounded-2xl border border-[#242433] bg-[#14141C] p-5">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#A9A6B3]">
                List Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Best Rainy Midnight Jazz Pressings"
                className="w-full rounded-xl border border-[#2F2F42] bg-[#0A0A0E] px-3.5 py-2 text-sm text-[#F5F3EE] placeholder:text-[#8D8A9B] focus:border-[#FF3D5A] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#A9A6B3]">
                Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What connects these records?"
                className="w-full rounded-xl border border-[#2F2F42] bg-[#0A0A0E] px-3.5 py-2 text-sm text-[#F5F3EE] placeholder:text-[#8D8A9B] focus:border-[#FF3D5A] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#A9A6B3]">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={tagsRaw}
                  onChange={(e) => setTagsRaw(e.target.value)}
                  className="w-full rounded-xl border border-[#2F2F42] bg-[#0A0A0E] px-3.5 py-2 text-sm text-[#F5F3EE] focus:border-[#FF3D5A] focus:outline-none"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-[#F5F3EE]">
                  <input
                    type="checkbox"
                    checked={isRanked}
                    onChange={(e) => setIsRanked(e.target.checked)}
                    className="accent-[#FF3D5A]"
                  />
                  Numbered / Ranked List
                </label>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <h2 className="font-display text-lg font-bold text-[#F5F3EE]">
              Entries ({items.length})
            </h2>
            {items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#2F2F42] bg-[#14141C] p-8 text-center text-sm text-[#8D8A9B]">
                Search on the right to add albums or songs.
              </div>
            ) : (
              items.map((item, idx) => (
                <div
                  key={item.album._id}
                  className="rounded-xl border border-[#242433] bg-[#14141C] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="font-mono-num w-6 text-sm font-bold text-[#FF3D5A]">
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
                        <p className="truncate text-sm font-semibold text-[#F5F3EE]">
                          {item.album.title}
                        </p>
                        <p className="truncate text-xs text-[#A9A6B3]">
                          {item.album.artist}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveItem(idx, -1)}
                        aria-label="Move up"
                        className="cursor-pointer rounded-full p-1.5 text-[#A9A6B3] hover:bg-[#1C1C28]"
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(idx, 1)}
                        aria-label="Move down"
                        className="cursor-pointer rounded-full p-1.5 text-[#A9A6B3] hover:bg-[#1C1C28]"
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
                        aria-label="Remove entry"
                        className="cursor-pointer rounded-full p-1.5 text-[#A9A6B3] hover:text-[#FF3D5A]"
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
                    className="mt-2.5 w-full rounded-lg border border-[#2F2F42] bg-[#0A0A0E] px-3 py-1.5 text-xs text-[#F5F3EE] placeholder:text-[#8D8A9B] focus:border-[#FF3D5A] focus:outline-none"
                  />
                </div>
              ))
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="cursor-pointer rounded-full bg-[#FF3D5A] px-6 py-2.5 text-sm font-bold text-[#0A0A0E] hover:bg-[#FF556E] disabled:opacity-50"
          >
            {saving ? 'Publishing...' : 'Publish List'}
          </button>
        </div>

        <aside className="lg:col-span-5">
          <div className="sticky top-20 rounded-2xl border border-[#242433] bg-[#14141C] p-5">
            <h2 className="font-display text-base font-bold text-[#F5F3EE]">
              Add Albums &amp; Songs
            </h2>
            <div className="relative mt-3">
              <Search
                size={14}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#38E08D]"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search any album or song..."
                className="w-full rounded-full border border-[#2F2F42] bg-[#0A0A0E] py-2 pl-9 pr-4 text-sm text-[#F5F3EE] placeholder:text-[#8D8A9B] focus:border-[#38E08D] focus:outline-none"
              />
            </div>
            <div className="mt-3 max-h-96 space-y-1.5 overflow-y-auto">
              {searching ? (
                <div className="flex items-center justify-center gap-2 py-6 text-xs text-[#A9A6B3]">
                  <Loader2 size={14} className="animate-spin text-[#38E08D]" />
                  Searching songs &amp; albums...
                </div>
              ) : results.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#8D8A9B]">
                  {query.trim().length < 2
                    ? 'Type at least 2 characters to search any song or album'
                    : 'No matches found'}
                </p>
              ) : (
                results.map((item) => {
                  const key = `${item.resultType || 'album'}:${item.externalId}`;
                  const already = items.some(
                    (i) =>
                      i.album._id === item.existingAlbumId ||
                      (i.album.title.toLowerCase() === item.title.toLowerCase() &&
                        i.album.artist.toLowerCase() === item.artist.toLowerCase())
                  );
                  const busy = importingId === key;
                  return (
                    <button
                      key={`${item.provider}:${key}`}
                      type="button"
                      disabled={already || Boolean(importingId)}
                      onClick={() => handleAddExternalAlbum(item)}
                      className="flex w-full cursor-pointer items-center justify-between rounded-xl bg-[#0A0A0E] p-2.5 text-left transition hover:bg-[#1C1C28] disabled:opacity-40"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {item.coverImageUrl && (
                          <img
                            src={item.coverImageUrl}
                            alt={item.title}
                            className="h-10 w-10 shrink-0 rounded-md border border-[#242433] object-cover"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[#F5F3EE]">
                            {item.title}
                          </p>
                          <p className="truncate text-[11px] text-[#A9A6B3]">
                            {item.artist} · {item.releaseYear}
                          </p>
                        </div>
                      </div>
                      {busy ? (
                        <Loader2 size={14} className="shrink-0 animate-spin text-[#38E08D]" />
                      ) : (
                        <Plus size={15} className="shrink-0 text-[#38E08D]" />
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
