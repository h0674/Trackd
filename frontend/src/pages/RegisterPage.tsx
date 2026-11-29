import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Disc3 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user = await register({ username, displayName, email, password });
      toast.success(`Welcome to Trackd, ${user.displayName}!`);
      navigate(`/u/${user.username}`);
    } catch (err: any) {
      toast.error(err.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <div className="rounded-lg border border-[#2A2A34] bg-[#16161B] p-6 shadow-xl">
        <div className="flex items-center gap-2 text-[#34C77B]">
          <Disc3 size={20} />
          <span className="font-display text-lg font-bold text-[#F3EFE6]">
            Join Trackd
          </span>
        </div>
        <p className="mt-1 text-sm text-[#A6A096]">
          Build your Top 4 shelf, log your listening diary, and discover kindred ears.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#A6A096]">
              Username
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={24}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="crate_digger_99"
              className="w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3 py-2 text-sm text-[#F3EFE6]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#A6A096]">
              Display Name
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your Name"
              className="w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3 py-2 text-sm text-[#F3EFE6]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#A6A096]">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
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
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3 py-2 text-sm text-[#F3EFE6]"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full cursor-pointer rounded-md bg-[#34C77B] py-2.5 text-sm font-semibold text-[#0E0E11] hover:bg-[#3FD688] disabled:opacity-50"
          >
            {submitting ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[#A6A096]">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-[#E5A93C] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
