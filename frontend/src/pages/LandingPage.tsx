import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Disc3, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { GlobalChartSong } from '../types';

export function LandingPage() {
  const { login, register } = useAuth();
  const [authTab, setAuthTab] = useState<'signup' | 'signin'>('signup');
  const [trending, setTrending] = useState<GlobalChartSong[]>([]);
  const [loadingTrending, setLoadingTrending] = useState(true);

  // Sign up fields
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');

  // Sign in fields
  const [identifier, setIdentifier] = useState('');
  const [signinPassword, setSigninPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiFetch<{ items: GlobalChartSong[] }>('/api/charts/global-50')
      .then((res) => setTrending((res.items ?? []).slice(0, 5)))
      .catch(() => setTrending([]))
      .finally(() => setLoadingTrending(false));
  }, []);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user = await register({
        username,
        displayName,
        email,
        password: signupPassword,
      });
      toast.success(`Welcome to Trackd, ${user.displayName}!`);
    } catch (err: any) {
      toast.error(err.message || 'Could not create account');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user = await login(identifier, signinPassword);
      toast.success(`Welcome back, ${user.displayName}`);
    } catch (err: any) {
      toast.error(err.message || 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-[calc(100vh-61px)]"
      style={{
        background:
          'radial-gradient(circle at 16% 18%, rgba(255, 61, 90, 0.14), transparent 42%), radial-gradient(circle at 82% 80%, rgba(56, 224, 141, 0.08), transparent 40%), #0A0A0E',
      }}
    >
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:py-16">
        {/* Left Editorial Hero + Live Chart Strip */}
        <div className="space-y-8 lg:col-span-7">
          <div>
            <p className="font-mono-num text-xs font-semibold uppercase tracking-[0.2em] text-[#38E08D]">
              Social Music Catalog · User Ratings &amp; Lists
            </p>
            <h1 className="font-display mt-3 text-4xl font-extrabold leading-[1.04] tracking-tight text-[#F5F3EE] sm:text-5xl lg:text-6xl">
              Every song rated.
              <br />
              Every shelf curated.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#A9A6B3]">
              Trackd is a community-first home for listeners. Search any song or album, publish half-star ratings out of 5, explore streaming genre feeds from Shoegaze to Bollywood, jump straight to your music app, and compare Taste-Match % with friends.
            </p>
          </div>

          {/* Live Trending Global Top 5 Cover Strip */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#8D8A9B]">
                Live on Global Top 50
              </span>
              <Link
                to="/charts"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF3D5A] hover:underline"
              >
                Full Chart <ArrowRight size={12} />
              </Link>
            </div>

            {loadingTrending ? (
              <div className="grid grid-cols-5 gap-3">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="aspect-square animate-pulse rounded-xl border border-[#242433] bg-[#14141C]"
                  />
                ))}
              </div>
            ) : trending.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {trending.map((song) => (
                  <Link
                    key={song.trackId}
                    to="/charts"
                    className="stage-tile group flex flex-col overflow-hidden rounded-xl border border-[#242433] bg-[#14141C]"
                  >
                    <div className="relative aspect-square overflow-hidden bg-[#0A0A0E]">
                      {song.coverImageUrl ? (
                        <img
                          src={song.coverImageUrl}
                          alt={song.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[#8D8A9B]">
                          <Disc3 size={24} />
                        </div>
                      )}
                      <span className="font-mono-num absolute left-2 top-2 rounded-md bg-[#0A0A0E]/85 px-1.5 py-0.5 text-[10px] font-bold text-[#FF3D5A]">
                        #{song.rank}
                      </span>
                    </div>
                    <div className="p-2.5">
                      <p className="font-display line-clamp-1 text-xs font-bold text-[#F5F3EE] group-hover:text-[#FF3D5A]">
                        {song.title}
                      </p>
                      <p className="line-clamp-1 text-[11px] text-[#A9A6B3]">
                        {song.artist}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            ) : null}
          </div>

          {/* Crisp Capabilities List */}
          <div className="grid gap-4 border-t border-[#242433] pt-6 sm:grid-cols-3">
            <div>
              <h2 className="font-display text-sm font-bold text-[#F5F3EE]">
                Out-of-5 User Ratings
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#A9A6B3]">
                Half-star precision (0.5–5.0) and rating distributions built purely by listeners.
              </p>
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-[#F5F3EE]">
                Explore &amp; Stream
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#A9A6B3]">
                Pop, Rap, Shoegaze, Bollywood, India Top 50, plus direct links to Spotify &amp; Apple Music.
              </p>
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-[#F5F3EE]">
                Lists &amp; Taste-Match
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#A9A6B3]">
                Add any release to ranked lists from anywhere, pin your Top 4, and compare taste with friends.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
            <Link
              to="/explore"
              className="inline-flex items-center gap-1 text-[#38E08D] hover:underline"
            >
              Browse Explore Genres <ArrowRight size={13} />
            </Link>
            <Link
              to="/charts"
              className="inline-flex items-center gap-1 text-[#A9A6B3] hover:text-[#F5F3EE]"
            >
              View Global Top 50 <ArrowRight size={13} />
            </Link>
            <Link
              to="/lists"
              className="inline-flex items-center gap-1 text-[#A9A6B3] hover:text-[#F5F3EE]"
            >
              Explore Community Lists <ArrowRight size={13} />
            </Link>
          </div>
        </div>

        {/* Right Interactive Sign Up / Sign In Card */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-[#242433] bg-[#14141C] p-6 shadow-2xl sm:p-7">
            <div className="mb-5 grid grid-cols-2 rounded-full border border-[#242433] bg-[#0A0A0E] p-1 text-xs">
              <button
                type="button"
                onClick={() => setAuthTab('signup')}
                className={`cursor-pointer rounded-full py-2 font-bold transition ${
                  authTab === 'signup'
                    ? 'bg-[#38E08D] text-[#0A0A0E]'
                    : 'text-[#A9A6B3] hover:text-[#F5F3EE]'
                }`}
              >
                Create account
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('signin')}
                className={`cursor-pointer rounded-full py-2 font-bold transition ${
                  authTab === 'signin'
                    ? 'bg-[#FF3D5A] text-white'
                    : 'text-[#A9A6B3] hover:text-[#F5F3EE]'
                }`}
              >
                Sign in
              </button>
            </div>

            {authTab === 'signup' ? (
              <form onSubmit={handleSignUp} className="space-y-4">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-[#F5F3EE]">
                    Join Trackd
                  </h2>
                  <p className="mt-0.5 text-xs text-[#A9A6B3]">
                    Create your listener profile to start rating, building your catalog, and curating lists.
                  </p>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#A9A6B3]">
                      Username
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={24}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="your_handle"
                      className="w-full rounded-xl border border-[#2F2F42] bg-[#0A0A0E] px-3.5 py-2.5 text-sm text-[#F5F3EE] placeholder:text-[#8D8A9B] focus:border-[#38E08D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#A9A6B3]">
                      Display Name
                    </label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Your Name"
                      className="w-full rounded-xl border border-[#2F2F42] bg-[#0A0A0E] px-3.5 py-2.5 text-sm text-[#F5F3EE] placeholder:text-[#8D8A9B] focus:border-[#38E08D] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#A9A6B3]">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-[#2F2F42] bg-[#0A0A0E] px-3.5 py-2.5 text-sm text-[#F5F3EE] placeholder:text-[#8D8A9B] focus:border-[#38E08D] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#A9A6B3]">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-xl border border-[#2F2F42] bg-[#0A0A0E] px-3.5 py-2.5 text-sm text-[#F5F3EE] placeholder:text-[#8D8A9B] focus:border-[#38E08D] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#38E08D] py-3 text-sm font-bold text-[#0A0A0E] transition hover:bg-[#49EB9B] disabled:opacity-50"
                >
                  {submitting && <Loader2 size={15} className="animate-spin" />}
                  {submitting ? 'Creating account...' : 'Create Free Account'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleSignIn} className="space-y-4">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-[#F5F3EE]">
                    Welcome back
                  </h2>
                  <p className="mt-0.5 text-xs text-[#A9A6B3]">
                    Sign in to access your rated catalog, lists, and personalized recommendations.
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#A9A6B3]">
                    Username or Email
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Username or email"
                    className="w-full rounded-xl border border-[#2F2F42] bg-[#0A0A0E] px-3.5 py-2.5 text-sm text-[#F5F3EE] placeholder:text-[#8D8A9B] focus:border-[#FF3D5A] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#A9A6B3]">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={signinPassword}
                    onChange={(e) => setSigninPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-[#2F2F42] bg-[#0A0A0E] px-3.5 py-2.5 text-sm text-[#F5F3EE] placeholder:text-[#8D8A9B] focus:border-[#FF3D5A] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#FF3D5A] py-3 text-sm font-semibold text-white transition hover:bg-[#FF556E] disabled:opacity-50"
                >
                  {submitting && <Loader2 size={15} className="animate-spin" />}
                  {submitting ? 'Signing in...' : 'Sign In'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
