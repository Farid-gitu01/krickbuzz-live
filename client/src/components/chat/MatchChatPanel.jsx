import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Lock,
  MessageCircle,
  RefreshCw,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { fetchMatchChatHistory, sendMatchChatMessage } from '../../services/chatService.js';
import { Badge, Button, Card, ErrorState, SectionHeader, Skeleton } from '../ui/index.js';

const MAX_CHAT_LENGTH = 300;
const INITIAL_CHAT_LIMIT = 40;

function mergeUniqueChronological(existing, incoming) {
  const byId = new Map();
  for (const msg of existing) {
    if (msg?.id) {
      byId.set(msg.id, msg);
    }
  }
  for (const msg of incoming) {
    if (msg?.id) {
      byId.set(msg.id, msg);
    }
  }
  return Array.from(byId.values()).sort((a, b) => {
    const timeDiff = new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
    if (timeDiff !== 0) {
      return timeDiff;
    }
    return String(a.id).localeCompare(String(b.id));
  });
}

function formatMessageTime(isoDate) {
  if (!isoDate) return '';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function MatchChatPanel({ matchId, lastChatEvent = null, wsStatus = 'offline' }) {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const isFan = isAuthenticated && user?.role === 'fan';

  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);
  const [moderationConfigured, setModerationConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendFeedback, setSendFeedback] = useState(null);

  const sendingRef = useRef(false);
  const listContainerRef = useRef(null);
  const prevWsStatusRef = useRef(wsStatus);
  const feedbackTimerRef = useRef(null);

  const scrollToBottom = useCallback(() => {
    const el = listContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  const loadLatestHistory = useCallback(
    async ({ mergeOnly = false } = {}) => {
      if (!matchId) return;
      if (!mergeOnly) {
        setLoading(true);
        setLoadError('');
      }
      try {
        const res = await fetchMatchChatHistory(matchId, { limit: INITIAL_CHAT_LIMIT });
        const fetched = res.messages || [];
        setModerationConfigured(Boolean(res.moderationConfigured));
        if (mergeOnly) {
          setMessages((prev) => mergeUniqueChronological(prev, fetched));
        } else {
          setMessages(fetched);
          setHasMore(Boolean(res.pagination?.hasMore));
          setNextCursor(res.pagination?.nextCursor || null);
          window.requestAnimationFrame(scrollToBottom);
        }
      } catch (err) {
        if (!mergeOnly) {
          setLoadError(err?.message || 'Unable to load fan chat history.');
        }
      } finally {
        if (!mergeOnly) {
          setLoading(false);
        }
      }
    },
    [matchId, scrollToBottom]
  );

  useEffect(() => {
    setMessages([]);
    setHasMore(false);
    setNextCursor(null);
    setSendFeedback(null);
    setDraft('');
    loadLatestHistory({ mergeOnly: false });
  }, [matchId, loadLatestHistory]);

  // Reconcile missed chat messages cleanly after WebSocket reconnection.
  useEffect(() => {
    const prev = prevWsStatusRef.current;
    prevWsStatusRef.current = wsStatus;
    if (
      (prev === 'reconnecting' || prev === 'error' || prev === 'offline') &&
      (wsStatus === 'connected' || wsStatus === 'replaying')
    ) {
      loadLatestHistory({ mergeOnly: true });
    }
  }, [wsStatus, loadLatestHistory]);

  // Append incoming WebSocket chat events with strict ID deduplication.
  useEffect(() => {
    if (!lastChatEvent || lastChatEvent.matchId !== matchId || !lastChatEvent.message?.id) {
      return;
    }

    const el = listContainerRef.current;
    const isNearBottom = !el || el.scrollHeight - el.scrollTop - el.clientHeight < 90;

    setMessages((prev) => mergeUniqueChronological(prev, [lastChatEvent.message]));
    if (isNearBottom) {
      window.requestAnimationFrame(scrollToBottom);
    }
  }, [lastChatEvent, matchId, scrollToBottom]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const handleLoadOlder = async () => {
    if (!matchId || loadingOlder || !hasMore || !nextCursor) {
      return;
    }
    const el = listContainerRef.current;
    const prevScrollHeight = el ? el.scrollHeight : 0;

    setLoadingOlder(true);
    try {
      const res = await fetchMatchChatHistory(matchId, {
        limit: INITIAL_CHAT_LIMIT,
        before: nextCursor,
      });
      const older = res.messages || [];
      setMessages((prev) => mergeUniqueChronological(older, prev));
      setHasMore(Boolean(res.pagination?.hasMore));
      setNextCursor(res.pagination?.nextCursor || null);

      window.requestAnimationFrame(() => {
        if (el) {
          const addedHeight = el.scrollHeight - prevScrollHeight;
          el.scrollTop = addedHeight;
        }
      });
    } catch (err) {
      setSendFeedback({
        type: 'error',
        message: err?.message || 'Could not load older chat messages.',
      });
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!isFan || sendingRef.current) {
      return;
    }

    const trimmed = draft.trim();
    if (!trimmed) {
      setSendFeedback({
        type: 'error',
        message: 'Please enter a message before sending.',
      });
      return;
    }

    if (trimmed.length > MAX_CHAT_LENGTH) {
      setSendFeedback({
        type: 'error',
        message: `Messages cannot exceed ${MAX_CHAT_LENGTH} characters.`,
      });
      return;
    }

    sendingRef.current = true;
    setSending(true);
    setSendFeedback(null);

    try {
      const res = await sendMatchChatMessage(matchId, trimmed);
      if (res?.chatMessage?.id) {
        setMessages((prev) => mergeUniqueChronological(prev, [res.chatMessage]));
        window.requestAnimationFrame(scrollToBottom);
      }
      setDraft('');
      setSendFeedback({
        type: 'success',
        message: 'Message sent!',
      });
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
      }
      feedbackTimerRef.current = setTimeout(() => {
        setSendFeedback((current) => (current?.type === 'success' ? null : current));
      }, 2500);
    } catch (err) {
      if (err?.status === 429) {
        setSendFeedback({
          type: 'rate_limit',
          message: err.message || 'Slow down — max 5 messages per 10 seconds.',
        });
      } else if (err?.status === 422) {
        setSendFeedback({
          type: 'moderation',
          message: err.message || 'Your message was blocked by chat moderation.',
        });
      } else {
        setSendFeedback({
          type: 'error',
          message: err?.message || 'Network error while sending message. Please try again.',
        });
      }
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  return (
    <Card className="flex flex-col">
      <SectionHeader
        title="Live Fan Chat"
        subtitle={`${messages.length} approved ${messages.length === 1 ? 'message' : 'messages'}`}
        icon={MessageCircle}
        actionSlot={
          <div className="flex items-center gap-1.5">
            {moderationConfigured ? <Badge variant="indigo">AI Guard</Badge> : null}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => loadLatestHistory({ mergeOnly: false })}
              aria-label="Refresh chat history"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        }
      />

      {/* Message History Viewport */}
      <div className="mt-3 flex flex-col">
        {loading ? (
          <div className="space-y-2.5 py-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-5/6" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : loadError ? (
          <ErrorState
            title="Chat Unavailable"
            message={loadError}
            onRetry={() => loadLatestHistory({ mergeOnly: false })}
          />
        ) : (
          <div
            ref={listContainerRef}
            className="h-72 overflow-y-auto rounded-2xl border border-border-subtle bg-pearl/70 p-3 space-y-2.5"
            aria-live="polite"
            aria-label="Fan chat messages"
          >
            {hasMore ? (
              <div className="text-center pb-1">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleLoadOlder}
                  disabled={loadingOlder}
                >
                  {loadingOlder ? 'Loading older messages...' : 'Load Older Messages'}
                </Button>
              </div>
            ) : null}

            {messages.length === 0 ? (
              <div className="flex h-full min-h-44 flex-col items-center justify-center px-4 text-center">
                <MessageCircle className="h-7 w-7 text-silver" aria-hidden="true" />
                <p className="mt-2 text-xs font-semibold text-ink">No fan chat messages yet</p>
                <p className="mt-1 text-[11px] text-ink-muted">
                  Real fan messages for this match will appear here live.
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isOwn = Boolean(user?.id && msg.userId === user.id);
                return (
                  <div
                    key={msg.id}
                    className={`rounded-xl border px-3 py-2 text-xs transition ${
                      isOwn
                        ? 'border-indigo-royal/30 bg-[#F4F2FE]'
                        : 'border-border-subtle bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="truncate font-bold text-ink">{msg.displayName}</span>
                        {isOwn ? <Badge variant="indigo">You</Badge> : null}
                      </div>
                      <span className="shrink-0 text-[10px] text-ink-muted">
                        {formatMessageTime(msg.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 break-words text-[13px] leading-snug text-ink">{msg.text}</p>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Feedback Banner */}
      {sendFeedback ? (
        <div
          role="status"
          className={`mt-3 flex items-start gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
            sendFeedback.type === 'success'
              ? 'border-[#16B879]/30 bg-[#ECFDF5] text-[#117A50]'
              : sendFeedback.type === 'rate_limit'
                ? 'border-soft-gold/50 bg-[#FEF6E2] text-[#8F5B00]'
                : sendFeedback.type === 'moderation'
                  ? 'border-rose-pink/35 bg-[#FDF0F6] text-[#A61C58]'
                  : 'border-wicket/30 bg-[#FEF2F2] text-wicket'
          }`}
        >
          {sendFeedback.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : sendFeedback.type === 'rate_limit' ? (
            <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : sendFeedback.type === 'moderation' ? (
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{sendFeedback.message}</span>
        </div>
      ) : null}

      {/* Composer / Auth Gate */}
      <div className="mt-3">
        {authLoading ? (
          <Skeleton className="h-11 w-full" />
        ) : !isAuthenticated ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-subtle bg-pearl px-3.5 py-2.5">
            <p className="text-xs text-ink-muted">
              Sign in with a fan account to chat live.
            </p>
            <Link
              to="/profile"
              className="inline-flex items-center rounded-full bg-indigo-royal px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-royal/90"
            >
              Sign In
            </Link>
          </div>
        ) : !isFan ? (
          <div className="flex items-start gap-2 rounded-2xl border border-border-subtle bg-pearl px-3.5 py-2.5 text-xs text-ink-muted">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-royal" aria-hidden="true" />
            <span>
              Fan chat is restricted to fan accounts. Your current role ({user?.role}) cannot post messages.
            </span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-1.5">
            <label htmlFor={`chat-input-${matchId}`} className="sr-only">
              Write a live fan chat message
            </label>
            <div className="flex items-center gap-2">
              <input
                id={`chat-input-${matchId}`}
                type="text"
                value={draft}
                maxLength={MAX_CHAT_LENGTH}
                disabled={sending}
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (sendFeedback?.type === 'success') {
                    setSendFeedback(null);
                  }
                }}
                placeholder="Cheer your team (max 300 chars)..."
                className="min-w-0 flex-1 rounded-xl border border-border-subtle bg-white px-3 py-2 text-xs text-ink placeholder:text-ink-muted focus:border-indigo-royal focus:outline-none focus:ring-2 focus:ring-indigo-royal/20 disabled:bg-pearl"
              />
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={sending || !draft.trim()}
                aria-label="Send chat message"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{sending ? 'Sending...' : 'Send'}</span>
              </Button>
            </div>
            <div className="flex items-center justify-between text-[11px] text-ink-muted">
              <span>Limit: 5 messages / 10s</span>
              <span>
                {draft.length}/{MAX_CHAT_LENGTH}
              </span>
            </div>
          </form>
        )}
      </div>
    </Card>
  );
}
