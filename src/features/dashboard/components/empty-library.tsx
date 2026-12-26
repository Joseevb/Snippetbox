import { Plus } from 'lucide-react';

import { Button } from '#/components/ui/button';
import { Empty } from '#/components/ui/empty';

interface EmptyProps {
  search: string;
  selected: string;
  onCreate: () => void;
}
export function EmptyLibrary({ search, selected, onCreate }: Readonly<EmptyProps>) {
  return (
    <Empty className="text-subtle">
      {search.trim() ? (
        'No matching snippets'
      ) : selected === 'all' ? (
        <Button variant="ghost" onClick={onCreate}>
          <Plus />
          Create your first snippet
        </Button>
      ) : (
        'No snippets here yet.'
      )}
    </Empty>
  );
}
