import { Link } from 'react-router-dom';
import type { AlbumSummary } from '../../types';
import { AlbumArtwork } from './AlbumArtwork';
import { ScoreBadge } from './ScoreBadge';

export function AlbumCard({ album }: { album: AlbumSummary }) {
  return (
    <Link
      to={`/albums/${album.slug}`}
      className="group flex flex-col rounded-md border border-[#2A2A34] bg-[#16161B] p-2.5 transition-all duration-150 hover:border-[#E5A93C]/50 hover:bg-[#1C1C23]"
    >
      <div className="relative overflow-hidden rounded-sm">
        <AlbumArtwork
          title={album.title}
          artist={album.artist}
          releaseYear={album.releaseYear}
          coverArt={album.coverArt}
          coverImageUrl={album.coverImageUrl}
          className="transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </div>
      <div className="mt-2.5 flex flex-1 flex-col justify-between gap-2">
        <div>
          <h3 className="font-display line-clamp-1 text-sm font-semibold text-[#F3EFE6] group-hover:text-[#E5A93C]">
            {album.title}
          </h3>
          <p className="line-clamp-1 text-xs text-[#A6A096]">
            {album.artist} · <span className="font-mono-num">{album.releaseYear}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <ScoreBadge
            label="C"
            score={album.stats?.criticScore ?? null}
            variant="critic"
            compact
          />
          <ScoreBadge
            label="A"
            score={album.stats?.audienceScore ?? null}
            variant="audience"
            compact
          />
        </div>
      </div>
    </Link>
  );
}
