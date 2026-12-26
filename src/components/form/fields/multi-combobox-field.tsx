import { useState } from 'react';

import type { MultiComboboxFieldConfig, SelectOption } from '#/lib/form/types.ts';

import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from '#/components/ui/combobox.tsx';

import { FieldShell, joinClassNames, useFieldState } from './field-shell.tsx';

export type MultiComboboxFieldProps = MultiComboboxFieldConfig;

export function MultiComboboxField({
  label,
  description,
  options,
  placeholder = 'Select options',
  searchPlaceholder = 'Search...',
  emptyMessage = 'No results found.',
  className,
  controlClassName,
  disabled,
}: MultiComboboxFieldProps) {
  const { field, errors, invalid } = useFieldState<Array<string>>();
  const anchor = useComboboxAnchor();
  const [open, setOpen] = useState(false);

  const selected = options.filter((option) => field.state.value.includes(option.value));

  return (
    <FieldShell
      name={field.name}
      label={label}
      description={description}
      className={className}
      invalid={invalid}
      errors={errors}
    >
      <Combobox<SelectOption, true>
        multiple
        open={open}
        onOpenChange={setOpen}
        modal={false}
        isItemEqualToValue={(a, b) => a.value === b.value}
        items={options}
        value={selected}
        onValueChange={(items) => {
          field.handleChange(items.map((option) => option.value));
          setOpen(false);
        }}
        itemToStringValue={(option) => option.label}
        disabled={disabled}
      >
        <ComboboxChips ref={anchor} className={joinClassNames('w-full', controlClassName)}>
          <ComboboxValue>
            {(items: Array<SelectOption>) =>
              items.map((option) => <ComboboxChip key={option.value}>{option.label}</ComboboxChip>)
            }
          </ComboboxValue>
          <ComboboxChipsInput
            id={field.name}
            name={field.name}
            placeholder={selected.length === 0 ? placeholder : searchPlaceholder}
            aria-label={label}
            aria-invalid={invalid}
            disabled={disabled}
            onBlur={field.handleBlur}
          />
        </ComboboxChips>
        <ComboboxContent anchor={anchor} container={anchor}>
          <ComboboxEmpty>{emptyMessage}</ComboboxEmpty>
          <ComboboxList>
            {(option) => (
              <ComboboxItem key={option.value} value={option} disabled={option.disabled}>
                {option.label}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </FieldShell>
  );
}
