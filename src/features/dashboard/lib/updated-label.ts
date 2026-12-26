export function updatedLabel(now: number, date: Date) {
  const minutes = Math.floor((now - date.getTime()) / 60000);
  if (minutes < 1) return 'just now';
  const [n, unit] =
    minutes < 60
      ? [minutes, 'minute']
      : minutes < 1440
        ? [Math.floor(minutes / 60), 'hour']
        : [Math.floor(minutes / 1440), 'day'];
  if (unit === 'day' && n === 1) return 'yesterday';
  return `${n} ${unit}${n === 1 ? '' : 's'} ago`;
}
