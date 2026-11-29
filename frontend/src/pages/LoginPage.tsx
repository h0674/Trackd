import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Disc3 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const signedIn = await login(identifier, password);
      toast.success(`Welcome back, ${signedIn.displayName}`);
      navigate('/');
    } catch (err: any) {
      toast.error(err.message || 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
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
          Rate songs &amp; albums out of 5, curate lists, and compare Taste-Match.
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
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-[#2F2F42] bg-[#0A0A0E] px-3.5 py-2.5 text-sm text-[#F5F3EE] placeholder:text-[#8D8A9B] focus:border-[#FF3D5A] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full cursor-pointer rounded-full bg-[#FF3D5A] py-2.5 text-sm font-semibold text-white transition hover:bg-[#FF556E] disabled:opacity-50"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[#A9A6B3]">
          New to Trackd?{' '}
          <Link to="/register" className="font-semibold text-[#38E08D] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
