/** Keep duplicate values distinct without tying the key to their position in the list. */
export function keyedItems<T>(items: ReadonlyArray<T>, identity: (item: T) => string) {
  const occurrences = new Map<string, number>();
  return items.map((item) => {
    const id = identity(item);
    const occurrence = occurrences.get(id) ?? 0;
    occurrences.set(id, occurrence + 1);
    return { item, key: JSON.stringify([id, occurrence]) };
  });
}
