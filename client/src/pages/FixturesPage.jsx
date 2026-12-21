import { useState } from 'react';
import { Calendar, Clock, MapPin } from 'lucide-react';
import { Badge, Card, SectionHeader, Tabs } from '../components/ui/index.js';

const PLACEHOLDER_FIXTURES = [
  {
    id: 'fx-1',
    format: 'T20',
    title: 'Demo Showcase: India vs Australia',
    venue: 'Wankhede Stadium, Mumbai',
    time: 'Scheduled Preview',
  },
  {
    id: 'fx-2',
    format: 'ODI',
    title: 'Pakistan vs England — Series Opener',
    venue: 'Gaddafi Stadium, Lahore',
    time: 'Tomorrow, 7:30 PM',
  },
];

export function FixturesPage() {
  const [formatFilter, setFormatFilter] = useState('ALL');
  const visible =
    formatFilter === 'ALL'
      ? PLACEHOLDER_FIXTURES
      : PLACEHOLDER_FIXTURES.filter((f) => f.format === formatFilter);

  return (
    <div className="space-y-5">
      <Card>
        <SectionHeader
          title="Fixtures & Schedule"
          subtitle="Upcoming tournament calendar foundation"
          icon={Calendar}
          actionSlot={<Badge variant="neutral">UI Placeholder</Badge>}
        />
        <div className="mt-4">
          <Tabs
            activeKey={formatFilter}
            onChange={setFormatFilter}
            ariaLabel="Filter fixtures by format"
            items={[
              { key: 'ALL', label: 'All Formats' },
              { key: 'T20', label: 'T20' },
              { key: 'ODI', label: 'ODI' },
              { key: 'Test', label: 'Test' },
            ]}
          />
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {visible.map((fixture) => (
          <Card key={fixture.id}>
            <div className="flex items-center justify-between gap-2">
              <Badge variant="indigo">{fixture.format}</Badge>
              <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {fixture.time}
              </span>
            </div>
            <h3 className="mt-3 text-base font-bold text-ink">{fixture.title}</h3>
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-ink-muted">
              <MapPin className="h-3.5 w-3.5 text-rose-pink" aria-hidden="true" />
              {fixture.venue}
            </p>
          </Card>
        ))}
      </div>
    </div>
  );
}
