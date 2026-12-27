// Fixed per-process windows. Only authenticated IDs are used as keys.
export function perMinute(limit: number) {
  const counts = new Map<string, number>();
  let reset = 0;
  return (id: string) => {
    const now = Date.now();
    if (now >= reset) {
      counts.clear();
      reset = now + 60000;
    }
    const count = counts.get(id) ?? 0;
    if (count >= limit) return false;
    counts.set(id, count + 1);
    return true;
  };
}
