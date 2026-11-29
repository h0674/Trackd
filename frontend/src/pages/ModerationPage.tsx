import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Loader2, ShieldAlert, Sparkles, Users, X } from 'lucide-react';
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
    critic: number;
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
  const [pubDrafts, setPubDrafts] = useState<Record<string, string>>({});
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
      const pubs: Record<string, string> = {};
      usersRes.items.forEach((u) => {
        if (u.criticPublication) pubs[u._id] = u.criticPublication;
      });
      setPubDrafts(pubs);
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
        body: JSON.stringify({
          role: nextRole,
          criticPublication:
            nextRole === 'critic'
              ? pubDrafts[targetId] || 'Independent Critic'
              : undefined,
        }),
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
        <ShieldAlert size={34} className="mx-auto text-[#E05252]" />
        <h1 className="font-display mt-3 text-2xl font-bold text-[#F3EFE6]">
          Moderator Access Required
        </h1>
        <p className="mt-2 text-sm text-[#A6A096]">
          Sign in with a Catalog Moderator account (e.g. demo user <code className="font-mono-num text-[#E5A93C]">@admin</code>) to review submissions and manage critic verification.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#2A2A34] pb-5 md:flex-row md:items-end">
        <div>
          <h1 className="font-display flex items-center gap-2.5 text-3xl font-bold text-[#F3EFE6]">
            <ShieldAlert size={26} className="text-[#E5A93C]" />
            Catalog Moderation Control Room
          </h1>
          <p className="mt-1 text-sm text-[#A6A096]">
            Review community album requests, verify external metadata, and manage publication critics
          </p>
        </div>

        {stats && (
          <div className="flex flex-wrap items-center gap-4 rounded-md border border-[#2A2A34] bg-[#16161B] px-4 py-2.5 text-xs">
            <div>
              <span className="text-[#767169]">Pending Queue: </span>
              <strong className="font-mono-num text-[#E5A93C]">{stats.pendingCount}</strong>
            </div>
            <div>
              <span className="text-[#767169]">Live Catalog: </span>
              <strong className="font-mono-num text-[#34C77B]">{stats.totalAlbums}</strong>
            </div>
            <div>
              <span className="text-[#767169]">Verified Critics: </span>
              <strong className="font-mono-num text-[#F3EFE6]">{stats.usersByRole.critic}</strong>
            </div>
          </div>
        )}
      </div>

      {/* Top Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-md border border-[#2A2A34] bg-[#16161B] p-1 text-sm">
          <button
            type="button"
            onClick={() => setTab('queue')}
            className={`cursor-pointer rounded px-4 py-1.5 font-medium ${
              tab === 'queue'
                ? 'bg-[#E5A93C] font-semibold text-[#0E0E11]'
                : 'text-[#A6A096]'
            }`}
          >
            Approval Queue ({stats?.pendingCount ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded px-4 py-1.5 font-medium ${
              tab === 'users'
                ? 'bg-[#E5A93C] font-semibold text-[#0E0E11]'
                : 'text-[#A6A096]'
            }`}
          >
            <Users size={15} /> User &amp; Critic Roles ({usersList.length})
          </button>
        </div>

        {tab === 'queue' && (
          <div className="inline-flex rounded border border-[#2A2A34] bg-[#16161B] p-0.5 text-xs">
            {(['pending', 'approved', 'rejected', 'all'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`cursor-pointer rounded px-2.5 py-1 capitalize ${
                  statusFilter === s
                    ? 'bg-[#1F1F26] font-semibold text-[#F3EFE6]'
                    : 'text-[#A6A096]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-lg border border-[#2A2A34] bg-[#16161B]" />
      ) : tab === 'queue' ? (
        queue.length === 0 ? (
          <div className="rounded-lg border border-[#2A2A34] bg-[#16161B] p-10 text-center text-sm text-[#A6A096]">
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
                  className="flex flex-col gap-5 rounded-lg border border-[#2A2A34] bg-[#16161B] p-5 md:flex-row"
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
                        <h2 className="font-display text-xl font-bold text-[#F3EFE6]">
                          {sub.title}
                        </h2>
                        <p className="text-sm text-[#A6A096]">
                          {sub.artist} · <span className="font-mono-num">{sub.releaseYear}</span> ·{' '}
                          {sub.label} · {displayRuntime}m ·{' '}
                          <span className="font-mono-num">{displayTracks.length} tracks</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {(enriched?.provider || (sub.externalSource && sub.externalSource !== 'community')) && (
                          <span className="rounded border border-[#34C77B]/40 bg-[#34C77B]/10 px-2 py-0.5 text-[11px] font-semibold uppercase text-[#34C77B]">
                            {enriched?.provider || sub.externalSource}
                          </span>
                        )}
                        <span className="font-mono-num rounded border border-[#2A2A34] bg-[#0E0E11] px-2.5 py-1 text-xs uppercase text-[#E5A93C]">
                          {sub.status}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {sub.genres.map((g) => (
                        <span
                          key={g}
                          className="rounded border border-[#2A2A34] bg-[#0E0E11] px-2 py-0.5 text-xs text-[#F3EFE6]"
                        >
                          {g}
                        </span>
                      ))}
                    </div>

                    <p className="text-sm text-[#A6A096]">{sub.description}</p>
                    {sub.submissionNotes && (
                      <p className="text-xs italic text-[#767169]">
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
                          className="min-w-60 flex-1 rounded-md border border-[#2A2A34] bg-[#0E0E11] px-3 py-1.5 text-xs text-[#F3EFE6]"
                        />
                        <button
                          type="button"
                          disabled={verifyingId === sub._id}
                          onClick={() => handleVerifyExternal(sub)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#34C77B]/40 bg-[#34C77B]/10 px-3 py-1.5 text-xs font-semibold text-[#34C77B] hover:bg-[#34C77B]/20 disabled:opacity-50"
                        >
                          {verifyingId === sub._id ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Sparkles size={13} />
                          )}
                          Verify / Autofill Metadata
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApprove(sub._id)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-[#34C77B] px-3.5 py-1.5 text-xs font-semibold text-[#0E0E11] hover:bg-[#3FD688]"
                        >
                          <Check size={14} /> Approve &amp; Publish
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReject(sub._id)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#E05252]/50 bg-[#E05252]/10 px-3.5 py-1.5 text-xs font-semibold text-[#E05252] hover:bg-[#E05252]/20"
                        >
                          <X size={14} /> Reject
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3 pt-1 text-xs text-[#A6A096]">
                        <span>Note: {sub.reviewerNote}</span>
                        {sub.createdAlbumId && (
                          <Link
                            to={`/albums/${sub.createdAlbumId.slug}`}
                            className="font-medium text-[#E5A93C] hover:underline"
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
        <div className="overflow-x-auto rounded-lg border border-[#2A2A34] bg-[#16161B]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#2A2A34] bg-[#0E0E11] text-xs uppercase text-[#767169]">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Reviews</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Critic Publication</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A2A34]">
              {usersList.map((u) => (
                <tr key={u._id} className="hover:bg-[#1F1F26]/50">
                  <td className="px-4 py-3">
                    <Link
                      to={`/u/${u.username}`}
                      className="font-semibold text-[#F3EFE6] hover:text-[#E5A93C]"
                    >
                      {u.displayName}
                    </Link>
                    <p className="font-mono-num text-xs text-[#767169]">@{u.username}</p>
                  </td>
                  <td className="font-mono-num px-4 py-3 text-xs text-[#A6A096]">
                    {u.reviewsCount ?? 0}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-semibold uppercase ${
                        u.role === 'critic'
                          ? 'bg-[#E5A93C]/20 text-[#E5A93C]'
                          : u.role === 'moderator'
                          ? 'bg-[#34C77B]/20 text-[#34C77B]'
                          : 'bg-[#2A2A34] text-[#A6A096]'
                      }`}
                    >
                      {u.role === 'critic' && <Sparkles size={11} />}
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="text"
                      value={pubDrafts[u._id] ?? ''}
                      onChange={(e) =>
                        setPubDrafts((prev) => ({
                          ...prev,
                          [u._id]: e.target.value,
                        }))
                      }
                      placeholder="Publication (for critics)"
                      className="w-48 rounded border border-[#2A2A34] bg-[#0E0E11] px-2.5 py-1 text-xs text-[#F3EFE6]"
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <select
                      value={u.role}
                      disabled={u._id === user._id}
                      onChange={(e) =>
                        handleRoleChange(u._id, e.target.value as UserRole)
                      }
                      className="rounded border border-[#2A2A34] bg-[#0E0E11] px-2.5 py-1 text-xs text-[#F3EFE6] disabled:opacity-50"
                    >
                      <option value="user">user</option>
                      <option value="critic">critic</option>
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
