import type { Snippet } from '#/features/snippets/schemas/snippet.schema';

import { Button } from '#/components/ui/button';

import { recentActivity } from '../lib/library';
import { updatedLabel } from '../lib/updated-label';

export function RecentActivity({
  snippets,
  now,
  onView,
}: Readonly<{ snippets: ReadonlyArray<Snippet>; now: number; onView: (id: string) => void }>) {
  if (!snippets.length) return <p>No activity yet.</p>;
  return recentActivity(snippets).map((s) => (
    <Button
      variant="ghost"
      className="w-full justify-between"
      key={s.id}
      onClick={() => onView(s.id)}
    >
      <span className="truncate">{s.title}</span>
      <span>{updatedLabel(now, s.updatedAt)}</span>
    </Button>
  ));
}
