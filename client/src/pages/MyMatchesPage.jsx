import { Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Card, EmptyState, SectionHeader } from '../components/ui/index.js';

export function MyMatchesPage() {
  return (
    <div className="space-y-5">
      <Card>
        <SectionHeader
          title="My Matches"
          subtitle="Followed teams, pinned fixtures, and personalized alerts"
          icon={Trophy}
        />
      </Card>

      <EmptyState
        icon={Trophy}
        title="No Followed Matches Yet"
        description="Save live matches or upcoming fixtures here once live match subscriptions and user preferences are wired."
        action={
          <Link to="/live-matches">
            <Button variant="gradient" size="md">
              Browse Live Matches
            </Button>
          </Link>
        }
      />
    </div>
  );
}
