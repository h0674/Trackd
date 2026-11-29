import { useEffect, useId, useState } from 'react';
import type { CoverArt } from '../../types';

interface AlbumArtworkProps {
  title: string;
  artist: string;
  releaseYear: number;
  coverArt: CoverArt;
  coverImageUrl?: string;
  className?: string;
  compact?: boolean;
}

export function AlbumArtwork({
  title,
  artist,
  releaseYear,
  coverArt,
  coverImageUrl,
  className = '',
  compact = false,
}: AlbumArtworkProps) {
  const gradId = useId();
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [coverImageUrl]);

  const { primaryColor, secondaryColor, accentColor, motif, labelCode } = coverArt;

  if (coverImageUrl && !imageError) {
    return (
      <div
        className={`relative aspect-square overflow-hidden rounded-sm border border-[#2A2A34] shadow-lg select-none ${className}`}
        style={{ backgroundColor: primaryColor }}
      >
        <img
          src={coverImageUrl}
          alt={`${title} by ${artist}`}
          loading="lazy"
          onError={() => setImageError(true)}
          className="block h-full w-full object-cover"
        />
      </div>
    );
  }

  const renderMotif = () => {
    switch (motif) {
      case 'concentric':
        return (
          <>
            <circle cx="200" cy="185" r="132" fill="none" stroke={accentColor} strokeWidth="2.5" opacity="0.85" />
            <circle cx="200" cy="185" r="98" fill="none" stroke={secondaryColor} strokeWidth="20" opacity="0.7" />
            <circle cx="200" cy="185" r="64" fill="none" stroke={accentColor} strokeWidth="4" />
            <circle cx="200" cy="185" r="24" fill={accentColor} />
            <circle cx="200" cy="185" r="7" fill={primaryColor} />
          </>
        );
      case 'bauhaus':
        return (
          <>
            <rect x="42" y="42" width="144" height="144" fill={secondaryColor} />
            <circle cx="256" cy="136" r="88" fill={accentColor} />
            <polygon points="42,330 200,180 358,330" fill={secondaryColor} opacity="0.92" />
            <line x1="42" y1="196" x2="358" y2="196" stroke="#F3EFE6" strokeWidth="2" opacity="0.45" />
          </>
        );
      case 'swiss-grid':
        return (
          <>
            <g stroke={accentColor} strokeWidth="1.5" opacity="0.4">
              <line x1="80" y1="28" x2="80" y2="332" />
              <line x1="160" y1="28" x2="160" y2="332" />
              <line x1="240" y1="28" x2="240" y2="332" />
              <line x1="320" y1="28" x2="320" y2="332" />
              <line x1="28" y1="88" x2="372" y2="88" />
              <line x1="28" y1="168" x2="372" y2="168" />
              <line x1="28" y1="248" x2="372" y2="248" />
            </g>
            <rect x="80" y="88" width="160" height="160" fill={accentColor} />
            <rect x="240" y="168" width="80" height="80" fill={secondaryColor} />
          </>
        );
      case 'duotone-wave':
        return (
          <>
            <path
              d="M0,210 C95,140 165,280 250,200 C315,145 360,190 400,165 L400,400 L0,400 Z"
              fill={secondaryColor}
            />
            <path
              d="M0,252 C105,195 190,305 280,238 C340,195 370,225 400,210"
              fill="none"
              stroke={accentColor}
              strokeWidth="5"
            />
            <circle cx="298" cy="106" r="46" fill={accentColor} />
          </>
        );
      case 'prism-split':
        return (
          <>
            <polygon points="200,52 332,296 68,296" fill="none" stroke="#F3EFE6" strokeWidth="3" />
            <polygon points="200,52 266,296 200,296" fill={accentColor} opacity="0.88" />
            <line x1="16" y1="205" x2="152" y2="170" stroke="#F3EFE6" strokeWidth="3" />
            <line x1="248" y1="170" x2="384" y2="132" stroke={accentColor} strokeWidth="6" />
            <line x1="248" y1="180" x2="384" y2="210" stroke={secondaryColor} strokeWidth="6" />
          </>
        );
      case 'waveform-bars':
        return (
          <g fill={accentColor}>
            <rect x="52" y="150" width="14" height="75" rx="2" />
            <rect x="78" y="110" width="14" height="150" rx="2" />
            <rect x="104" y="82" width="14" height="205" rx="2" fill={secondaryColor} />
            <rect x="130" y="130" width="14" height="110" rx="2" />
            <rect x="156" y="64" width="14" height="240" rx="2" />
            <rect x="182" y="98" width="14" height="170" rx="2" fill="#F3EFE6" />
            <rect x="208" y="72" width="14" height="225" rx="2" />
            <rect x="234" y="122" width="14" height="125" rx="2" fill={secondaryColor} />
            <rect x="260" y="92" width="14" height="185" rx="2" />
            <rect x="286" y="136" width="14" height="100" rx="2" />
            <rect x="312" y="116" width="14" height="140" rx="2" />
            <rect x="338" y="158" width="14" height="58" rx="2" />
          </g>
        );
      case 'vinyl-label':
        return (
          <>
            <circle cx="200" cy="182" r="146" fill="#0F0F13" stroke={accentColor} strokeWidth="2.5" />
            <circle cx="200" cy="182" r="122" fill="none" stroke="#2D2D36" strokeWidth="1.2" />
            <circle cx="200" cy="182" r="98" fill="none" stroke="#2D2D36" strokeWidth="1.2" />
            <circle cx="200" cy="182" r="66" fill={accentColor} />
            <circle cx="200" cy="182" r="10" fill="#0F0F13" />
          </>
        );
      case 'archival-frame':
        return (
          <>
            <rect x="32" y="32" width="336" height="284" fill="none" stroke={accentColor} strokeWidth="2" />
            <rect x="52" y="52" width="296" height="226" fill={secondaryColor} />
            <circle cx="200" cy="165" r="54" fill={accentColor} />
          </>
        );
      case 'brutalist-type':
        return (
          <>
            <rect x="34" y="38" width="332" height="12" fill={accentColor} />
            <rect x="34" y="308" width="332" height="12" fill={accentColor} />
            <rect x="34" y="76" width="186" height="186" fill={secondaryColor} />
            <circle cx="286" cy="169" r="62" fill={accentColor} />
          </>
        );
      default:
        return (
          <>
            <defs>
              <radialGradient id={gradId} cx="35%" cy="35%" r="75%">
                <stop offset="0%" stopColor={accentColor} stopOpacity="0.9" />
                <stop offset="55%" stopColor={secondaryColor} stopOpacity="0.55" />
                <stop offset="100%" stopColor={primaryColor} stopOpacity="1" />
              </radialGradient>
            </defs>
            <rect x="0" y="0" width="400" height="400" fill={`url(#${gradId})`} />
            <circle cx="200" cy="182" r="112" fill="none" stroke="#F3EFE6" strokeWidth="1.5" opacity="0.42" />
          </>
        );
    }
  };

  return (
    <div
      className={`relative aspect-square overflow-hidden rounded-sm border border-[#2A2A34] shadow-lg select-none ${className}`}
      style={{ backgroundColor: primaryColor }}
    >
      <svg
        viewBox="0 0 400 400"
        className="h-full w-full block"
        aria-label={`${title} by ${artist}`}
      >
        <rect width="400" height="400" fill={primaryColor} />
        {renderMotif()}
        {!compact && (
          <>
            <rect x="0" y="328" width="400" height="72" fill="#0B0B0E" fillOpacity="0.78" />
            <text
              x="20"
              y="356"
              fill="#F3EFE6"
              fontFamily="Bricolage Grotesque, system-ui, sans-serif"
              fontSize="16"
              fontWeight="700"
            >
              {title.length > 26 ? `${title.slice(0, 25)}…` : title}
            </text>
            <text
              x="20"
              y="379"
              fill="#B5AFA6"
              fontFamily="Hanken Grotesk, system-ui, sans-serif"
              fontSize="12.5"
              fontWeight="500"
            >
              {artist.length > 24 ? `${artist.slice(0, 23)}…` : artist} · {releaseYear}
            </text>
            <text
              x="380"
              y="379"
              textAnchor="end"
              fill={accentColor}
              fontFamily="JetBrains Mono, monospace"
              fontSize="11"
              fontWeight="600"
            >
              {labelCode}
            </text>
          </>
        )}
      </svg>
      {/* Subtle tactile vinyl sleeve sheen */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0) 42%, rgba(0,0,0,0.18) 100%)',
        }}
      />
    </div>
  );
}
