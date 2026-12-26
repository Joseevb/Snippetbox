import type { ComponentProps, ReactNode } from 'react';

export type FormProgressValue = {
  value: number;
  max: number;
  percentage: number;
};

export type FormProgressProps = Omit<ComponentProps<'progress'>, 'value' | 'max' | 'children'> & {
  value: number;
  max?: number;
  render?: (progress: FormProgressValue) => ReactNode;
};

/**
 * A UI adapter for app-defined form progress; TanStack Form does not define a universal progress
 * metric.
 */
export function FormProgress({ value, max = 100, render, ...props }: FormProgressProps) {
  const boundedValue = Math.min(Math.max(value, 0), max);
  const progress = {
    value: boundedValue,
    max,
    percentage: max > 0 ? (boundedValue / max) * 100 : 0,
  };

  if (render) return <>{render(progress)}</>;
  return (
    <progress
      {...props}
      value={progress.value}
      max={progress.max}
      aria-valuetext={`${Math.round(progress.percentage)}%`}
    />
  );
}
