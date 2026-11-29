import { Link } from 'react-router-dom';
import type { AlbumSummary } from '../../types';
import { AlbumArtwork } from './AlbumArtwork';
import { ScoreBadge } from './ScoreBadge';
import { ItemOptionsMenu } from '../lists/ItemOptionsMenu';

export function AlbumCard({ album }: { album: AlbumSummary }) {
  const userRating = album.stats?.userScore ?? album.stats?.audienceScore ?? null;

  return (
    <Link
      to={`/albums/${album.slug}`}
      className="stage-tile group flex flex-col overflow-hidden rounded-xl border border-[#242433] bg-[#14141C]"
    >
      <div className="relative overflow-hidden">
        <AlbumArtwork
          title={album.title}
          artist={album.artist}
          releaseYear={album.releaseYear}
          coverArt={album.coverArt}
          coverImageUrl={album.coverImageUrl}
          className="rounded-none border-0"
        />
      </div>
      <div className="flex flex-1 flex-col justify-between gap-2.5 p-3">
        <div className="flex items-start justify-between gap-1.5">
          <div className="min-w-0">
            <h3 className="font-display line-clamp-1 text-sm font-bold text-[#F5F3EE] group-hover:text-[#FF3D5A]">
              {album.title}
            </h3>
            <p className="line-clamp-1 text-xs text-[#A9A6B3]">
              {album.artist} · <span className="font-mono-num">{album.releaseYear}</span>
            </p>
          </div>
          <ItemOptionsMenu target={{ type: 'album', album }} className="-mr-1.5 -mt-0.5" />
        </div>
        <div className="flex items-center justify-between gap-2 pt-0.5">
          {album.viewerRating !== undefined ? (
            <div className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#38E08D]/35 bg-[#38E08D]/10 px-2 py-0.5 text-[11px]">
              <span className="text-[#A9A6B3]">Your Rating</span>
              <span className="font-mono-num font-semibold text-[#38E08D]">
                {album.viewerRating.toFixed(1)} / 5
              </span>
            </div>
          ) : (
            <ScoreBadge
              label="Rating"
              score={userRating}
              avgStars={album.stats?.overallAvgStars ?? null}
              compact
            />
          )}
          {album.stats?.totalRatings ? (
            <span className="font-mono-num shrink-0 whitespace-nowrap text-[11px] text-[#8D8A9B]">
              {album.stats.totalRatings} {album.stats.totalRatings === 1 ? 'rating' : 'ratings'}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
