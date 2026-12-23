import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bot,
  Loader2,
  Send,
  Sparkles,
  User,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  SectionHeader,
  Skeleton,
} from '../components/ui/index.js';
import { askMatchQuestion } from '../services/aiService.js';
import { fetchMatches } from '../services/matchService.js';

const MAX_QUESTION_LENGTH = 300;
const MIN_QUESTION_LENGTH = 3;

const EXAMPLE_QUESTIONS = [
  'Who scored the most runs?',
  'How many wickets have fallen?',
  'What is the current run rate?',
  'How many runs did the current batter score?',
  'What happened in the previous over?',
];

export function AskMatchPage() {
  const [searchParams] = useSearchParams();
  const initialMatchParam = searchParams.get('matchId') || '';

  const [matches, setMatches] = useState([]);
  const [selectedMatchId, setSelectedMatchId] = useState(initialMatchParam || 'demo');
  const [matchesLoading, setMatchesLoading] = useState(true);
  const [matchesError, setMatchesError] = useState('');

  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState('');
  const [exchanges, setExchanges] = useState([]);

  const askingRef = useRef(false);

  useEffect(() => {
    let active = true;
    setMatchesLoading(true);
    setMatchesError('');

    fetchMatches({ limit: 20 })
      .then((res) => {
        if (!active) return;
        const list = res.matches || [];
        setMatches(list);
        if (list.length > 0) {
          const preferred =
            list.find((m) => m.id === initialMatchParam) ||
            list.find((m) => m.id === 'demo') ||
            list[0];
          setSelectedMatchId(preferred.id);
        }
      })
      .catch((err) => {
        if (active) {
          setMatchesError(err?.message || 'Unable to load matches.');
        }
      })
      .finally(() => {
        if (active) {
          setMatchesLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [initialMatchParam]);

  const submitQuestion = async (rawQuestion) => {
    if (askingRef.current || !selectedMatchId) {
      return;
    }

    const trimmed = String(rawQuestion || '').trim();
    if (trimmed.length < MIN_QUESTION_LENGTH) {
      setAskError(`Please enter at least ${MIN_QUESTION_LENGTH} characters.`);
      return;
    }
    if (trimmed.length > MAX_QUESTION_LENGTH) {
      setAskError(`Questions cannot exceed ${MAX_QUESTION_LENGTH} characters.`);
      return;
    }

    askingRef.current = true;
    setAsking(true);
    setAskError('');

    try {
      const res = await askMatchQuestion(selectedMatchId, trimmed);
      setExchanges((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${prev.length + 1}`,
          matchId: selectedMatchId,
          question: res.question || trimmed,
          answer: res.answer,
          groundedAtSequence: res.groundedAtSequence,
          askedAt: new Date().toISOString(),
        },
      ]);
      setQuestion('');
    } catch (err) {
      setAskError(
        err?.message || 'Unable to get an answer right now. Please try again shortly.'
      );
    } finally {
      askingRef.current = false;
      setAsking(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    submitQuestion(question);
  };

  const selectedMatch = matches.find((m) => m.id === selectedMatchId) || null;
  const visibleExchanges = exchanges.filter((item) => item.matchId === selectedMatchId);

  return (
    <div className="space-y-5">
      {/* Header & Match Selector */}
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <SectionHeader
            title="Ask the Match"
            subtitle="Ask natural-language questions grounded strictly in live persisted match records"
            icon={Sparkles}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="lavender">Gemini Grounded</Badge>
            {selectedMatchId ? (
              <Link
                to={`/matches/${encodeURIComponent(selectedMatchId)}`}
                className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-pearl px-3 py-1 text-xs font-semibold text-indigo-royal hover:border-indigo-royal/40"
              >
                Open Match Centre
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        </div>

        <div className="mt-4">
          {matchesLoading ? (
            <Skeleton className="h-10 w-full sm:w-80" />
          ) : matchesError ? (
            <ErrorState title="Could Not Load Matches" message={matchesError} />
          ) : matches.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="No Matches Available"
              description="Create or seed a match to ask questions about recorded deliveries and scores."
            />
          ) : (
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <label
                htmlFor="ask-match-select"
                className="text-xs font-semibold text-ink-muted"
              >
                Match Context:
              </label>
              <select
                id="ask-match-select"
                value={selectedMatchId}
                onChange={(e) => {
                  setSelectedMatchId(e.target.value);
                  setAskError('');
                }}
                disabled={asking}
                className="max-w-full min-w-0 rounded-xl border border-border-subtle bg-pearl px-3.5 py-2 text-xs font-semibold text-ink focus:border-indigo-royal focus:bg-white focus:outline-none sm:w-auto"
              >
                {matches.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title} ({m.status.toUpperCase()})
                  </option>
                ))}
              </select>
              {selectedMatch ? (
                <span className="text-xs text-ink-muted">
                  {selectedMatch.teamA?.shortName} vs {selectedMatch.teamB?.shortName}
                </span>
              ) : null}
            </div>
          )}
        </div>
      </Card>

      {/* Question Input & Examples */}
      <Card className="space-y-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Example Questions
          </p>
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_QUESTIONS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={asking || !selectedMatchId || matches.length === 0}
                onClick={() => setQuestion(prompt)}
                className="cursor-pointer rounded-full border border-border-subtle bg-pearl px-3.5 py-1.5 text-xs font-medium text-indigo-royal transition hover:border-indigo-royal/40 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-2">
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row">
            <label htmlFor="ask-match-input" className="sr-only">
              Ask a question about the match
            </label>
            <input
              id="ask-match-input"
              type="text"
              value={question}
              maxLength={MAX_QUESTION_LENGTH}
              disabled={asking || matchesLoading || matches.length === 0}
              onChange={(e) => {
                setQuestion(e.target.value);
                if (askError) setAskError('');
              }}
              placeholder="Ask about top scorers, wickets, run rate, extras, or the previous over..."
              className="h-11 min-w-0 w-full flex-1 rounded-full border border-border-subtle bg-pearl px-4 text-sm text-ink placeholder:text-silver focus:border-indigo-royal focus:bg-white focus:outline-none disabled:opacity-60"
            />
            <Button
              type="submit"
              variant="gradient"
              size="lg"
              disabled={asking || matchesLoading || matches.length === 0 || !question.trim()}
            >
              {asking ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
              {asking ? 'Analyzing Match...' : 'Ask AI'}
            </Button>
          </div>
          <div className="flex items-center justify-between px-1 text-[11px] text-ink-muted">
            <span>Answers use strictly persisted match data — unavailable stats are explicitly flagged.</span>
            <span>
              {question.length}/{MAX_QUESTION_LENGTH}
            </span>
          </div>
        </form>

        {askError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-wicket/30 bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-wicket"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{askError}</span>
          </div>
        ) : null}
      </Card>

      {/* Q&A Conversation Thread */}
      <Card>
        <SectionHeader
          title="Match Answers"
          subtitle={
            visibleExchanges.length > 0
              ? `${visibleExchanges.length} verified ${visibleExchanges.length === 1 ? 'answer' : 'answers'}`
              : 'Your verified Q&A session appears here'
          }
          icon={Bot}
        />

        {asking ? (
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-lavender/35 bg-[#F8F3FF] px-4 py-3 text-xs font-semibold text-indigo-royal">
            <Loader2 className="h-4 w-4 animate-spin text-lavender" aria-hidden="true" />
            <span>Checking persisted match balls, innings totals, and scoreboard with Gemini...</span>
          </div>
        ) : null}

        {visibleExchanges.length === 0 && !asking ? (
          <div className="mt-4 rounded-2xl border border-dashed border-border-subtle bg-pearl/70 px-4 py-10 text-center">
            <Sparkles className="mx-auto h-7 w-7 text-lavender" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-ink">No questions asked yet</p>
            <p className="mt-1 text-xs text-ink-muted">
              Pick an example question above or ask anything about the selected match.
            </p>
          </div>
        ) : (
          <ul className="mt-4 space-y-4">
            {[...visibleExchanges].reverse().map((item) => (
              <li
                key={item.id}
                className="space-y-3 rounded-2xl border border-border-subtle bg-pearl/60 p-4"
              >
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-royal text-white">
                    <User className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                      Your Question
                    </p>
                    <p className="mt-0.5 break-words text-sm font-semibold text-ink">
                      {item.question}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border border-lavender/30 bg-white p-3.5">
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F5E8FF] text-lavender">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-lavender">
                        Grounded AI Answer
                      </span>
                      {Number.isInteger(item.groundedAtSequence) ? (
                        <Badge variant="indigo">Seq #{item.groundedAtSequence}</Badge>
                      ) : null}
                    </div>
                    <p className="mt-1 break-words text-sm leading-relaxed text-ink">
                      {item.answer}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
