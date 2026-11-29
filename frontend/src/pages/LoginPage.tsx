import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Disc3, ShieldCheck, User as UserIcon } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  {
    username: 'maya_vinyl',
    label: 'Listener',
    detail: 'Maya Chen · Top 4, Diary, Lists, Taste-Match',
    badgeClass: 'text-[#38E08D] border-[#38E08D]/40 bg-[#38E08D]/10',
    icon: UserIcon,
  },
  {
    username: 'alex_crates',
    label: 'Listener',
    detail: 'Alex Rivera · Song Ratings, Reviews & Taste-Match',
    badgeClass: 'text-[#FF3D5A] border-[#FF3D5A]/40 bg-[#FF3D5A]/10',
    icon: UserIcon,
  },
  {
    username: 'admin',
    label: 'Catalog Moderator',
    detail: 'Elena Rostova · Approval Queue & Role Management',
    badgeClass: 'text-[#F5B82E] border-[#F5B82E]/40 bg-[#F5B82E]/10',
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
      <div className="rounded-2xl border border-[#242433] bg-[#14141C] p-6 shadow-2xl">
        <div className="flex items-center gap-2 text-[#FF3D5A]">
          <Disc3 size={22} />
          <h1 className="font-display text-xl font-extrabold text-[#F5F3EE]">
            Sign in to Trackd
          </h1>
        </div>
        <p className="mt-1 text-sm text-[#A9A6B3]">
          Log music, publish reviews, and compare Taste-Match compatibility.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#A9A6B3]">
              Username or Email
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="e.g. maya_vinyl"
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
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-[#2F2F42] bg-[#0A0A0E] px-3.5 py-2.5 text-sm text-[#F5F3EE] placeholder:text-[#8D8A9B] focus:border-[#FF3D5A] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full cursor-pointer rounded-full bg-[#FF3D5A] py-2.5 text-sm font-bold text-[#0A0A0E] transition hover:bg-[#FF556E] disabled:opacity-50"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        {/* Demo Quick Switcher */}
        <div className="mt-6 border-t border-[#242433] pt-5">
          <p className="text-xs font-semibold text-[#A9A6B3]">
            One-click demo roles (Password: <code className="font-mono-num text-[#F5F3EE]">Password123!</code>)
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
                  className="flex w-full cursor-pointer items-center justify-between rounded-xl bg-[#0A0A0E] p-3 text-left transition hover:bg-[#1C1C28]"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-xs font-semibold text-[#F5F3EE]">
                        @{demo.username}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${demo.badgeClass}`}
                      >
                        <Icon size={10} /> {demo.label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#8D8A9B]">{demo.detail}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <p className="mt-5 text-center text-xs text-[#A9A6B3]">
          New to Trackd?{' '}
          <Link to="/register" className="font-semibold text-[#FF3D5A] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
