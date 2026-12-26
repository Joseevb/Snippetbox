import type { DragEvent } from 'react';

import { useState } from 'react';

export type MoveEntry = (source: string, destination: string) => boolean;

export function useTreeDrag(move: MoveEntry | undefined, expand: (path: string) => void) {
  const [source, setSource] = useState('');
  const [target, setTarget] = useState<string | null>(null);
  function reset() {
    setSource('');
    setTarget(null);
  }
  function drag(path: string) {
    if (!move) return {};
    return {
      draggable: true,
      onDragStart(event: DragEvent) {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('application/x-snippetbox-path', 'move');
        setSource(path);
      },
      onDragEnd: reset,
    };
  }
  function drop(path: string) {
    if (!source || !move) return {};
    return {
      'data-over': target === path,
      onDragOver(event: DragEvent) {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        setTarget(path);
      },
      onDragLeave() {
        setTarget(null);
      },
      onDrop(event: DragEvent) {
        event.preventDefault();
        reset();
        if (move(source, path)) expand(path);
      },
    };
  }
  return { drag, drop };
}
