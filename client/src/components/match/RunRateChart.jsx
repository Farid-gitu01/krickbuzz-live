import { BarChart3 } from 'lucide-react';
import { Card } from '../ui/index.js';
import { buildRunRateSeries } from '../../utils/formatters.js';

function toPolylinePoints(series, maxY, width = 260, height = 85, offsetX = 28, offsetY = 12) {
  if (!series || series.length === 0) return '';
  if (series.length === 1) {
    const y = offsetY + height - Math.min(1, series[0].runRate / maxY) * height;
    return `${offsetX},${y.toFixed(1)} ${(offsetX + 12).toFixed(1)},${y.toFixed(1)}`;
  }

  return series
    .map((pt, idx) => {
      const x = offsetX + (idx / (series.length - 1)) * width;
      const y = offsetY + height - Math.min(1, pt.runRate / maxY) * height;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export function RunRateChart({ balls = [], team1Label = 'Innings 1', team2Label = 'Innings 2' }) {
  const byInnings = buildRunRateSeries(balls);
  const s1 = byInnings[1];
  const s2 = byInnings[2];
  const allRates = [...s1, ...s2].map((p) => p.runRate);

  if (allRates.length === 0) {
    return (
      <Card>
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#ECE9FD] text-indigo-royal">
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="text-sm font-bold text-ink">Run Rate Progression</h2>
        </div>
        <p className="mt-4 text-xs text-ink-muted">
          Run rate chart will appear once deliveries are recorded for this match.
        </p>
      </Card>
    );
  }

  const maxRate = Math.max(12, Math.ceil(Math.max(...allRates) / 3) * 3);
  const pts1 = toPolylinePoints(s1, maxRate);
  const pts2 = toPolylinePoints(s2, maxRate);

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#ECE9FD] text-indigo-royal">
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="text-sm font-bold text-ink">Run Rate Progression</h2>
        </div>
        <div className="flex items-center gap-3 text-xs font-semibold">
          {s1.length > 0 ? (
            <span className="inline-flex items-center gap-1.5 text-ink">
              <span className="h-2 w-3 rounded-full bg-indigo-royal" />
              {team1Label}
            </span>
          ) : null}
          {s2.length > 0 ? (
            <span className="inline-flex items-center gap-1.5 text-ink">
              <span className="h-2 w-3 rounded-full bg-rose-pink" />
              {team2Label}
            </span>
          ) : null}
        </div>
      </div>

      <div className="mt-3">
        <svg
          viewBox="0 0 300 112"
          className="h-28 w-full overflow-visible"
          role="img"
          aria-label="Run rate progression from persisted deliveries"
        >
          {[0, 0.33, 0.66, 1].map((ratio, idx) => {
            const y = 12 + (1 - ratio) * 85;
            const val = Math.round(maxRate * ratio);
            return (
              <g key={idx}>
                <line x1="28" y1={y} x2="290" y2={y} stroke="#E7E4F5" strokeWidth="1" />
                <text x="2" y={y + 3} fill="#626487" fontSize="9">
                  {val}
                </text>
              </g>
            );
          })}

          {pts1 ? (
            <polyline
              fill="none"
              stroke="#3926C8"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={pts1}
            />
          ) : null}
          {pts2 ? (
            <polyline
              fill="none"
              stroke="#F05A9D"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={pts2}
            />
          ) : null}
        </svg>
      </div>
    </Card>
  );
}
