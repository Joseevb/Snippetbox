import type { ValidateTree } from './types.ts';

/** Define a UI tree whose field keys and control types are checked against form values. */
export const defineFormConfig =
  <TValues>() =>
  <const TConfig extends Record<string, unknown>>(
    config: TConfig & ValidateTree<TValues, NoInfer<TConfig>>,
  ): TConfig =>
    config;
