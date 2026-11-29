import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ListMusic, Plus } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { AlbumListDoc } from '../types';
import { AlbumArtwork } from '../components/album/AlbumArtwork';

export function ListsPage() {
  const { user } = useAuth();
  const [lists, setLists] = useState<AlbumListDoc[]>([]);
  const [sort, setSort] = useState<'popular' | 'recent'>('popular');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch<{ items: AlbumListDoc[] }>(`/api/lists?sort=${sort}&limit=30`)
      .then((res) => setLists(res.items))
      .finally(() => setLoading(false));
  }, [sort]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#2A2A34] pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display flex items-center gap-2.5 text-3xl font-bold text-[#F3EFE6]">
            <ListMusic size={26} className="text-[#E5A93C]" />
            Curated Lists
          </h1>
          <p className="mt-1 text-sm text-[#A6A096]">
            Ranked guides, genre canons, and late-night listening sequences curated by members
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex rounded border border-[#2A2A34] bg-[#16161B] p-0.5 text-xs">
            {(['popular', 'recent'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSort(s)}
                className={`cursor-pointer rounded px-3 py-1.5 capitalize ${
                  sort === s
                    ? 'bg-[#E5A93C] font-semibold text-[#0E0E11]'
                    : 'text-[#A6A096]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          {user && (
            <Link
              to="/lists/new"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#34C77B] px-3.5 py-2 text-sm font-semibold text-[#0E0E11] hover:bg-[#3FD688]"
            >
              <Plus size={15} /> Create List
            </Link>
          )}
        </div>
      </div>

      {loading ? (
        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-56 animate-pulse rounded-lg border border-[#2A2A34] bg-[#16161B]"
            />
          ))}
        </div>
      ) : (
        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {lists.map((list) => (
            <Link
              key={list._id}
              to={`/lists/${list.slug}`}
              className="group flex flex-col justify-between rounded-lg border border-[#2A2A34] bg-[#16161B] p-4 transition hover:border-[#E5A93C]/50"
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
                <h2 className="font-display mt-3.5 text-lg font-bold text-[#F3EFE6] group-hover:text-[#E5A93C]">
                  {list.title}
                </h2>
                <p className="mt-1 line-clamp-2 text-xs text-[#A6A096]">
                  {list.description}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#2A2A34] pt-3 text-xs text-[#A6A096]">
                <span>
                  by <strong className="text-[#F3EFE6]">{list.owner.displayName}</strong>
                </span>
                <div className="font-mono-num flex items-center gap-3">
                  <span>{list.items.length} albums</span>
                  <span className="inline-flex items-center gap-1 text-[#E05252]">
                    <Heart size={12} fill="#E05252" /> {list.likesCount}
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
