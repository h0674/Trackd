import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Disc3, ListPlus, Loader2, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../../lib/api';
import { openExternalRelease } from '../../lib/catalog';
import { useAuth } from '../../context/AuthContext';
import type { AddToListTarget } from '../../context/AddToListContext';
import type { AlbumListDoc, AlbumSummary } from '../../types';

interface AddToListModalProps {
  target: AddToListTarget | null;
  onClose: () => void;
}

function getTargetSummary(target: AddToListTarget): {
  title: string;
  artist: string;
  coverImageUrl?: string;
  defaultNote: string;
} {
  if (target.type === 'album') {
    return {
      title: target.album.title,
      artist: target.album.artist,
      coverImageUrl: target.album.coverImageUrl,
      defaultNote: target.defaultNote || '',
    };
  }
  if (target.type === 'external') {
    return {
      title: target.item.title,
      artist: target.item.artist,
      coverImageUrl: target.item.coverImageUrl,
      defaultNote: target.defaultNote || '',
    };
  }
  return {
    title: target.song.title,
    artist: target.song.artist,
    coverImageUrl: target.song.coverImageUrl,
    defaultNote: target.defaultNote || '',
  };
}

export function AddToListModal({ target, onClose }: AddToListModalProps) {
  const { user } = useAuth();
  const [lists, setLists] = useState<AlbumListDoc[]>([]);
  const [loadingLists, setLoadingLists] = useState(false);
  const [resolvedAlbumId, setResolvedAlbumId] = useState<string | null>(null);
  const [addingSlug, setAddingSlug] = useState<string | null>(null);
  const [addedSlugs, setAddedSlugs] = useState<Set<string>>(new Set());

  const [newTitle, setNewTitle] = useState('');
  const [isRanked, setIsRanked] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!target || !user) return;
    setResolvedAlbumId(null);
    setNewTitle('');
    setLoadingLists(true);

    if (target.type === 'album') {
      setResolvedAlbumId(target.album._id);
    } else if (target.type === 'external' && target.item.existingAlbumId) {
      setResolvedAlbumId(target.item.existingAlbumId);
    } else if (target.type === 'chartSong' && target.song.existingAlbumId) {
      setResolvedAlbumId(target.song.existingAlbumId);
    }

    apiFetch<{ items: AlbumListDoc[] }>(
      `/api/lists?owner=${encodeURIComponent(user.username)}&sort=recent&limit=50`
    )
      .then((res) => {
        setLists(res.items);
        const existingId =
          target.type === 'album'
            ? target.album._id
            : target.type === 'external'
            ? target.item.existingAlbumId
            : target.song.existingAlbumId;
        if (existingId) {
          const already = new Set(
            res.items
              .filter((l) => l.items.some((it) => it.album._id === existingId))
              .map((l) => l.slug)
          );
          setAddedSlugs(already);
        } else {
          setAddedSlugs(new Set());
        }
      })
      .catch(() => {
        setLists([]);
      })
      .finally(() => setLoadingLists(false));
  }, [target, user]);

  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, onClose]);

  if (!target || !user) return null;

  const summary = getTargetSummary(target);

  const ensureAlbumId = async (): Promise<string> => {
    if (resolvedAlbumId) return resolvedAlbumId;

    if (target.type === 'album') {
      setResolvedAlbumId(target.album._id);
      return target.album._id;
    }

    if (target.type === 'external') {
      const album = await openExternalRelease(target.item);
      setResolvedAlbumId(album._id);
      return album._id;
    }

    const res = await apiFetch<{ album: AlbumSummary }>('/api/metadata/import-song', {
      method: 'POST',
      body: JSON.stringify({
        trackId: target.song.trackId,
        title: target.song.title,
        artist: target.song.artist,
        coverImageUrl: target.song.coverImageUrl,
        appleMusicUrl: target.song.appleMusicUrl,
        genres: target.song.genres,
        releaseYear: target.song.releaseYear,
      }),
    });
    setResolvedAlbumId(res.album._id);
    return res.album._id;
  };

  const handleAddToExisting = async (list: AlbumListDoc) => {
    setAddingSlug(list.slug);
    try {
      const albumId = await ensureAlbumId();
      const res = await apiFetch<{
        list: AlbumListDoc;
        added: boolean;
        alreadyExists: boolean;
      }>(`/api/lists/${list.slug}/items`, {
        method: 'POST',
        body: JSON.stringify({
          albumId,
          note: summary.defaultNote,
        }),
      });
      setLists((prev) => prev.map((l) => (l.slug === list.slug ? res.list : l)));
      setAddedSlugs((prev) => new Set(prev).add(list.slug));
      if (res.alreadyExists) {
        toast.info(`Already in "${list.title}"`);
      } else {
        toast.success(`Added to "${list.title}"`);
      }
    } catch (err: any) {
      toast.error(err.message || 'Could not add to list');
    } finally {
      setAddingSlug(null);
    }
  };

  const handleCreateAndAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (trimmed.length < 2) {
      toast.error('List title must be at least 2 characters');
      return;
    }
    setCreating(true);
    try {
      const albumId = await ensureAlbumId();
      const res = await apiFetch<{ list: AlbumListDoc }>('/api/lists', {
        method: 'POST',
        body: JSON.stringify({
          title: trimmed,
          description: '',
          isRanked,
          tags: [],
          items: [{ albumId, note: summary.defaultNote }],
        }),
      });
      setLists((prev) => [res.list, ...prev]);
      setAddedSlugs((prev) => new Set(prev).add(res.list.slug));
      setNewTitle('');
      toast.success(`Created "${res.list.title}" and added release`);
    } catch (err: any) {
      toast.error(err.message || 'Could not create list');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#242433] bg-[#14141C] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#242433] pb-4">
          <div className="flex min-w-0 items-center gap-3">
            {summary.coverImageUrl ? (
              <img
                src={summary.coverImageUrl}
                alt={summary.title}
                className="h-12 w-12 shrink-0 rounded-lg border border-[#242433] object-cover"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#0A0A0E] text-[#8D8A9B]">
                <Disc3 size={20} />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#38E08D]">
                Add to List
              </p>
              <h2 className="font-display truncate text-base font-bold text-[#F5F3EE]">
                {summary.title}
              </h2>
              <p className="truncate text-xs text-[#A9A6B3]">
                {summary.artist}
                {summary.defaultNote ? ` · ${summary.defaultNote}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="cursor-pointer rounded-full p-1.5 text-[#8D8A9B] transition hover:bg-[#1C1C28] hover:text-[#F5F3EE]"
          >
            <X size={16} />
          </button>
        </div>

        {/* User Lists */}
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-xs text-[#A9A6B3]">
            <span className="font-semibold text-[#F5F3EE]">Your Lists</span>
            <Link
              to="/lists"
              onClick={onClose}
              className="text-[#FF3D5A] hover:underline"
            >
              Browse Lists
            </Link>
          </div>

          {loadingLists ? (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-[#A9A6B3]">
              <Loader2 size={14} className="animate-spin text-[#38E08D]" />
              Loading your lists...
            </div>
          ) : lists.length === 0 ? (
            <div className="rounded-xl border border-[#242433] bg-[#0A0A0E] p-4 text-center text-xs text-[#A9A6B3]">
              You haven&apos;t created any lists yet. Create one below!
            </div>
          ) : (
            <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
              {lists.map((list) => {
                const isAdded = addedSlugs.has(list.slug);
                const busy = addingSlug === list.slug;
                return (
                  <button
                    key={list._id}
                    type="button"
                    disabled={Boolean(addingSlug) || creating}
                    onClick={() => handleAddToExisting(list)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition disabled:opacity-60 ${
                      isAdded
                        ? 'border-[#38E08D]/40 bg-[#38E08D]/10'
                        : 'border-[#242433] bg-[#0A0A0E] hover:border-[#FF3D5A]/50 hover:bg-[#1C1C28]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#F5F3EE]">
                        {list.title}
                      </p>
                      <p className="font-mono-num text-[11px] text-[#8D8A9B]">
                        {list.items.length} {list.items.length === 1 ? 'item' : 'items'}
                      </p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                        isAdded
                          ? 'bg-[#38E08D] text-[#0A0A0E]'
                          : 'border border-[#2F2F42] bg-[#14141C] text-[#F5F3EE]'
                      }`}
                    >
                      {busy ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : isAdded ? (
                        <>
                          <Check size={12} /> Added
                        </>
                      ) : (
                        <>
                          <ListPlus size={12} /> Add
                        </>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Inline Quick Create New List */}
        <form
          onSubmit={handleCreateAndAdd}
          className="mt-4 space-y-2.5 border-t border-[#242433] pt-4"
        >
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F3EE]">
            <Plus size={14} className="text-[#38E08D]" />
            Create a new list
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="New list title..."
              className="flex-1 rounded-xl border border-[#242433] bg-[#0A0A0E] px-3 py-2 text-sm text-[#F5F3EE] placeholder-[#8D8A9B] focus:border-[#38E08D] focus:outline-none"
            />
            <button
              type="submit"
              disabled={creating || newTitle.trim().length < 2}
              className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl bg-[#38E08D] px-4 py-2 text-xs font-bold text-[#0A0A0E] transition hover:bg-[#49EB9B] disabled:opacity-50"
            >
              {creating ? <Loader2 size={13} className="animate-spin" /> : 'Create & Add'}
            </button>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-[#A9A6B3]">
            <input
              type="checkbox"
              checked={isRanked}
              onChange={(e) => setIsRanked(e.target.checked)}
              className="accent-[#FF3D5A]"
            />
            Show numbered ranking
          </label>
        </form>
      </div>
    </div>
  );
}
