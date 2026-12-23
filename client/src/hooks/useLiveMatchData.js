import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchMatchAiCommentary } from '../services/aiService.js';
import { fetchMatchBalls, fetchMatchScore } from '../services/matchService.js';
import { fetchPulseIq, fetchPulseIqExplanation } from '../services/pulseIqService.js';
import { useWebSocket } from './useWebSocket.js';

const BALL_FEED_WINDOW = 40;
const MAX_DISPLAY_BALLS = 120;

export function useLiveMatchData(matchId) {
  const [scoreData, setScoreData] = useState(null);
  const [balls, setBalls] = useState([]);
  const [aiCommentaryBySeq, setAiCommentaryBySeq] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [wsInitialSince, setWsInitialSince] = useState(0);
  const [wsEnabled, setWsEnabled] = useState(false);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [earliestLoadedSeq, setEarliestLoadedSeq] = useState(null);
  const [lastPredictionEvent, setLastPredictionEvent] = useState(null);
  const [lastLeaderboardEvent, setLastLeaderboardEvent] = useState(null);
  const [lastChatEvent, setLastChatEvent] = useState(null);
  const [pulseIqSnapshot, setPulseIqSnapshot] = useState(null);
  const [pulseIqExplanation, setPulseIqExplanation] = useState(null);

  const lastBallSeqRef = useRef(0);
  const lastScoreSeqRef = useRef(0);
  const lastStatusSeqRef = useRef(0);

  const loadInitialData = useCallback(async () => {
    if (!matchId) return;
    setLoading(true);
    setError('');
    setWsEnabled(false);
    setBalls([]);
    setAiCommentaryBySeq({});
    setScoreData(null);
    setPulseIqSnapshot(null);
    setPulseIqExplanation(null);
    setLastChatEvent(null);
    lastBallSeqRef.current = 0;
    lastScoreSeqRef.current = 0;
    lastStatusSeqRef.current = 0;

    try {
      const score = await fetchMatchScore(matchId);
      const lastSeq = score.lastSequence ?? 0;
      const windowSince = Math.max(0, lastSeq - BALL_FEED_WINDOW);

      const [ballsRes, aiCommRes, pulseIqRes, pulseIqExplanationRes] = await Promise.all([
        fetchMatchBalls(matchId, {
          since: windowSince,
          limit: 50,
        }),
        fetchMatchAiCommentary(matchId, {
          since: windowSince,
          limit: 60,
        }).catch(() => null),
        fetchPulseIq(matchId).catch(() => null),
        fetchPulseIqExplanation(matchId).catch(() => null),
      ]);

      const fetchedBalls = ballsRes.balls || [];
      const commentaryMap = {};
      for (const item of aiCommRes?.commentaries || []) {
        const seq = item.seq ?? item.ballSequence;
        if (Number.isInteger(seq) && item.commentary) {
          commentaryMap[seq] = item;
        }
      }
      const highestFetchedSeq =
        fetchedBalls.length > 0 ? fetchedBalls[fetchedBalls.length - 1].seq : lastSeq;
      const initSeq = Math.max(lastSeq, highestFetchedSeq);

      lastBallSeqRef.current = initSeq;
      lastScoreSeqRef.current = initSeq;
      lastStatusSeqRef.current = initSeq;

      setScoreData(score);
      setPulseIqSnapshot(pulseIqRes);
      setPulseIqExplanation(pulseIqExplanationRes);
      setBalls(fetchedBalls);
      setAiCommentaryBySeq(commentaryMap);
      setEarliestLoadedSeq(fetchedBalls.length > 0 ? fetchedBalls[0].seq : null);
      setWsInitialSince(initSeq);
      setWsEnabled(score.status !== 'completed');
    } catch (err) {
      setError(err?.message || 'Unable to load match centre data.');
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const handleWsEvent = useCallback(
    (event) => {
      if (!event || !event.type) return;

      if (event.type === 'ball') {
        const seq = Number(event.seq);
        if (!Number.isInteger(seq) || seq <= lastBallSeqRef.current) {
          return;
        }
        lastBallSeqRef.current = seq;

        setBalls((prev) => {
          if (prev.some((b) => (b.seq ?? b.sequence) === seq)) {
            return prev;
          }
          const next = [...prev, event];
          return next.length > MAX_DISPLAY_BALLS ? next.slice(next.length - MAX_DISPLAY_BALLS) : next;
        });

        setScoreData((prev) => {
          if (!prev) return prev;
          const nextInnings = (prev.innings || []).map((inn) =>
            inn.inningsNumber === event.inningsNumber
              ? {
                  ...inn,
                  currentStriker: event.batterName || inn.currentStriker,
                  currentNonStriker: event.nonStrikerName || inn.currentNonStriker,
                  currentBowler: event.bowlerName || inn.currentBowler,
                }
              : inn
          );
          const nextCurrentScore =
            prev.currentScore && prev.currentScore.inningsNumber === event.inningsNumber
              ? {
                  ...prev.currentScore,
                  currentStriker: event.batterName || prev.currentScore.currentStriker,
                  currentNonStriker: event.nonStrikerName || prev.currentScore.currentNonStriker,
                  currentBowler: event.bowlerName || prev.currentScore.currentBowler,
                }
              : prev.currentScore;

          return {
            ...prev,
            lastSequence: Math.max(prev.lastSequence ?? 0, seq),
            currentScore: nextCurrentScore,
            innings: nextInnings,
          };
        });
        return;
      }

      if (event.type === 'score') {
        const seq = Number(event.seq);
        if (Number.isInteger(seq) && seq < lastScoreSeqRef.current) {
          return;
        }
        if (Number.isInteger(seq)) {
          lastScoreSeqRef.current = seq;
        }

        setScoreData((prev) => {
          if (!prev) return prev;
          const existingList = prev.innings || [];
          const hasInnings = existingList.some((i) => i.inningsNumber === event.inningsNumber);
          const updatedScoreEntry = {
            ...(existingList.find((i) => i.inningsNumber === event.inningsNumber) || {}),
            ...event,
          };
          const nextInnings = hasInnings
            ? existingList.map((i) =>
                i.inningsNumber === event.inningsNumber ? updatedScoreEntry : i
              )
            : [...existingList, updatedScoreEntry].sort((a, b) => a.inningsNumber - b.inningsNumber);

          return {
            ...prev,
            status: prev.status === 'upcoming' ? 'live' : prev.status,
            currentInnings: event.inningsNumber ?? prev.currentInnings,
            lastSequence: Number.isInteger(seq) ? Math.max(prev.lastSequence ?? 0, seq) : prev.lastSequence,
            currentScore: updatedScoreEntry,
            innings: nextInnings,
          };
        });
        return;
      }

      if (event.type === 'match_status') {
        const seq = Number(event.seq);
        if (Number.isInteger(seq) && seq < lastStatusSeqRef.current) {
          return;
        }
        if (Number.isInteger(seq)) {
          lastStatusSeqRef.current = seq;
        }

        setScoreData((prev) =>
          prev
            ? {
                ...prev,
                status: event.status ?? prev.status,
                currentInnings: event.currentInnings ?? prev.currentInnings,
                resultSummary: event.resultSummary ?? prev.resultSummary,
              }
            : prev
        );

        // Refresh full match score cleanly on innings transition or completion.
        if (event.transitionedInnings || event.completed) {
          fetchMatchScore(matchId)
            .then((fresh) => {
              setScoreData(fresh);
              if (fresh.status === 'completed') {
                setWsEnabled(false);
              }
            })
            .catch(() => {});
        }
        return;
      }

      if (
        event.type === 'prediction_window_open' ||
        event.type === 'prediction_locked' ||
        event.type === 'prediction_settled'
      ) {
        setLastPredictionEvent({ ...event, receivedAt: Date.now() });
        return;
      }

      if (event.type === 'leaderboard_updated') {
        setLastLeaderboardEvent({ ...event, receivedAt: Date.now() });
        return;
      }

      if (event.type === 'chat') {
        setLastChatEvent({ ...event, receivedAt: Date.now() });
        return;
      }

      if (event.type === 'pulseiq_update') {
        setPulseIqSnapshot(event.snapshot || null);
        return;
      }

      if (event.type === 'ai_commentary') {
        const seq = Number(event.seq ?? event.aiCommentary?.ballSequence);
        const entry = event.aiCommentary || {
          id: event.ballId || `seq-${seq}`,
          seq,
          ballSequence: seq,
          commentary: event.commentary,
          model: event.model,
        };
        if (!Number.isInteger(seq) || !entry?.commentary) {
          return;
        }
        setAiCommentaryBySeq((prev) => {
          if (prev[seq]?.id && entry.id && prev[seq].id === entry.id) {
            return prev;
          }
          return {
            ...prev,
            [seq]: entry,
          };
        });
      }
    },
    [matchId]
  );

  const { status: wsStatus, lastSeq: wsLastSeq } = useWebSocket({
    matchId,
    initialSince: wsInitialSince,
    enabled: wsEnabled,
    onEvent: handleWsEvent,
  });

  const loadEarlierBalls = useCallback(async () => {
    if (!matchId || loadingEarlier || !earliestLoadedSeq || earliestLoadedSeq <= 1) {
      return;
    }
    setLoadingEarlier(true);
    try {
      const since = Math.max(0, earliestLoadedSeq - 26);
      const [res, aiCommRes] = await Promise.all([
        fetchMatchBalls(matchId, { since, limit: 25 }),
        fetchMatchAiCommentary(matchId, { since, limit: 25 }).catch(() => null),
      ]);
      const older = (res.balls || []).filter((b) => (b.seq ?? b.sequence) < earliestLoadedSeq);
      if (aiCommRes?.commentaries?.length) {
        setAiCommentaryBySeq((prev) => {
          const next = { ...prev };
          for (const item of aiCommRes.commentaries) {
            const seq = item.seq ?? item.ballSequence;
            if (Number.isInteger(seq) && item.commentary && !next[seq]) {
              next[seq] = item;
            }
          }
          return next;
        });
      }
      if (older.length > 0) {
        setBalls((prev) => {
          const existingSeqs = new Set(prev.map((p) => p.seq ?? p.sequence));
          const uniqueOlder = older.filter((b) => !existingSeqs.has(b.seq ?? b.sequence));
          return [...uniqueOlder, ...prev];
        });
        setEarliestLoadedSeq(older[0].seq ?? older[0].sequence);
      }
    } catch {
      // Ignore transient load-earlier error cleanly
    } finally {
      setLoadingEarlier(false);
    }
  }, [matchId, loadingEarlier, earliestLoadedSeq]);

  return {
    scoreData,
    balls,
    aiCommentaryBySeq,
    loading,
    error,
    wsStatus,
    wsLastSeq: Math.max(wsLastSeq, lastBallSeqRef.current),
    canLoadEarlier: Boolean(earliestLoadedSeq && earliestLoadedSeq > 1),
    loadingEarlier,
    loadEarlierBalls,
    lastPredictionEvent,
    lastLeaderboardEvent,
    lastChatEvent,
    pulseIqSnapshot,
    pulseIqExplanation,
    setPulseIqExplanation,
    reload: loadInitialData,
  };
}
