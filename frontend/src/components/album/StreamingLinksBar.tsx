interface StreamingLinksBarProps {
  title: string;
  artist: string;
  spotifyUrl?: string;
  appleMusicUrl?: string;
}

interface PlatformLink {
  name: string;
  href: string;
  accent: string;
  icon: () => React.ReactNode;
}

export function StreamingLinksBar({
  title,
  artist,
  spotifyUrl,
  appleMusicUrl,
}: StreamingLinksBarProps) {
  const query = encodeURIComponent(`${title} ${artist}`.trim());

  const platforms: PlatformLink[] = [
    {
      name: 'Spotify',
      href: spotifyUrl || `https://open.spotify.com/search/${query}`,
      accent: '#1DB954',
      icon: () => (
        <svg className="block h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 1.5C6.2 1.5 1.5 6.2 1.5 12S6.2 22.5 12 22.5 22.5 17.8 22.5 12 17.8 1.5 12 1.5zm4.8 15.1a.75.75 0 0 1-1.03.25c-2.82-1.72-6.37-2.11-10.55-1.16a.75.75 0 0 1-.33-1.46c4.57-1.05 8.5-.6 11.66 1.34.35.22.46.68.25 1.03zm1.47-3.27a.93.93 0 0 1-1.28.31c-3.23-1.99-8.15-2.56-11.97-1.4a.94.94 0 0 1-.55-1.79c4.36-1.33 9.78-.68 13.49 1.6.44.27.58.84.31 1.28zm.13-3.41c-3.87-2.3-10.26-2.51-13.95-1.39a1.12 1.12 0 1 1-.65-2.14c4.24-1.29 11.29-1.04 15.74 1.6a1.12 1.12 0 0 1-1.14 1.93z" />
        </svg>
      ),
    },
    {
      name: 'Apple Music',
      href: appleMusicUrl || `https://music.apple.com/search?term=${query}`,
      accent: '#FA243C',
      icon: () => (
        <svg className="block h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M17.5 2.7L9.5 4.4A1.5 1.5 0 0 0 8.3 5.86v9.15a3.25 3.25 0 1 0 1.95 2.99V9.3l7.25-1.56v5.28a3.25 3.25 0 1 0 1.95 2.99V4.17a1.5 1.5 0 0 0-1.95-1.47z" />
        </svg>
      ),
    },
    {
      name: 'YouTube Music',
      href: `https://music.youtube.com/search?q=${query}`,
      accent: '#FF3D5A',
      icon: () => (
        <svg className="block h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 16.4a6.4 6.4 0 1 1 0-12.8 6.4 6.4 0 0 1 0 12.8zm-2.1-9.4v6l5.2-3-5.2-3z" />
        </svg>
      ),
    },
    {
      name: 'Amazon Music',
      href: `https://music.amazon.com/search/${query}`,
      accent: '#25D1DA',
      icon: () => (
        <svg className="block h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M4.5 15.8c4.4 2.7 10.1 3 14.9.5.4-.2.8.3.4.7-4.9 3.6-11.2 3.3-15.8.2-.4-.3-.1-1 .5-1.4zM17.2 14.3c.9-.1 1.9.1 2.5.7.2.2.1.6-.1.7-.3.1-.5 0-.7-.2-.4-.4-1.1-.5-1.7-.4-.4.1-.5-.7 0-.8zM8.1 4.2v8a2.3 2.3 0 1 1-1.5-2.1V5.6h9.1v5.7a2.3 2.3 0 1 1-1.5-2.1V7.1H8.1V4.2z" />
        </svg>
      ),
    },
    {
      name: 'Deezer',
      href: `https://www.deezer.com/search/${query}`,
      accent: '#A238FF',
      icon: () => (
        <svg className="block h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <rect x="2.5" y="14.5" width="3.5" height="4.5" rx="0.7" />
          <rect x="7" y="11.5" width="3.5" height="7.5" rx="0.7" />
          <rect x="11.5" y="8" width="3.5" height="11" rx="0.7" />
          <rect x="16" y="5" width="3.5" height="14" rx="0.7" />
        </svg>
      ),
    },
    {
      name: 'SoundCloud',
      href: `https://soundcloud.com/search?q=${query}`,
      accent: '#FF7700',
      icon: () => (
        <svg className="block h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M11.6 6.7c.4-.1.9-.2 1.4-.2 2.4 0 4.4 1.8 4.7 4.1.2 0 .4-.1.6-.1 1.6 0 2.9 1.3 2.9 2.9s-1.3 2.9-2.9 2.9h-6.7V6.7zM8.8 8.3v8h1.4V8c-.5.1-1 .2-1.4.3zm-2.6 1.5v6.5h1.4V9.5c-.5 0-1 .1-1.4.3zm-2.7 1.8c-.4.4-.7 1-.7 1.7 0 1.4 1.1 2.5 2.4 2.6v-4.9c-.7 0-1.3.2-1.7.6z" />
        </svg>
      ),
    },
  ];

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-[#8D8A9B]">
        Listen in your music app
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {platforms.map((platform) => (
          <a
            key={platform.name}
            href={platform.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${title} by ${artist} on ${platform.name}`}
            title={`Listen on ${platform.name}`}
            className="inline-flex h-9 items-center gap-2 rounded-full border border-[#242433] bg-[#0A0A0E] px-3.5 text-xs font-semibold leading-none text-[#F5F3EE] transition hover:-translate-y-0.5 hover:border-[#3A3A52] hover:bg-[#1C1C28]"
          >
            <span
              className="inline-flex h-4 w-4 shrink-0 items-center justify-center"
              style={{ color: platform.accent }}
            >
              {platform.icon()}
            </span>
            <span className="leading-none">{platform.name}</span>
          </a>
        ))}
      </div>
    </div>
  );
}
