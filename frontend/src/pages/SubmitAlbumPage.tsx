import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Loader2,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type {
  CoverMotif,
  ExternalAlbumDetail,
  ExternalAlbumSearchItem,
  MetadataProvider,
  SubmissionDoc,
  TrackItem,
} from '../types';
import { AlbumArtwork } from '../components/album/AlbumArtwork';

export function SubmitAlbumPage() {
  const { user } = useAuth();
  const [genresList, setGenresList] = useState<string[]>([]);
  const [motifsList, setMotifsList] = useState<CoverMotif[]>([]);
  const [mySubmissions, setMySubmissions] = useState<SubmissionDoc[]>([]);

  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [releaseYear, setReleaseYear] = useState(2000);
  const [label, setLabel] = useState('');
  const [runtimeMinutes, setRuntimeMinutes] = useState(44);
  const [selectedGenres, setSelectedGenres] = useState<string[]>(['Electronic']);
  const [description, setDescription] = useState('');
  const [submissionNotes, setSubmissionNotes] = useState('');

  const [primaryColor, setPrimaryColor] = useState('#131826');
  const [secondaryColor, setSecondaryColor] = useState('#243554');
  const [accentColor, setAccentColor] = useState('#E5A93C');
  const [motif, setMotif] = useState<CoverMotif>('swiss-grid');

  // External metadata autofill state
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [spotifyId, setSpotifyId] = useState('');
  const [spotifyUrl, setSpotifyUrl] = useState('');
  const [externalId, setExternalId] = useState('');
  const [externalSource, setExternalSource] = useState<'spotify' | 'itunes' | 'community'>('community');

  const [autofillQuery, setAutofillQuery] = useState('');
  const [autofillResults, setAutofillResults] = useState<ExternalAlbumSearchItem[]>([]);
  const [autofillProvider, setAutofillProvider] = useState<MetadataProvider>('itunes');
  const [autofillSearching, setAutofillSearching] = useState(false);
  const [autofillLoadingId, setAutofillLoadingId] = useState<string | null>(null);

  const [tracklist, setTracklist] = useState<TrackItem[]>([
    { number: 1, title: '', duration: '4:15', isHighlight: true },
  ]);
  const [submitting, setSubmitting] = useState(false);

  const loadMine = async () => {
    if (!user) return;
    try {
      const res = await apiFetch<{ items: SubmissionDoc[] }>('/api/submissions/mine');
      setMySubmissions(res.items);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    apiFetch<{ genres: string[]; motifs: CoverMotif[] }>('/api/submissions/meta').then(
      (meta) => {
        setGenresList(meta.genres);
        setMotifsList(meta.motifs);
      }
    );
    loadMine();
  }, [user]);

  const handleAutofillSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = autofillQuery.trim();
    if (clean.length < 2) {
      toast.info('Type an album title or paste a Spotify album link');
      return;
    }
    setAutofillSearching(true);
    try {
      const res = await apiFetch<{
        provider: MetadataProvider;
        items: ExternalAlbumSearchItem[];
      }>(`/api/metadata/search?q=${encodeURIComponent(clean)}&limit=6`);
      setAutofillProvider(res.provider);
      setAutofillResults(res.items);
    } catch (err: any) {
      toast.error(err.message || 'Metadata lookup failed');
    } finally {
      setAutofillSearching(false);
    }
  };

  const handlePickAutofill = async (item: ExternalAlbumSearchItem) => {
    setAutofillLoadingId(item.externalId);
    try {
      const res = await apiFetch<{ album: ExternalAlbumDetail }>(
        `/api/metadata/album/${item.provider}/${encodeURIComponent(item.externalId)}`
      );
      const alb = res.album;
      setTitle(alb.title);
      setArtist(alb.artist);
      setReleaseYear(alb.releaseYear);
      setLabel(alb.label);
      setRuntimeMinutes(alb.runtimeMinutes);
      setSelectedGenres(alb.genres.length > 0 ? alb.genres : ['Indie Rock']);
      setDescription(alb.description);
      setTracklist(
        alb.tracklist.length > 0
          ? alb.tracklist
          : [{ number: 1, title: '', duration: '4:00', isHighlight: true }]
      );
      setPrimaryColor(alb.coverArt.primaryColor);
      setSecondaryColor(alb.coverArt.secondaryColor);
      setAccentColor(alb.coverArt.accentColor);
      setMotif(alb.coverArt.motif);
      setCoverImageUrl(alb.coverImageUrl || '');
      setSpotifyId(alb.spotifyId || '');
      setSpotifyUrl(alb.spotifyUrl || '');
      setExternalId(alb.compositeExternalId);
      setExternalSource(alb.provider);
      setAutofillResults([]);
      toast.success(
        `Autofilled "${alb.title}" with ${alb.tracklist.length} tracks & cover art`
      );
    } catch (err: any) {
      toast.error(err.message || 'Could not load album details');
    } finally {
      setAutofillLoadingId(null);
    }
  };

  const toggleGenre = (g: string) => {
    setSelectedGenres((prev) =>
      prev.includes(g)
        ? prev.length > 1
          ? prev.filter((x) => x !== g)
          : prev
        : prev.length < 3
        ? [...prev, g]
        : prev
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedTracks = tracklist
      .filter((t) => t.title.trim())
      .map((t, i) => ({ ...t, number: i + 1 }));

    if (cleanedTracks.length === 0) {
      toast.error('Please enter at least one track');
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch('/api/submissions', {
        method: 'POST',
        body: JSON.stringify({
          title,
          artist,
          releaseYear: Number(releaseYear),
          label,
          runtimeMinutes: Number(runtimeMinutes),
          genres: selectedGenres,
          description,
          tracklist: cleanedTracks,
          coverArt: {
            primaryColor,
            secondaryColor,
            accentColor,
            motif,
            labelCode: 'REQ-NEW',
          },
          coverImageUrl: coverImageUrl || undefined,
          spotifyId: spotifyId || undefined,
          spotifyUrl: spotifyUrl || undefined,
          externalId: externalId || undefined,
          externalSource,
          submissionNotes,
        }),
      });
      toast.success('Album request sent to the Moderator approval queue!');
      setTitle('');
      setArtist('');
      setLabel('');
      setDescription('');
      setSubmissionNotes('');
      setCoverImageUrl('');
      setSpotifyId('');
      setSpotifyUrl('');
      setExternalId('');
      setExternalSource('community');
      setTracklist([{ number: 1, title: '', duration: '4:15', isHighlight: true }]);
      await loadMine();
    } catch (err: any) {
      toast.error(err.message || 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-[#F3EFE6]">
          Submit an Album to the Catalog
        </h1>
        <p className="mt-2 text-sm text-[#A6A096]">
          Sign in to propose missing albums to Trackd’s catalog moderators.
        </p>
        <Link
          to="/login"
          className="mt-5 inline-block rounded-md bg-[#E5A93C] px-5 py-2.5 text-sm font-semibold text-[#0E0E11]"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6">
      <div className="border-b border-[#2A2A34] pb-5">
        <h1 className="font-display text-3xl font-bold text-[#F3EFE6]">
          Submit an Album Request
        </h1>
        <p className="mt-1 text-sm text-[#A6A096]">
          Search from the Discover or Catalog bar to import releases automatically, or use this form to submit rare/unlisted pressings for moderator review.
        </p>
      </div>

      {/* Autofill Bar */}
      <section className="rounded-lg border border-[#34C77B]/40 bg-[#16161B] p-5">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div>
            <h2 className="font-display flex items-center gap-2 text-base font-bold text-[#F3EFE6]">
              <Sparkles size={16} className="text-[#34C77B]" />
              Autofill from Spotify / Live Metadata
            </h2>
            <p className="text-xs text-[#A6A096]">
              Search by album &amp; artist or paste a Spotify album link ({autofillProvider} active)
            </p>
          </div>
          <form onSubmit={handleAutofillSearch} className="flex items-center gap-2">
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#767169]"
              />
              <input
                type="text"
                value={autofillQuery}
                onChange={(e) => setAutofillQuery(e.target.value)}
                placeholder="e.g. Currents Tame Impala"
                className="w-64 rounded-md border border-[#2A2A34] bg-[#0E0E11] py-2 pl-9 pr-3 text-sm text-[#F3EFE6]"
              />
            </div>
            <button
              type="submit"
              disabled={autofillSearching}
              className="cursor-pointer whitespace-nowrap rounded-md bg-[#34C77B] px-4 py-2 text-sm font-semibold text-[#0E0E11] hover:bg-[#3FD688] disabled:opacity-50"
            >
              {autofillSearching ? 'Searching...' : 'Find Album'}
            </button>
          </form>
        </div>

        {autofillResults.length > 0 && (
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {autofillResults.map((item) => (
              <button
                key={`${item.provider}:${item.externalId}`}
                type="button"
                disabled={autofillLoadingId === item.externalId}
                onClick={() => handlePickAutofill(item)}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-[#2A2A34] bg-[#0E0E11] p-2.5 text-left hover:border-[#34C77B]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {item.coverImageUrl && (
                    <img
                      src={item.coverImageUrl}
                      alt={item.title}
                      className="h-12 w-12 shrink-0 rounded-sm border border-[#2A2A34] object-cover"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#F3EFE6]">
                      {item.title}
                    </p>
                    <p className="truncate text-[11px] text-[#A6A096]">
                      {item.artist} · {item.releaseYear} · {item.trackCount} tracks
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-[11px] font-semibold text-[#34C77B]">
                  {autofillLoadingId === item.externalId ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    'Autofill'
                  )}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <form onSubmit={handleSubmit} className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-5 rounded-lg border border-[#2A2A34] bg-[#16161B] p-6 lg:col-span-8">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#A6A096]">
                Album Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Geogaddi"
                className="w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3 py-2 text-sm text-[#F3EFE6]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#A6A096]">
                Artist
              </label>
              <input
                type="text"
                required
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                placeholder="e.g. Boards of Canada"
                className="w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3 py-2 text-sm text-[#F3EFE6]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#A6A096]">
                Release Year
              </label>
              <input
                type="number"
                required
                min={1920}
                max={2030}
                value={releaseYear}
                onChange={(e) => setReleaseYear(Number(e.target.value))}
                className="font-mono-num w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3 py-2 text-sm text-[#F3EFE6]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#A6A096]">
                Record Label
              </label>
              <input
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Warp"
                className="w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3 py-2 text-sm text-[#F3EFE6]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#A6A096]">
                Runtime (minutes)
              </label>
              <input
                type="number"
                required
                min={5}
                max={400}
                value={runtimeMinutes}
                onChange={(e) => setRuntimeMinutes(Number(e.target.value))}
                className="font-mono-num w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3 py-2 text-sm text-[#F3EFE6]"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium text-[#A6A096]">
              Primary Genres (1 to 3)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {genresList.map((g) => {
                const active = selectedGenres.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => toggleGenre(g)}
                    className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium ${
                      active
                        ? 'bg-[#E5A93C] font-semibold text-[#0E0E11]'
                        : 'border border-[#2A2A34] bg-[#0E0E11] text-[#A6A096]'
                    }`}
                  >
                    {g}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#A6A096]">
              Catalog Editorial Summary
            </label>
            <textarea
              rows={3}
              required
              minLength={10}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Concise description of the album's sound, context, and production..."
              className="w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3 py-2 text-sm text-[#F3EFE6]"
            />
          </div>

          {/* Dynamic Tracklist Builder */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-medium text-[#A6A096]">
                Tracklist ({tracklist.length} tracks)
              </label>
              <button
                type="button"
                onClick={() =>
                  setTracklist((prev) => [
                    ...prev,
                    {
                      number: prev.length + 1,
                      title: '',
                      duration: '3:45',
                      isHighlight: false,
                    },
                  ])
                }
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#34C77B] hover:underline"
              >
                <Plus size={13} /> Add Track
              </button>
            </div>
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {tracklist.map((tr, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="font-mono-num w-6 text-xs text-[#767169]">
                    {idx + 1}.
                  </span>
                  <input
                    type="text"
                    required
                    value={tr.title}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTracklist((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, title: val } : x))
                      );
                    }}
                    placeholder="Track title"
                    className="flex-1 rounded border border-[#2A2A34] bg-[#0E0E11] px-2.5 py-1.5 text-xs text-[#F3EFE6]"
                  />
                  <input
                    type="text"
                    value={tr.duration}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTracklist((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, duration: val } : x
                        )
                      );
                    }}
                    className="font-mono-num w-16 rounded border border-[#2A2A34] bg-[#0E0E11] px-2 py-1.5 text-xs text-[#F3EFE6]"
                  />
                  <label className="flex cursor-pointer items-center gap-1 text-[11px] text-[#A6A096]">
                    <input
                      type="checkbox"
                      checked={tr.isHighlight}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setTracklist((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, isHighlight: checked } : x
                          )
                        );
                      }}
                      className="accent-[#E5A93C]"
                    />
                    Peak
                  </label>
                  {tracklist.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setTracklist((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="cursor-pointer text-[#767169] hover:text-[#E05252]"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#A6A096]">
              Note for Moderators (optional)
            </label>
            <input
              type="text"
              value={submissionNotes}
              onChange={(e) => setSubmissionNotes(e.target.value)}
              placeholder="Why this album belongs in the catalog..."
              className="w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3 py-2 text-sm text-[#F3EFE6]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-[#E5A93C] px-5 py-2.5 text-sm font-semibold text-[#0E0E11] hover:bg-[#EEB752] disabled:opacity-50"
          >
            <Send size={15} />
            {submitting ? 'Submitting...' : 'Submit to Moderator Queue'}
          </button>
        </div>

        {/* Live Sleeve & Cover Preview */}
        <aside className="space-y-5 lg:col-span-4">
          <div className="rounded-lg border border-[#2A2A34] bg-[#16161B] p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#F3EFE6]">
                Cover Preview
              </h2>
              {coverImageUrl && (
                <button
                  type="button"
                  onClick={() => setCoverImageUrl('')}
                  className="cursor-pointer text-xs text-[#A6A096] hover:text-[#E05252]"
                >
                  Use generative sleeve
                </button>
              )}
            </div>
            <div className="mt-3">
              <AlbumArtwork
                title={title || 'Untitled Pressing'}
                artist={artist || 'Artist Name'}
                releaseYear={releaseYear}
                coverImageUrl={coverImageUrl || undefined}
                coverArt={{
                  primaryColor,
                  secondaryColor,
                  accentColor,
                  motif,
                  labelCode: 'REQ-NEW',
                }}
              />
            </div>

            {!coverImageUrl && (
              <div className="mt-4 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#A6A096]">
                    Graphic Motif
                  </label>
                  <select
                    value={motif}
                    onChange={(e) => setMotif(e.target.value as CoverMotif)}
                    className="w-full rounded border border-[#2A2A34] bg-[#0E0E11] px-2.5 py-1.5 text-xs text-[#F3EFE6]"
                  >
                    {motifsList.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <label className="block">
                    <span className="mb-1 block text-[#A6A096]">Base</span>
                    <input
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="h-8 w-full cursor-pointer rounded border border-[#2A2A34] bg-[#0E0E11]"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[#A6A096]">Layer</span>
                    <input
                      type="color"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      className="h-8 w-full cursor-pointer rounded border border-[#2A2A34] bg-[#0E0E11]"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[#A6A096]">Accent</span>
                    <input
                      type="color"
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="h-8 w-full cursor-pointer rounded border border-[#2A2A34] bg-[#0E0E11]"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </aside>
      </form>

      {/* Personal Submissions Tracker */}
      {mySubmissions.length > 0 && (
        <section>
          <h2 className="font-display mb-3 text-xl font-bold text-[#F3EFE6]">
            Your Submissions ({mySubmissions.length})
          </h2>
          <div className="space-y-2.5">
            {mySubmissions.map((sub) => (
              <div
                key={sub._id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-[#2A2A34] bg-[#16161B] p-4"
              >
                <div>
                  <h3 className="font-display text-base font-semibold text-[#F3EFE6]">
                    {sub.title}{' '}
                    <span className="font-normal text-[#A6A096]">
                      by {sub.artist} ({sub.releaseYear})
                    </span>
                  </h3>
                  {sub.reviewerNote && (
                    <p className="mt-1 text-xs text-[#A6A096]">
                      Moderator note: {sub.reviewerNote}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  {sub.status === 'pending' && (
                    <span className="inline-flex items-center gap-1 rounded border border-[#E5A93C]/40 bg-[#E5A93C]/10 px-2.5 py-1 text-xs font-semibold text-[#E5A93C]">
                      <Clock size={12} /> Pending Review
                    </span>
                  )}
                  {sub.status === 'approved' && (
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded border border-[#34C77B]/40 bg-[#34C77B]/10 px-2.5 py-1 text-xs font-semibold text-[#34C77B]">
                        <CheckCircle2 size={12} /> Approved
                      </span>
                      {sub.createdAlbumId && (
                        <Link
                          to={`/albums/${sub.createdAlbumId.slug}`}
                          className="text-xs font-medium text-[#E5A93C] hover:underline"
                        >
                          View Album
                        </Link>
                      )}
                    </div>
                  )}
                  {sub.status === 'rejected' && (
                    <span className="inline-flex items-center gap-1 rounded border border-[#E05252]/40 bg-[#E05252]/10 px-2.5 py-1 text-xs font-semibold text-[#E05252]">
                      <XCircle size={12} /> Rejected
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
