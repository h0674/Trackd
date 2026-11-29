import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Plus } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { AlbumListDoc } from '../types';
import { AlbumArtwork } from '../components/album/AlbumArtwork';

export function ListsPage() {
  const { user } = useAuth();
  const [lists, setLists] = useState<AlbumListDoc[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch<{ items: AlbumListDoc[] }>('/api/lists?sort=recent&limit=30')
      .then((res) => setLists(res.items))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#242433] pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#F5F3EE]">
            Curated Lists
          </h1>
          <p className="mt-1 text-sm text-[#A9A6B3]">
            Ranked guides, genre canons, and late-night listening sequences curated by members
          </p>
        </div>

        <Link
          to={user ? '/lists/new' : '/login'}
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FF3D5A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#FF556E]"
        >
          <Plus size={15} /> Create a new list
        </Link>
      </div>

      {loading ? (
        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-56 animate-pulse rounded-xl border border-[#242433] bg-[#14141C]"
            />
          ))}
        </div>
      ) : lists.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-[#242433] bg-[#14141C] p-12 text-center">
          <p className="font-display text-lg font-bold text-[#F5F3EE]">
            No curated lists yet
          </p>
          <p className="mt-1 text-sm text-[#A9A6B3]">
            Create a ranked sequence or genre guide from your favorite songs and albums.
          </p>
        </div>
      ) : (
        <div className="stage-wall mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {lists.map((list) => (
            <Link
              key={list._id}
              to={`/lists/${list.slug}`}
              className="stage-tile group flex flex-col justify-between rounded-xl border border-[#242433] bg-[#14141C] p-4 hover:border-[#FF3D5A]/50"
            >
              <div>
                <div className="grid grid-cols-4 gap-1.5">
                  {list.items.slice(0, 4).map((it) => (
                    <AlbumArtwork
                      key={it.album._id}
                      title={it.album.title}
                      artist={it.album.artist}
                      releaseYear={it.album.releaseYear}
                      coverArt={it.album.coverArt}
                      coverImageUrl={it.album.coverImageUrl}
                      compact
                    />
                  ))}
                </div>
                <h2 className="font-display mt-3.5 text-lg font-bold text-[#F5F3EE] group-hover:text-[#FF3D5A]">
                  {list.title}
                </h2>
                <p className="mt-1 line-clamp-2 text-xs text-[#A9A6B3]">
                  {list.description}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#242433] pt-3 text-xs text-[#A9A6B3]">
                <span>
                  by <strong className="text-[#F5F3EE]">{list.owner.displayName}</strong>
                </span>
                <div className="font-mono-num flex items-center gap-3">
                  <span>
                    {list.items.length} {list.items.length === 1 ? 'item' : 'items'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#FF3D5A]">
                    <Heart size={12} fill="#FF3D5A" /> {list.likesCount}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
