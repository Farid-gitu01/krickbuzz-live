import { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { createAdminMatch, updateAdminMatch } from '../../services/adminService.js';
import { Button, Modal } from '../ui/index.js';

function toLocalDateTimeInput(isoDate) {
  if (!isoDate) return '';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AdminMatchFormModal({ isOpen, onClose, initialMatch = null, onSaved }) {
  const isEdit = Boolean(initialMatch?.id);

  const [customId, setCustomId] = useState('');
  const [title, setTitle] = useState('');
  const [teamAName, setTeamAName] = useState('');
  const [teamAShort, setTeamAShort] = useState('');
  const [teamBName, setTeamBName] = useState('');
  const [teamBShort, setTeamBShort] = useState('');
  const [format, setFormat] = useState('T20');
  const [oversLimit, setOversLimit] = useState('20');
  const [status, setStatus] = useState('upcoming');
  const [venue, setVenue] = useState('');
  const [location, setLocation] = useState('');
  const [tournament, setTournament] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (initialMatch) {
      setCustomId(initialMatch.id || '');
      setTitle(initialMatch.title || '');
      setTeamAName(initialMatch.teamA?.name || '');
      setTeamAShort(initialMatch.teamA?.shortName || '');
      setTeamBName(initialMatch.teamB?.name || '');
      setTeamBShort(initialMatch.teamB?.shortName || '');
      setFormat(initialMatch.format || 'T20');
      setOversLimit(String(initialMatch.oversLimit || 20));
      setStatus(initialMatch.status || 'upcoming');
      setVenue(initialMatch.venue || '');
      setLocation(initialMatch.location || '');
      setTournament(initialMatch.tournament || '');
      setScheduledAt(toLocalDateTimeInput(initialMatch.scheduledAt));
    } else {
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
      setCustomId('');
      setTitle('');
      setTeamAName('');
      setTeamAShort('');
      setTeamBName('');
      setTeamBShort('');
      setFormat('T20');
      setOversLimit('20');
      setStatus('upcoming');
      setVenue('');
      setLocation('');
      setTournament('');
      setScheduledAt(toLocalDateTimeInput(tomorrow.toISOString()));
    }
  }, [isOpen, initialMatch]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    const payload = {
      title: title.trim(),
      teamA: { name: teamAName.trim(), shortName: teamAShort.trim().toUpperCase() },
      teamB: { name: teamBName.trim(), shortName: teamBShort.trim().toUpperCase() },
      format,
      oversLimit: Number(oversLimit),
      status,
      venue: venue.trim(),
      location: location.trim(),
      tournament: tournament.trim(),
      scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : '',
    };

    try {
      if (isEdit) {
        const res = await updateAdminMatch(initialMatch.id, payload);
        onSaved(res.match, 'updated');
      } else {
        if (customId.trim()) {
          payload.id = customId.trim();
        }
        const res = await createAdminMatch(payload);
        onSaved(res.match, 'created');
      }
      onClose();
    } catch (err) {
      setError(err?.message || 'Could not save match.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? `Edit Match (${initialMatch.id})` : 'Create New Match'}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-wicket/30 bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-wicket"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {!isEdit ? (
            <div>
              <label htmlFor="admin-match-id" className="block text-xs font-semibold text-ink-muted">
                Custom Match ID (optional)
              </label>
              <input
                id="admin-match-id"
                type="text"
                value={customId}
                onChange={(e) => setCustomId(e.target.value)}
                placeholder="e.g. ind-vs-eng-2026"
                className="mt-1 w-full rounded-xl border border-border-subtle bg-pearl px-3 py-2 text-xs text-ink focus:border-indigo-royal focus:bg-white focus:outline-none"
              />
            </div>
          ) : null}

          <div className={!isEdit ? '' : 'sm:col-span-2'}>
            <label htmlFor="admin-match-title" className="block text-xs font-semibold text-ink-muted">
              Match Title *
            </label>
            <input
              id="admin-match-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="India vs Australia — 1st T20I"
              className="mt-1 w-full rounded-xl border border-border-subtle bg-pearl px-3 py-2 text-xs text-ink focus:border-indigo-royal focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-team-a" className="block text-xs font-semibold text-ink-muted">
              Team A Name *
            </label>
            <input
              id="admin-team-a"
              type="text"
              required
              value={teamAName}
              onChange={(e) => setTeamAName(e.target.value)}
              placeholder="India"
              className="mt-1 w-full rounded-xl border border-border-subtle bg-pearl px-3 py-2 text-xs text-ink focus:border-indigo-royal focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="admin-team-a-short" className="block text-xs font-semibold text-ink-muted">
              Team A Code *
            </label>
            <input
              id="admin-team-a-short"
              type="text"
              required
              maxLength={10}
              value={teamAShort}
              onChange={(e) => setTeamAShort(e.target.value.toUpperCase())}
              placeholder="IND"
              className="mt-1 w-full rounded-xl border border-border-subtle bg-pearl px-3 py-2 text-xs uppercase text-ink focus:border-indigo-royal focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-team-b" className="block text-xs font-semibold text-ink-muted">
              Team B Name *
            </label>
            <input
              id="admin-team-b"
              type="text"
              required
              value={teamBName}
              onChange={(e) => setTeamBName(e.target.value)}
              placeholder="Australia"
              className="mt-1 w-full rounded-xl border border-border-subtle bg-pearl px-3 py-2 text-xs text-ink focus:border-indigo-royal focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="admin-team-b-short" className="block text-xs font-semibold text-ink-muted">
              Team B Code *
            </label>
            <input
              id="admin-team-b-short"
              type="text"
              required
              maxLength={10}
              value={teamBShort}
              onChange={(e) => setTeamBShort(e.target.value.toUpperCase())}
              placeholder="AUS"
              className="mt-1 w-full rounded-xl border border-border-subtle bg-pearl px-3 py-2 text-xs uppercase text-ink focus:border-indigo-royal focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-match-format" className="block text-xs font-semibold text-ink-muted">
              Format
            </label>
            <select
              id="admin-match-format"
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border-subtle bg-pearl px-3 py-2 text-xs text-ink focus:border-indigo-royal focus:bg-white focus:outline-none"
            >
              <option value="T20">T20</option>
              <option value="ODI">ODI</option>
              <option value="Test">Test</option>
            </select>
          </div>
          <div>
            <label htmlFor="admin-match-overs" className="block text-xs font-semibold text-ink-muted">
              Overs Limit (1-50)
            </label>
            <input
              id="admin-match-overs"
              type="number"
              min={1}
              max={50}
              required
              value={oversLimit}
              onChange={(e) => setOversLimit(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border-subtle bg-pearl px-3 py-2 text-xs text-ink focus:border-indigo-royal focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-match-status" className="block text-xs font-semibold text-ink-muted">
              Status
            </label>
            <select
              id="admin-match-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border-subtle bg-pearl px-3 py-2 text-xs text-ink focus:border-indigo-royal focus:bg-white focus:outline-none"
            >
              <option value="upcoming">Upcoming</option>
              <option value="live">Live</option>
              <option value="completed">Completed</option>
            </select>
          </div>
          <div>
            <label htmlFor="admin-match-scheduled" className="block text-xs font-semibold text-ink-muted">
              Scheduled Start *
            </label>
            <input
              id="admin-match-scheduled"
              type="datetime-local"
              required
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border-subtle bg-pearl px-3 py-2 text-xs text-ink focus:border-indigo-royal focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-match-tournament" className="block text-xs font-semibold text-ink-muted">
              Tournament *
            </label>
            <input
              id="admin-match-tournament"
              type="text"
              required
              value={tournament}
              onChange={(e) => setTournament(e.target.value)}
              placeholder="Bilateral Series 2026"
              className="mt-1 w-full rounded-xl border border-border-subtle bg-pearl px-3 py-2 text-xs text-ink focus:border-indigo-royal focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="admin-match-venue" className="block text-xs font-semibold text-ink-muted">
              Venue *
            </label>
            <input
              id="admin-match-venue"
              type="text"
              required
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="Wankhede Stadium"
              className="mt-1 w-full rounded-xl border border-border-subtle bg-pearl px-3 py-2 text-xs text-ink focus:border-indigo-royal focus:bg-white focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="admin-match-location" className="block text-xs font-semibold text-ink-muted">
              Location (optional)
            </label>
            <input
              id="admin-match-location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Mumbai, India"
              className="mt-1 w-full rounded-xl border border-border-subtle bg-pearl px-3 py-2 text-xs text-ink focus:border-indigo-royal focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={submitting}>
            {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Match'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
