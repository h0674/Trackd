import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Heart, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { AlbumListDoc } from '../types';
import { AlbumArtwork } from '../components/album/AlbumArtwork';
import { ScoreBadge } from '../components/album/ScoreBadge';

export function ListDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [list, setList] = useState<AlbumListDoc | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    apiFetch<{ list: AlbumListDoc }>(`/api/lists/${slug}`)
      .then((res) => setList(res.list))
      .catch(() => setList(null))
      .finally(() => setLoading(false));
  }, [slug]);

  const handleToggleLike = async () => {
    if (!list || !user) {
      toast.info('Sign in to like lists');
      return;
    }
    try {
      const res = await apiFetch<{ liked: boolean; likesCount: number }>(
        `/api/lists/${list.slug}/like`,
        { method: 'POST' }
      );
      setList({ ...list, likedByViewer: res.liked, likesCount: res.likesCount });
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleDelete = async () => {
    if (!list) return;
    try {
      await apiFetch(`/api/lists/${list.slug}`, { method: 'DELETE' });
      toast.success('List deleted');
      navigate('/lists');
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <div className="h-64 animate-pulse rounded-lg border border-[#2A2A34] bg-[#16161B]" />
      </div>
    );
  }

  if (!list) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center text-[#A6A096] sm:px-6">
        List not found.
      </div>
    );
  }

  const canDelete =
    user && (user._id === list.owner._id || user.role === 'moderator');

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="rounded-lg border border-[#2A2A34] bg-[#16161B] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap gap-1.5">
              {list.tags.map((t) => (
                <span
                  key={t}
                  className="rounded border border-[#2A2A34] bg-[#0E0E11] px-2 py-0.5 text-xs text-[#E5A93C]"
                >
                  {t}
                </span>
              ))}
            </div>
            <h1 className="font-display mt-2 text-3xl font-bold text-[#F3EFE6]">
              {list.title}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#A6A096]">
              {list.description}
            </p>
            <p className="mt-3 text-xs text-[#767169]">
              Curated by{' '}
              <Link
                to={`/u/${list.owner.username}`}
                className="font-semibold text-[#F3EFE6] hover:text-[#E5A93C]"
              >
                {list.owner.displayName}
              </Link>{' '}
              · <span className="font-mono-num">{list.items.length} entries</span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleLike}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3.5 py-2 text-sm font-medium ${
                list.likedByViewer
                  ? 'border-[#E05252] bg-[#E05252]/15 text-[#E05252]'
                  : 'border-[#2A2A34] bg-[#0E0E11] text-[#F3EFE6]'
              }`}
            >
              <Heart size={15} fill={list.likedByViewer ? '#E05252' : 'none'} />
              <span className="font-mono-num">{list.likesCount}</span>
            </button>
            {canDelete && (
              <button
                type="button"
                onClick={handleDelete}
                className="cursor-pointer rounded-md border border-[#2A2A34] bg-[#0E0E11] p-2 text-[#A6A096] hover:border-[#E05252] hover:text-[#E05252]"
                title="Delete list"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {list.items.map((item) => (
          <div
            key={`${item.album._id}-${item.rank}`}
            className="flex flex-col gap-4 rounded-md border border-[#2A2A34] bg-[#16161B] p-4 sm:flex-row sm:items-center"
          >
            <div className="flex items-center gap-4">
              {list.isRanked && (
                <span className="font-mono-num w-8 text-center text-xl font-bold text-[#E5A93C]">
                  {item.rank}
                </span>
              )}
              <Link to={`/albums/${item.album.slug}`} className="shrink-0">
                <AlbumArtwork
                  title={item.album.title}
                  artist={item.album.artist}
                  releaseYear={item.album.releaseYear}
                  coverArt={item.album.coverArt}
                  coverImageUrl={item.album.coverImageUrl}
                  compact
                  className="h-20 w-20"
                />
              </Link>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Link
                    to={`/albums/${item.album.slug}`}
                    className="font-display text-lg font-bold text-[#F3EFE6] hover:text-[#E5A93C]"
                  >
                    {item.album.title}
                  </Link>
                  <p className="text-xs text-[#A6A096]">
                    {item.album.artist} · {item.album.releaseYear}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <ScoreBadge
                    label="C"
                    score={item.album.stats?.criticScore ?? null}
                    variant="critic"
                    compact
                  />
                  <ScoreBadge
                    label="A"
                    score={item.album.stats?.audienceScore ?? null}
                    variant="audience"
                    compact
                  />
                </div>
              </div>
              {item.note && (
                <p className="mt-2 text-sm text-[#A6A096]">{item.note}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
