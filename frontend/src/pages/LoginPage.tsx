import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Disc3, ShieldCheck, Sparkles, User as UserIcon } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  {
    username: 'maya_vinyl',
    label: 'Listener',
    detail: 'Maya Chen · Top 4, Diary, Lists, Taste-Match',
    badgeClass: 'text-[#34C77B] border-[#34C77B]/40 bg-[#34C77B]/10',
    icon: UserIcon,
  },
  {
    username: 'marcus_pitch',
    label: 'Verified Critic',
    detail: 'Marcus Vance (The Pitchline) · Critic Score Weight',
    badgeClass: 'text-[#E5A93C] border-[#E5A93C]/40 bg-[#E5A93C]/10',
    icon: Sparkles,
  },
  {
    username: 'admin',
    label: 'Catalog Moderator',
    detail: 'Elena Rostova · Approval Queue & Role Management',
    badgeClass: 'text-[#5AC8FA] border-[#5AC8FA]/40 bg-[#5AC8FA]/10',
    icon: ShieldCheck,
  },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const performLogin = async (id: string, pass: string) => {
    setSubmitting(true);
    try {
      const user = await login(id, pass);
      toast.success(`Welcome back, ${user.displayName}`);
      navigate(`/u/${user.username}`);
    } catch (err: any) {
      toast.error(err.message || 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLogin(identifier, password);
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <div className="rounded-lg border border-[#2A2A34] bg-[#16161B] p-6 shadow-xl">
        <div className="flex items-center gap-2 text-[#E5A93C]">
          <Disc3 size={20} />
          <span className="font-display text-lg font-bold text-[#F3EFE6]">
            Sign in to Trackd
          </span>
        </div>
        <p className="mt-1 text-sm text-[#A6A096]">
          Log albums, publish liner notes, and compare Taste-Match scores.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#A6A096]">
              Username or Email
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="e.g. maya_vinyl"
              className="w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3 py-2 text-sm text-[#F3EFE6]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#A6A096]">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3 py-2 text-sm text-[#F3EFE6]"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full cursor-pointer rounded-md bg-[#E5A93C] py-2.5 text-sm font-semibold text-[#0E0E11] hover:bg-[#EEB752] disabled:opacity-50"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        {/* Demo Quick Switcher */}
        <div className="mt-6 border-t border-[#2A2A34] pt-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#A6A096]">
            One-Click Demo Roles (Password: Password123!)
          </p>
          <div className="mt-3 space-y-2">
            {DEMO_ACCOUNTS.map((demo) => {
              const Icon = demo.icon;
              return (
                <button
                  key={demo.username}
                  type="button"
                  disabled={submitting}
                  onClick={() => performLogin(demo.username, 'Password123!')}
                  className="flex w-full cursor-pointer items-center justify-between rounded-md border border-[#2A2A34] bg-[#0E0E11] p-2.5 text-left transition hover:border-[#E5A93C]/50"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-xs font-semibold text-[#F3EFE6]">
                        @{demo.username}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${demo.badgeClass}`}
                      >
                        <Icon size={10} /> {demo.label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#767169]">{demo.detail}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <p className="mt-5 text-center text-xs text-[#A6A096]">
          New to Trackd?{' '}
          <Link to="/register" className="font-medium text-[#E5A93C] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
