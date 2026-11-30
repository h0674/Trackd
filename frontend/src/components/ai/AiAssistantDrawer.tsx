import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Database,
  Filter,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import type {
  AiChatResponse,
  AiCitedAlbum,
  AnalyticsFilterParams,
} from '../../types';
import { AlbumArtwork } from '../album/AlbumArtwork';

interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citedAlbums?: AiCitedAlbum[];
  mode?: AiChatResponse['mode'];
  model?: string;
  filterLabel?: string | null;
}

const DEFAULT_PROMPTS = [
  'What should I listen to next based on my ratings?',
  'Am I a harsh or generous rater compared to the community?',
  'Who has the closest Taste-Match to me?',
];

function renderFormattedLine(line: string) {
  const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#F5F3EE]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return (
        <em key={idx} className="italic text-[#D8D5E2]">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedReply({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 text-[13px] leading-relaxed text-[#D8D5E2]">
      {lines.map((raw, i) => {
        const line = raw.trim();
        if (!line) return <div key={i} className="h-1" />;
        if (
          line.startsWith('- ') ||
          line.startsWith('• ') ||
          /^\*\s+/.test(line)
        ) {
          return (
            <div key={i} className="flex gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF3D5A]" />
              <p className="flex-1">
                {renderFormattedLine(line.replace(/^(-|•|\*)\s+/, ''))}
              </p>
            </div>
          );
        }
        return <p key={i}>{renderFormattedLine(line)}</p>;
      })}
    </div>
  );
}

interface AiAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  onOpen: () => void;
  activeFilters: AnalyticsFilterParams | null;
  activeFilterLabel: string | null;
  onClearFilters: () => void;
  pendingPrompt: string | null;
  onConsumePendingPrompt: () => void;
}

export function AiAssistantDrawer({
  open,
  onClose,
  onOpen,
  activeFilters,
  activeFilterLabel,
  onClearFilters,
  pendingPrompt,
  onConsumePendingPrompt,
}: AiAssistantDrawerProps) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [suggestedPrompts, setSuggestedPrompts] =
    useState<string[]>(DEFAULT_PROMPTS);
  const [engineBadge, setEngineBadge] = useState<string>('Data-Grounded AI');
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!user) {
      setMessages([]);
      setSuggestedPrompts(DEFAULT_PROMPTS);
    }
  }, [user]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 120);
      if (user) {
        apiFetch<{
          provider: 'gemini' | 'openai' | 'local-engine';
          model: string;
          llmConfigured: boolean;
        }>('/api/ai/status')
          .then((status) => {
            setEngineBadge(
              status.provider === 'gemini'
                ? `Gemini (${status.model})`
                : status.provider === 'openai'
                ? `LLM (${status.model})`
                : 'Trackd AI Engine'
            );
          })
          .catch(() => {
            // Keep existing badge if status check fails
          });
      }
    }
  }, [open, user]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending, open]);

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || sending || !user) return;

    const userMsg: ChatMessageItem = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      filterLabel: activeFilterLabel,
    };

    const historyPayload = messages.slice(-8).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await apiFetch<AiChatResponse>('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: trimmed,
          history: historyPayload,
          filters: activeFilters ?? undefined,
        }),
      });

      setEngineBadge(
        res.mode === 'gemini'
          ? `Gemini (${res.model})`
          : res.mode === 'openai'
          ? `LLM (${res.model})`
          : 'Trackd AI Engine'
      );
      if (res.suggestedPrompts?.length) {
        setSuggestedPrompts(res.suggestedPrompts);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          citedAlbums: res.citedAlbums,
          mode: res.mode,
          model: res.model,
          filterLabel: res.activeFilterLabel,
        },
      ]);
    } catch (err: any) {
      toast.error(err?.message || 'Trackd AI could not answer right now');
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (open && pendingPrompt && !sending && user) {
      const promptToRun = pendingPrompt;
      onConsumePendingPrompt();
      void sendPrompt(promptToRun);
    }
  }, [open, pendingPrompt, sending, user]);

  if (!user) return null;

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={onOpen}
          aria-label="Open Trackd AI Assistant"
          className="fixed bottom-5 right-5 z-40 inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#FF3D5A]/50 bg-[#14141C] px-4 py-2.5 text-sm font-semibold text-[#F5F3EE] shadow-xl shadow-black/50 transition hover:scale-[1.02] hover:border-[#FF3D5A] hover:bg-[#1C1C28]"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FF3D5A] text-white">
            <Sparkles size={13} />
          </span>
          <span>Trackd AI</span>
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[2px]">
          <div
            className="flex-1"
            onClick={onClose}
            aria-hidden="true"
          />

          <aside
            role="dialog"
            aria-label="Trackd AI Music Assistant"
            className="flex h-full w-full max-w-md flex-col border-l border-[#242433] bg-[#0E0E14] shadow-2xl"
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-[#242433] bg-[#14141C] px-4 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FF3D5A]/15 text-[#FF3D5A]">
                  <Sparkles size={16} />
                </span>
                <div>
                  <h2 className="font-display text-sm font-bold text-[#F5F3EE]">
                    Trackd AI Assistant
                  </h2>
                  <p className="flex items-center gap-1.5 text-[11px] text-[#8D8A9B]">
                    <Database size={10} className="text-[#38E08D]" />
                    <span>{engineBadge} · Live MongoDB Context</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMessages([])}
                    title="Clear conversation"
                    className="cursor-pointer rounded-lg border border-[#242433] p-1.5 text-[#8D8A9B] hover:border-[#3A3A52] hover:text-[#F5F3EE]"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Trackd AI"
                  className="cursor-pointer rounded-lg border border-[#242433] p-1.5 text-[#8D8A9B] hover:border-[#FF3D5A]/60 hover:text-[#FF3D5A]"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            {/* Active Filter Context Banner */}
            {activeFilterLabel && (
              <div className="flex items-center justify-between gap-2 border-b border-[#242433] bg-[#38E08D]/10 px-4 py-2 text-xs text-[#38E08D]">
                <div className="flex min-w-0 items-center gap-1.5">
                  <Filter size={12} className="shrink-0" />
                  <span className="truncate font-medium">
                    Active Filter: {activeFilterLabel}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="shrink-0 cursor-pointer rounded px-1.5 py-0.5 text-[11px] text-[#A9A6B3] hover:bg-[#242433] hover:text-[#F5F3EE]"
                >
                  Clear
                </button>
              </div>
            )}

            {/* Chat Feed */}
            <div
              ref={scrollRef}
              className="flex-1 space-y-4 overflow-y-auto px-4 py-4"
            >
              {messages.length === 0 ? (
                <div className="space-y-4 rounded-2xl border border-[#242433] bg-[#14141C] p-4">
                  <div className="space-y-1.5">
                    <p className="font-display text-sm font-bold text-[#F5F3EE]">
                      Hey {user.displayName}, ask me anything about your Trackd data
                    </p>
                    <p className="text-xs leading-relaxed text-[#A9A6B3]">
                      I analyze your live ratings, reviews, Top 4, curated lists,
                      Taste-Match %, and active Charts filters to give grounded
                      insights and next-listen recommendations.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8D8A9B]">
                      Try asking
                    </p>
                    {suggestedPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendPrompt(prompt)}
                        className="block w-full cursor-pointer rounded-xl border border-[#242433] bg-[#0A0A0E] px-3 py-2 text-left text-xs text-[#D8D5E2] transition hover:border-[#FF3D5A]/60 hover:text-[#F5F3EE]"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 ${
                        msg.role === 'user'
                          ? 'bg-[#FF3D5A] text-white'
                          : 'border border-[#242433] bg-[#14141C] text-[#F5F3EE]'
                      }`}
                    >
                      {msg.role === 'user' ? (
                        <p className="text-[13px] leading-relaxed">{msg.content}</p>
                      ) : (
                        <>
                          <FormattedReply text={msg.content} />
                          {msg.mode && (
                            <p
                              className={`mt-2 text-[10px] ${
                                msg.mode === 'gemini' || msg.mode === 'openai'
                                  ? 'text-[#38E08D]'
                                  : 'text-[#8D8A9B]'
                              }`}
                            >
                              {msg.mode === 'gemini'
                                ? `Gemini · ${msg.model}`
                                : msg.mode === 'openai'
                                ? `LLM · ${msg.model}`
                                : 'Trackd Local Engine'}
                            </p>
                          )}
                        </>
                      )}
                    </div>

                    {msg.role === 'assistant' &&
                      msg.citedAlbums &&
                      msg.citedAlbums.length > 0 && (
                        <div className="mt-2 w-full space-y-1.5">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8D8A9B]">
                            Grounded Catalog Releases
                          </p>
                          <div className="grid grid-cols-1 gap-1.5">
                            {msg.citedAlbums.map((album) => (
                              <Link
                                key={album.slug}
                                to={`/albums/${album.slug}`}
                                onClick={onClose}
                                className="flex items-center gap-2.5 rounded-xl border border-[#242433] bg-[#14141C] p-2 transition hover:border-[#FF3D5A]/60 hover:bg-[#1C1C28]"
                              >
                                <AlbumArtwork
                                  title={album.title}
                                  artist={album.artist}
                                  releaseYear={album.releaseYear}
                                  coverArt={album.coverArt}
                                  coverImageUrl={album.coverImageUrl}
                                  compact
                                  className="h-10 w-10 shrink-0 rounded-md"
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-xs font-bold text-[#F5F3EE]">
                                    {album.title}
                                  </p>
                                  <p className="truncate text-[11px] text-[#A9A6B3]">
                                    {album.artist} · {album.releaseYear}
                                  </p>
                                  {album.reason && (
                                    <p className="truncate text-[10px] text-[#38E08D]">
                                      {album.reason}
                                    </p>
                                  )}
                                </div>
                                {album.avgStars !== null && (
                                  <span className="font-mono-num shrink-0 rounded-md bg-[#0A0A0E] px-2 py-0.5 text-[11px] font-bold text-[#38E08D]">
                                    {album.avgStars.toFixed(1)}★
                                  </span>
                                )}
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}
                  </div>
                ))
              )}

              {sending && (
                <div className="flex items-center gap-2 rounded-2xl border border-[#242433] bg-[#14141C] px-3.5 py-2.5 text-xs text-[#A9A6B3]">
                  <Loader2 size={14} className="animate-spin text-[#FF3D5A]" />
                  <span>Querying Trackd database &amp; generating insight...</span>
                </div>
              )}
            </div>

            {/* Quick Follow-Up Chips when chat is active */}
            {messages.length > 0 && !sending && (
              <div className="flex gap-1.5 overflow-x-auto border-t border-[#242433]/70 bg-[#121219] px-3 py-2">
                {suggestedPrompts.slice(0, 2).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => void sendPrompt(p)}
                    className="shrink-0 cursor-pointer rounded-full border border-[#242433] bg-[#0A0A0E] px-2.5 py-1 text-[11px] text-[#A9A6B3] hover:border-[#FF3D5A]/60 hover:text-[#F5F3EE]"
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}

            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendPrompt(input);
              }}
              className="flex items-center gap-2 border-t border-[#242433] bg-[#14141C] p-3"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={sending}
                placeholder="Ask about recommendations, taste stats, or charts..."
                className="flex-1 rounded-full border border-[#2F2F42] bg-[#0A0A0E] px-3.5 py-2 text-xs text-[#F5F3EE] placeholder:text-[#8D8A9B] focus:border-[#FF3D5A] focus:outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send message"
                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#FF3D5A] text-white transition hover:bg-[#FF556E] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send size={14} />
              </button>
            </form>
          </aside>
        </div>
      )}
    </>
  );
}
