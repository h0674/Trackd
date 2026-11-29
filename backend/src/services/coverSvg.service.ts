import type { IAlbum } from '../models/Album.js';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function renderAlbumCoverSvg(album: Pick<IAlbum, 'title' | 'artist' | 'releaseYear' | 'coverArt'>): string {
  const { primaryColor, secondaryColor, accentColor, motif, labelCode } = album.coverArt;
  const title = escapeXml(album.title.slice(0, 28));
  const artist = escapeXml(album.artist.slice(0, 26));
  const code = escapeXml(labelCode);

  let artworkLayer = '';
  switch (motif) {
    case 'concentric':
      artworkLayer = `
        <circle cx="200" cy="200" r="145" fill="none" stroke="${accentColor}" stroke-width="2" opacity="0.85"/>
        <circle cx="200" cy="200" r="115" fill="none" stroke="${secondaryColor}" stroke-width="18" opacity="0.55"/>
        <circle cx="200" cy="200" r="78" fill="none" stroke="${accentColor}" stroke-width="4"/>
        <circle cx="200" cy="200" r="28" fill="${accentColor}"/>
        <circle cx="200" cy="200" r="8" fill="${primaryColor}"/>
      `;
      break;
    case 'bauhaus':
      artworkLayer = `
        <rect x="44" y="44" width="150" height="150" fill="${secondaryColor}"/>
        <circle cx="260" cy="140" r="92" fill="${accentColor}"/>
        <polygon points="44,356 200,196 356,356" fill="${secondaryColor}" opacity="0.9"/>
        <line x1="44" y1="210" x2="356" y2="210" stroke="#F3EFE6" stroke-width="2" opacity="0.5"/>
      `;
      break;
    case 'swiss-grid':
      artworkLayer = `
        <g stroke="${accentColor}" stroke-width="1.5" opacity="0.45">
          <line x1="80" y1="36" x2="80" y2="364"/>
          <line x1="160" y1="36" x2="160" y2="364"/>
          <line x1="240" y1="36" x2="240" y2="364"/>
          <line x1="320" y1="36" x2="320" y2="364"/>
          <line x1="36" y1="100" x2="364" y2="100"/>
          <line x1="36" y1="180" x2="364" y2="180"/>
          <line x1="36" y1="260" x2="364" y2="260"/>
        </g>
        <rect x="80" y="100" width="160" height="160" fill="${accentColor}"/>
        <rect x="240" y="180" width="80" height="80" fill="${secondaryColor}"/>
      `;
      break;
    case 'duotone-wave':
      artworkLayer = `
        <path d="M0,220 C90,150 160,290 250,210 C310,160 360,200 400,175 L400,400 L0,400 Z" fill="${secondaryColor}"/>
        <path d="M0,265 C100,210 190,320 280,250 C340,205 370,235 400,220" fill="none" stroke="${accentColor}" stroke-width="5"/>
        <circle cx="300" cy="115" r="48" fill="${accentColor}"/>
      `;
      break;
    case 'prism-split':
      artworkLayer = `
        <polygon points="200,58 340,310 60,310" fill="none" stroke="#F3EFE6" stroke-width="3"/>
        <polygon points="200,58 270,310 200,310" fill="${accentColor}" opacity="0.85"/>
        <line x1="20" y1="210" x2="155" y2="175" stroke="#F3EFE6" stroke-width="3"/>
        <line x1="245" y1="175" x2="380" y2="140" stroke="${accentColor}" stroke-width="6"/>
        <line x1="245" y1="185" x2="380" y2="215" stroke="${secondaryColor}" stroke-width="6"/>
      `;
      break;
    case 'waveform-bars':
      artworkLayer = `
        <g fill="${accentColor}">
          <rect x="52" y="160" width="14" height="80" rx="2"/>
          <rect x="78" y="120" width="14" height="160" rx="2"/>
          <rect x="104" y="90" width="14" height="220" rx="2" fill="${secondaryColor}"/>
          <rect x="130" y="140" width="14" height="120" rx="2"/>
          <rect x="156" y="70" width="14" height="260" rx="2"/>
          <rect x="182" y="110" width="14" height="180" rx="2" fill="#F3EFE6"/>
          <rect x="208" y="80" width="14" height="240" rx="2"/>
          <rect x="234" y="135" width="14" height="130" rx="2" fill="${secondaryColor}"/>
          <rect x="260" y="100" width="14" height="200" rx="2"/>
          <rect x="286" y="145" width="14" height="110" rx="2"/>
          <rect x="312" y="125" width="14" height="150" rx="2"/>
          <rect x="338" y="170" width="14" height="60" rx="2"/>
        </g>
      `;
      break;
    case 'vinyl-label':
      artworkLayer = `
        <circle cx="200" cy="200" r="158" fill="#111114" stroke="${accentColor}" stroke-width="2"/>
        <circle cx="200" cy="200" r="134" fill="none" stroke="#2D2D36" stroke-width="1"/>
        <circle cx="200" cy="200" r="112" fill="none" stroke="#2D2D36" stroke-width="1"/>
        <circle cx="200" cy="200" r="76" fill="${accentColor}"/>
        <circle cx="200" cy="200" r="12" fill="#111114"/>
      `;
      break;
    case 'archival-frame':
      artworkLayer = `
        <rect x="34" y="34" width="332" height="332" fill="none" stroke="${accentColor}" stroke-width="2"/>
        <rect x="52" y="52" width="296" height="240" fill="${secondaryColor}"/>
        <circle cx="200" cy="172" r="56" fill="${accentColor}"/>
      `;
      break;
    case 'brutalist-type':
      artworkLayer = `
        <rect x="36" y="42" width="328" height="12" fill="${accentColor}"/>
        <rect x="36" y="346" width="328" height="12" fill="${accentColor}"/>
        <rect x="36" y="82" width="190" height="190" fill="${secondaryColor}"/>
        <circle cx="288" cy="177" r="64" fill="${accentColor}"/>
      `;
      break;
    default:
      artworkLayer = `
        <defs>
          <radialGradient id="ng" cx="35%" cy="35%" r="75%">
            <stop offset="0%" stop-color="${accentColor}" stop-opacity="0.85"/>
            <stop offset="60%" stop-color="${secondaryColor}" stop-opacity="0.5"/>
            <stop offset="100%" stop-color="${primaryColor}" stop-opacity="1"/>
          </radialGradient>
        </defs>
        <rect x="0" y="0" width="400" height="400" fill="url(#ng)"/>
        <circle cx="200" cy="200" r="118" fill="none" stroke="#F3EFE6" stroke-width="1.5" opacity="0.4"/>
      `;
      break;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
  <rect width="400" height="400" fill="${primaryColor}"/>
  ${artworkLayer}
  <rect x="0" y="328" width="400" height="72" fill="#0B0B0E" fill-opacity="0.72"/>
  <text x="22" y="356" fill="#F3EFE6" font-family="system-ui, sans-serif" font-size="16" font-weight="700">${title}</text>
  <text x="22" y="378" fill="#B5AFA6" font-family="system-ui, sans-serif" font-size="12" font-weight="500">${artist} · ${album.releaseYear}</text>
  <text x="378" y="378" text-anchor="end" fill="${accentColor}" font-family="monospace" font-size="11" font-weight="600">${code}</text>
</svg>`;
}
