import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Heart, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { AlbumListDoc } from '../types';
import { AlbumArtwork } from '../components/album/AlbumArtwork';
import { ScoreBadge } from '../components/album/ScoreBadge';
import { ItemOptionsMenu } from '../components/lists/ItemOptionsMenu';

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
        <div className="h-64 animate-pulse rounded-2xl border border-[#242433] bg-[#14141C]" />
      </div>
    );
  }

  if (!list) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center text-[#A9A6B3] sm:px-6">
        List not found.
      </div>
    );
  }

  const canDelete =
    user && (user._id === list.owner._id || user.role === 'moderator');

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="rounded-2xl border border-[#242433] bg-[#14141C] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap gap-1.5">
              {list.tags.map((t) => (
                <span
                  key={t}
                  className="rounded-full bg-[#0A0A0E] px-2.5 py-0.5 text-xs font-medium text-[#FF3D5A]"
                >
                  {t}
                </span>
              ))}
            </div>
            <h1 className="font-display mt-2.5 text-3xl font-extrabold tracking-tight text-[#F5F3EE]">
              {list.title}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#A9A6B3]">
              {list.description}
            </p>
            <p className="mt-3 text-xs text-[#8D8A9B]">
              Curated by{' '}
              <Link
                to={`/u/${list.owner.username}`}
                className="font-semibold text-[#F5F3EE] hover:text-[#FF3D5A]"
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
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                list.likedByViewer
                  ? 'border-[#FF3D5A] bg-[#FF3D5A]/15 text-[#FF3D5A]'
                  : 'border-[#242433] bg-[#0A0A0E] text-[#F5F3EE] hover:border-[#FF3D5A]/50'
              }`}
            >
              <Heart size={15} fill={list.likedByViewer ? '#FF3D5A' : 'none'} />
              <span className="font-mono-num">{list.likesCount}</span>
            </button>
            {canDelete && (
              <button
                type="button"
                onClick={handleDelete}
                className="cursor-pointer rounded-full border border-[#242433] bg-[#0A0A0E] p-2.5 text-[#A9A6B3] transition hover:border-[#FF3D5A] hover:text-[#FF3D5A]"
                title="Delete list"
                aria-label="Delete list"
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
            className="flex flex-col gap-4 rounded-xl border border-[#242433] bg-[#14141C] p-4 transition hover:border-[#323246] sm:flex-row sm:items-center"
          >
            <div className="flex items-center gap-4">
              {list.isRanked && (
                <span className="font-mono-num w-8 text-center text-xl font-bold text-[#FF3D5A]">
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
                    className="font-display text-lg font-bold text-[#F5F3EE] hover:text-[#FF3D5A]"
                  >
                    {item.album.title}
                  </Link>
                  <p className="text-xs text-[#A9A6B3]">
                    {item.album.artist} · {item.album.releaseYear}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <ScoreBadge
                    label="Rating"
                    score={item.album.stats?.userScore ?? item.album.stats?.audienceScore ?? null}
                    avgStars={item.album.stats?.overallAvgStars ?? null}
                    compact
                  />
                  <ItemOptionsMenu target={{ type: 'album', album: item.album }} />
                </div>
              </div>
              {item.note && (
                <p className="mt-2 text-sm text-[#A9A6B3]">{item.note}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
