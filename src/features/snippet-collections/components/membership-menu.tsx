import { FolderClosed } from 'lucide-react';

import {
  ContextMenuCheckboxItem,
  ContextMenuLabel,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from '#/components/ui/context-menu';
import {
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from '#/components/ui/dropdown-menu';

import { useMembership } from '../hooks/use-membership';

export function MembershipMenu({
  snippetId,
  context,
}: Readonly<{ snippetId: string; context: boolean }>) {
  const Sub = context ? ContextMenuSub : DropdownMenuSub;
  const Trigger = context ? ContextMenuSubTrigger : DropdownMenuSubTrigger;
  const Content = context ? ContextMenuSubContent : DropdownMenuSubContent;
  const Label = context ? ContextMenuLabel : DropdownMenuLabel;
  const Checkbox = context ? ContextMenuCheckboxItem : DropdownMenuCheckboxItem;
  const { collections, selected, mutation } = useMembership(snippetId);
  return (
    <Sub>
      <Trigger>
        <FolderClosed />
        Collections
      </Trigger>
      <Content className="dark max-h-80 w-56 overflow-y-auto bg-library text-ink">
        {!collections.length && <Label>No collections yet</Label>}
        {collections.map(({ id, title }) => (
          <Checkbox
            key={id}
            checked={selected.has(id)}
            disabled={mutation.isPending}
            onSelect={(event) => event.preventDefault()}
            onCheckedChange={(checked) => mutation.mutate({ checked, collectionId: id })}
          >
            <span className="truncate">{title}</span>
          </Checkbox>
        ))}
        {mutation.isError && <p role="alert">Could not update collections.</p>}
      </Content>
    </Sub>
  );
}
