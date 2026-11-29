import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Loader2, Users, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type {
  ExternalAlbumDetail,
  ExternalAlbumSearchItem,
  SubmissionDoc,
  UserRole,
  UserSummary,
} from '../types';
import { AlbumArtwork } from '../components/album/AlbumArtwork';

interface ModStats {
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  totalAlbums: number;
  totalReviews: number;
  usersByRole: {
    user: number;
    moderator: number;
  };
}

export function ModerationPage() {
  const { user, refreshModerationCount } = useAuth();
  const [tab, setTab] = useState<'queue' | 'users'>('queue');
  const [statusFilter, setStatusFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [stats, setStats] = useState<ModStats | null>(null);
  const [queue, setQueue] = useState<SubmissionDoc[]>([]);
  const [usersList, setUsersList] = useState<(UserSummary & { reviewsCount?: number })[]>([]);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [enrichedById, setEnrichedById] = useState<Record<string, ExternalAlbumDetail>>({});
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!user || user.role !== 'moderator') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [statsRes, queueRes, usersRes] = await Promise.all([
        apiFetch<ModStats>('/api/moderation/stats'),
        apiFetch<{ items: SubmissionDoc[] }>(`/api/moderation/queue?status=${statusFilter}`),
        apiFetch<{ items: (UserSummary & { reviewsCount?: number })[] }>('/api/moderation/users'),
      ]);
      setStats(statsRes);
      setQueue(queueRes.items);
      setUsersList(usersRes.items);
    } catch (err: any) {
      toast.error(err.message || 'Could not load moderation queue');
    } finally {
      setLoading(false);
    }
  }, [user, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleVerifyExternal = async (sub: SubmissionDoc) => {
    setVerifyingId(sub._id);
    try {
      const searchRes = await apiFetch<{ items: ExternalAlbumSearchItem[] }>(
        `/api/metadata/search?q=${encodeURIComponent(`${sub.title} ${sub.artist}`)}&limit=4`
      );
      if (searchRes.items.length === 0) {
        toast.info('No external match found');
        return;
      }
      const best =
        searchRes.items.find(
          (i) => i.title.toLowerCase() === sub.title.toLowerCase()
        ) || searchRes.items[0];

      const detailRes = await apiFetch<{ album: ExternalAlbumDetail }>(
        `/api/metadata/album/${best.provider}/${encodeURIComponent(best.externalId)}`
      );
      setEnrichedById((prev) => ({ ...prev, [sub._id]: detailRes.album }));
      toast.success(
        `Matched "${detailRes.album.title}" (${detailRes.album.tracklist.length} tracks · ${detailRes.album.provider})`
      );
    } catch (err: any) {
      toast.error(err.message || 'Verification lookup failed');
    } finally {
      setVerifyingId(null);
    }
  };

  const handleApprove = async (subId: string) => {
    try {
      const enriched = enrichedById[subId];
      const res = await apiFetch<{ album: { slug: string; title: string } }>(
        `/api/moderation/submissions/${subId}/approve`,
        {
          method: 'POST',
          body: JSON.stringify({
            reviewerNote: notesById[subId] || 'Approved for Trackd catalog.',
            ...(enriched
              ? {
                  coverImageUrl: enriched.coverImageUrl || undefined,
                  tracklist: enriched.tracklist,
                  runtimeMinutes: enriched.runtimeMinutes,
                  spotifyId: enriched.spotifyId,
                  spotifyUrl: enriched.spotifyUrl,
                  externalId: enriched.compositeExternalId,
                  externalSource: enriched.provider,
                }
              : {}),
          }),
        }
      );
      toast.success(`Approved "${res.album.title}" into live catalog!`);
      await Promise.all([loadData(), refreshModerationCount()]);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleReject = async (subId: string) => {
    const note = (notesById[subId] || '').trim();
    if (note.length < 3) {
      toast.error('Enter a short rejection reason (min 3 chars)');
      return;
    }
    try {
      await apiFetch(`/api/moderation/submissions/${subId}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reviewerNote: note }),
      });
      toast.success('Submission rejected');
      await Promise.all([loadData(), refreshModerationCount()]);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleRoleChange = async (targetId: string, nextRole: UserRole) => {
    try {
      await apiFetch(`/api/moderation/users/${targetId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      toast.success(`Updated role to ${nextRole}`);
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  if (!user || user.role !== 'moderator') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-[#F5F3EE]">
          Moderator Access Required
        </h1>
        <p className="mt-2 text-sm text-[#A9A6B3]">
          Sign in with a Catalog Moderator account (e.g. demo user{' '}
          <code className="font-mono-num text-[#FF3D5A]">@admin</code>) to review submissions and manage member roles.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#242433] pb-5 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#F5F3EE]">
            Catalog Moderation Control Room
          </h1>
          <p className="mt-1 text-sm text-[#A9A6B3]">
            Review community release requests, verify track details, and manage moderator access
          </p>
        </div>

        {stats && (
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#242433] bg-[#14141C] px-4 py-2.5 text-xs">
            <div>
              <span className="text-[#8D8A9B]">Pending Queue: </span>
              <strong className="font-mono-num text-[#FF3D5A]">{stats.pendingCount}</strong>
            </div>
            <div>
              <span className="text-[#8D8A9B]">Live Catalog: </span>
              <strong className="font-mono-num text-[#38E08D]">{stats.totalAlbums}</strong>
            </div>
            <div>
              <span className="text-[#8D8A9B]">Members: </span>
              <strong className="font-mono-num text-[#F5F3EE]">
                {stats.usersByRole.user + stats.usersByRole.moderator}
              </strong>
            </div>
          </div>
        )}
      </div>

      {/* Top Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-[#242433] bg-[#14141C] p-1 text-sm">
          <button
            type="button"
            onClick={() => setTab('queue')}
            className={`cursor-pointer whitespace-nowrap rounded-full px-4 py-1.5 font-medium transition ${
              tab === 'queue'
                ? 'bg-[#FF3D5A] font-bold text-[#0A0A0E]'
                : 'text-[#A9A6B3] hover:text-[#F5F3EE]'
            }`}
          >
            Approval Queue ({stats?.pendingCount ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-1.5 font-medium transition ${
              tab === 'users'
                ? 'bg-[#FF3D5A] font-bold text-[#0A0A0E]'
                : 'text-[#A9A6B3] hover:text-[#F5F3EE]'
            }`}
          >
            <Users size={15} /> Member Roles ({usersList.length})
          </button>
        </div>

        {tab === 'queue' && (
          <div className="inline-flex rounded-full border border-[#242433] bg-[#14141C] p-0.5 text-xs">
            {(['pending', 'approved', 'rejected', 'all'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`cursor-pointer rounded-full px-3 py-1 capitalize transition ${
                  statusFilter === s
                    ? 'bg-[#1C1C28] font-semibold text-[#F5F3EE]'
                    : 'text-[#A9A6B3] hover:text-[#F5F3EE]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl border border-[#242433] bg-[#14141C]" />
      ) : tab === 'queue' ? (
        queue.length === 0 ? (
          <div className="rounded-2xl border border-[#242433] bg-[#14141C] p-10 text-center text-sm text-[#A9A6B3]">
            No {statusFilter === 'all' ? '' : statusFilter} submissions in the queue.
          </div>
        ) : (
          <div className="space-y-4">
            {queue.map((sub) => {
              const enriched = enrichedById[sub._id];
              const displayCoverUrl = enriched?.coverImageUrl || sub.coverImageUrl;
              const displayTracks = enriched?.tracklist ?? sub.tracklist;
              const displayRuntime = enriched?.runtimeMinutes ?? sub.runtimeMinutes;
              return (
                <div
                  key={sub._id}
                  className="flex flex-col gap-5 rounded-2xl border border-[#242433] bg-[#14141C] p-5 md:flex-row"
                >
                  <div className="w-32 shrink-0">
                    <AlbumArtwork
                      title={sub.title}
                      artist={sub.artist}
                      releaseYear={sub.releaseYear}
                      coverArt={sub.coverArt}
                      coverImageUrl={displayCoverUrl}
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 className="font-display text-xl font-bold text-[#F5F3EE]">
                          {sub.title}
                        </h2>
                        <p className="text-sm text-[#A9A6B3]">
                          {sub.artist} · <span className="font-mono-num">{sub.releaseYear}</span> ·{' '}
                          {sub.label} · {displayRuntime}m ·{' '}
                          <span className="font-mono-num">{displayTracks.length} tracks</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {(enriched?.provider || (sub.externalSource && sub.externalSource !== 'community')) && (
                          <span className="rounded-full border border-[#38E08D]/40 bg-[#38E08D]/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#38E08D]">
                            {enriched?.provider || sub.externalSource}
                          </span>
                        )}
                        <span className="font-mono-num rounded-full bg-[#0A0A0E] px-2.5 py-1 text-xs uppercase text-[#FF3D5A]">
                          {sub.status}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {sub.genres.map((g) => (
                        <span
                          key={g}
                          className="rounded-full bg-[#0A0A0E] px-2.5 py-0.5 text-xs text-[#F5F3EE]"
                        >
                          {g}
                        </span>
                      ))}
                    </div>

                    <p className="text-sm text-[#A9A6B3]">{sub.description}</p>
                    {sub.submissionNotes && (
                      <p className="text-xs italic text-[#8D8A9B]">
                        Submitter note (@{sub.submittedBy?.username}): “{sub.submissionNotes}”
                      </p>
                    )}

                    {sub.status === 'pending' ? (
                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        <input
                          type="text"
                          value={notesById[sub._id] ?? ''}
                          onChange={(e) =>
                            setNotesById((prev) => ({
                              ...prev,
                              [sub._id]: e.target.value,
                            }))
                          }
                          placeholder="Moderator note (required for rejection)"
                          className="min-w-60 flex-1 rounded-full border border-[#2F2F42] bg-[#0A0A0E] px-4 py-1.5 text-xs text-[#F5F3EE] placeholder:text-[#8D8A9B] focus:border-[#FF3D5A] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={verifyingId === sub._id}
                          onClick={() => handleVerifyExternal(sub)}
                          className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[#38E08D]/40 bg-[#38E08D]/10 px-3.5 py-1.5 text-xs font-semibold text-[#38E08D] hover:bg-[#38E08D]/20 disabled:opacity-50"
                        >
                          {verifyingId === sub._id ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : null}
                          Verify Release Details
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApprove(sub._id)}
                          className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-full bg-[#38E08D] px-4 py-1.5 text-xs font-bold text-[#0A0A0E] hover:bg-[#49EB9B]"
                        >
                          <Check size={14} /> Approve &amp; Publish
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReject(sub._id)}
                          className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-[#FF3D5A]/50 bg-[#FF3D5A]/10 px-4 py-1.5 text-xs font-semibold text-[#FF3D5A] hover:bg-[#FF3D5A]/20"
                        >
                          <X size={14} /> Reject
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3 pt-1 text-xs text-[#A9A6B3]">
                        <span>Note: {sub.reviewerNote}</span>
                        {sub.createdAlbumId && (
                          <Link
                            to={`/albums/${sub.createdAlbumId.slug}`}
                            className="font-semibold text-[#FF3D5A] hover:underline"
                          >
                            Open Live Album →
                          </Link>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#242433] bg-[#14141C]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#242433] bg-[#0A0A0E] text-xs font-semibold text-[#8D8A9B]">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Reviews</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242433]">
              {usersList.map((u) => (
                <tr key={u._id} className="hover:bg-[#1C1C28]/70">
                  <td className="px-4 py-3">
                    <Link
                      to={`/u/${u.username}`}
                      className="font-semibold text-[#F5F3EE] hover:text-[#FF3D5A]"
                    >
                      {u.displayName}
                    </Link>
                    <p className="font-mono-num text-xs text-[#8D8A9B]">@{u.username}</p>
                  </td>
                  <td className="font-mono-num px-4 py-3 text-xs text-[#A9A6B3]">
                    {u.reviewsCount ?? 0}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                        u.role === 'moderator'
                          ? 'bg-[#38E08D]/20 text-[#38E08D]'
                          : 'bg-[#242433] text-[#A9A6B3]'
                      }`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <select
                      value={u.role}
                      disabled={u._id === user._id}
                      onChange={(e) =>
                        handleRoleChange(u._id, e.target.value as UserRole)
                      }
                      className="rounded-full border border-[#2F2F42] bg-[#0A0A0E] px-3 py-1 text-xs text-[#F5F3EE] disabled:opacity-50"
                    >
                      <option value="user">user</option>
                      <option value="moderator">moderator</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
