import { apiFetch } from './api';
import type { AlbumSummary, ExternalAlbumSearchItem } from '../types';

export async function openExternalRelease(
  item: ExternalAlbumSearchItem
): Promise<AlbumSummary> {
  if (item.resultType === 'song' || item.provider === 'deezer') {
    const res = await apiFetch<{ album: AlbumSummary }>('/api/metadata/import-song', {
      method: 'POST',
      body: JSON.stringify({
        trackId: item.externalId,
        title: item.title,
        artist: item.artist,
        coverImageUrl: item.coverImageUrl,
        appleMusicUrl: item.appleMusicUrl,
        releaseYear: item.releaseYear,
        duration: item.duration,
      }),
    });
    return res.album;
  }

  const res = await apiFetch<{ album: AlbumSummary }>('/api/metadata/import', {
    method: 'POST',
    body: JSON.stringify({
      provider: item.provider,
      externalId: item.externalId,
    }),
  });
  return res.album;
}
