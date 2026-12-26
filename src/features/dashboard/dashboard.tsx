import { useState } from 'react';

import { AppSidebar } from '#/components/app-sidebar';
import { Button } from '#/components/ui/button';
import { SidebarInset, SidebarTrigger } from '#/components/ui/sidebar';
import { CollectionForm } from '#/features/collections/components/collection-form';
import { ShareDialog } from '#/features/sharing/components/share-dialog';
import { VaultControls, useVault } from '#/features/vault/vault-provider';

import { DashboardDialog } from './components/dashboard-dialog';
import { EmptyLibrary } from './components/empty-library';
import { ErrorAlert } from './components/error-alert';
import { LibraryFooter } from './components/library-footer';
import { LibraryHeader } from './components/library-header';
import { RecentActivity } from './components/recent-activity';
import { SnippetList } from './components/snippet-list';
import { SnippetSearch } from './components/snippet-search';
import { useDashboard } from './hooks/use-dashboard';
import { useLibraryState } from './library-provider';

export function Dashboard() {
  const { session } = useVault();
  return <LibraryDashboard key={session ? 'open' : 'locked'} />;
}
function LibraryDashboard() {
  const [stored] = useLibraryState();
  const { contents } = useVault();
  const library = {
    ...stored,
    snippets: stored.snippets.map((s) => (s.secret ? { ...s, ...contents[s.id] } : s)),
  };
  const { user, collections, now } = library;
  const {
    data,
    view,
    openPanel,
    panel,
    content,
    filter,
    input,
    select,
    close,
    toggle,
    openRecent,
    create,
  } = useDashboard(library);
  const [sharing, setSharing] = useState('');
  const collection = collections.find((c) => c.id === view.selected);
  const navigation = (
    <AppSidebar
      header={<LibraryHeader onHome={() => select('all')} onCreate={create} />}
      footer={<LibraryFooter user={user} onOpen={openPanel} />}
      selected={view.selected}
      collections={collections}
      counts={view.counts}
      onSelect={select}
      onCreateCollection={() => openPanel('collection')}
    />
  );
  const warning = <ErrorAlert message={data.error} onDismiss={data.dismiss} />;
  return (
    <div className="dark flex h-dvh min-w-0 flex-1 bg-toolbar text-xs text-ink lg:text-sm">
      {navigation}
      <SidebarInset
        ref={content}
        className="min-w-0 overflow-y-auto rounded-2xl border border-[#39394f] bg-linear-to-br from-[#252335] via-library to-library px-3 pb-6 max-md:m-1.5 md:px-6 lg:px-8"
      >
        <div className="pointer-events-none sticky top-0 z-10 flex items-center gap-2 py-4 *:pointer-events-auto max-sm:flex-wrap md:py-6">
          <SidebarTrigger aria-label="Toggle navigation" className="md:hidden" />
          <SnippetSearch ref={input} value={view.search} onChange={filter} />
          {user && (
            <div className="mx-auto sm:mx-0">
              <VaultControls />
            </div>
          )}
        </div>
        <SnippetList
          title={view.title}
          results={view.results}
          now={now}
          busy={data.busy}
          active={view.active}
          onToggle={toggle}
          onFavorite={data.favorite}
        >
          {user && collection && (
            <Button
              variant="outline"
              className="self-start"
              onClick={() => setSharing(collection.id)}
            >
              Share collection
            </Button>
          )}
          {sharing && (
            <ShareDialog
              target={{ kind: 'collection', id: sharing }}
              close={() => setSharing('')}
            />
          )}
          {!panel && warning}
          {!view.results.length && (
            <EmptyLibrary search={view.search} selected={view.selected} onCreate={create} />
          )}
        </SnippetList>
      </SidebarInset>
      <DashboardDialog panel={panel} onClose={close}>
        {panel === 'collection' && (
          <CollectionForm
            onCreated={(id) => {
              select(id);
              close();
            }}
          />
        )}

        {panel === 'activity' && (
          <RecentActivity snippets={data.snippets} now={now} onView={openRecent} />
        )}
        {warning}
      </DashboardDialog>
    </div>
  );
}
