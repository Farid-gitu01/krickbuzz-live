import { Settings } from 'lucide-react';
import { Badge, Card, SectionHeader } from '../components/ui/index.js';
import { getApiBaseUrl, getWsBaseUrl } from '../utils/config.js';

export function SettingsPage() {
  return (
    <div className="space-y-5">
      <Card>
        <SectionHeader
          title="Settings"
          subtitle="Theme, accessibility, and frontend connection endpoints"
          icon={Settings}
        />
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-ink">Visual Theme</h3>
            <Badge variant="indigo">Pearl Light</Badge>
          </div>
          <p className="text-xs text-ink-muted">
            Configured with Pearl White (#F8F7FF), Royal Indigo (#3926C8), Lavender (#A855F7), Rose
            Pink (#F05A9D), and Soft Gold (#E9B64D).
          </p>
        </Card>

        <Card className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-ink">Client Endpoint Config</h3>
            <Badge variant="neutral">Env Driven</Badge>
          </div>
          <dl className="space-y-1 text-xs text-ink-muted">
            <div className="flex justify-between gap-2">
              <dt className="font-semibold text-ink">REST Base:</dt>
              <dd className="truncate font-mono">{getApiBaseUrl()}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="font-semibold text-ink">WebSocket Base:</dt>
              <dd className="truncate font-mono">{getWsBaseUrl()}</dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
