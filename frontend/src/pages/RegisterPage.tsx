import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Disc3 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';

export function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const created = await register({ username, displayName, email, password });
      toast.success(`Welcome to Trackd, ${created.displayName}!`);
      navigate('/');
    } catch (err: any) {
      toast.error(err.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-[#242433] bg-[#14141C] p-6 shadow-2xl">
        <div className="flex items-center gap-2 text-[#38E08D]">
          <Disc3 size={22} />
          <h1 className="font-display text-xl font-extrabold text-[#F5F3EE]">
            Sign up for Trackd
          </h1>
        </div>
        <p className="mt-1 text-sm text-[#A9A6B3]">
          Rate songs &amp; albums out of 5, build your Top 4 shelf, curate lists, and find your Taste-Match.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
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
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded-xl border border-[#2F2F42] bg-[#0A0A0E] px-3.5 py-2.5 text-sm text-[#F5F3EE] placeholder:text-[#8D8A9B] focus:border-[#38E08D] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full cursor-pointer rounded-full bg-[#38E08D] py-2.5 text-sm font-bold text-[#0A0A0E] transition hover:bg-[#49EB9B] disabled:opacity-50"
          >
            {submitting ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[#A9A6B3]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#FF3D5A] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
