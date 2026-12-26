import { Link } from '@tanstack/react-router';
import { Bell, ChevronsUpDown, UserRound } from 'lucide-react';

import { Avatar, AvatarFallback, AvatarImage } from '#/components/ui/avatar';
import { Button } from '#/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu';
import { useSidebar } from '#/components/ui/sidebar';

import type { Library, Panel } from '../types';

export function LibraryFooter({
  user,
  onOpen,
}: Readonly<{ user: Library['user']; onOpen: (panel: Panel) => void }>) {
  const { setOpenMobile } = useSidebar();
  return (
    <div className="flex items-center gap-1 border-t border-divider pt-3 group-data-[collapsible=icon]:flex-col-reverse">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            aria-label="User menu"
            className="h-11 min-w-0 flex-1 justify-start gap-2 px-1 group-data-[collapsible=icon]:p-0"
          >
            <Avatar className="size-8">
              {user?.image && <AvatarImage src={user.image} alt="" referrerPolicy="no-referrer" />}
              <AvatarFallback className="bg-selected text-ink">
                {user?.name.charAt(0).toUpperCase() || <UserRound />}
              </AvatarFallback>
            </Avatar>
            <span className="truncate group-data-[collapsible=icon]:hidden">
              {user?.name || 'Guest'}
            </span>
            <ChevronsUpDown className="ml-auto size-3.5 text-dim group-data-[collapsible=icon]:hidden" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          side="top"
          className="dark w-48 border-divider bg-library text-ink"
        >
          <DropdownMenuItem asChild>
            <Link to="/account" onClick={() => setOpenMobile(false)}>
              <UserRound />
              Account
            </Link>
          </DropdownMenuItem>
          {!user && (
            <DropdownMenuItem asChild>
              <Link
                to="/auth"
                search={{ redirect: '/account' }}
                onClick={() => setOpenMobile(false)}
              >
                Sign in
              </Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => onOpen('activity')}>
            <Bell />
            Recent activity
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Button
        variant="ghost"
        size="icon-sm"
        title="Recent activity"
        aria-label="Recent activity"
        onClick={() => onOpen('activity')}
      >
        <Bell />
      </Button>
    </div>
  );
}
