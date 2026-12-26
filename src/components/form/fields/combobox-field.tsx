import { useState } from 'react';

import type { ComboboxFieldConfig, SelectOption } from '#/lib/form/types.ts';

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from '#/components/ui/combobox.tsx';

import { FieldShell, joinClassNames, useFieldState } from './field-shell.tsx';

export type ComboboxFieldProps = ComboboxFieldConfig;

export function ComboboxField({
  label,
  description,
  options,
  placeholder = 'Select an option',
  searchPlaceholder = 'Search...',
  emptyMessage = 'No results found.',
  className,
  controlClassName,
  disabled,
}: ComboboxFieldProps) {
  const { field, errors, invalid } = useFieldState<string>();
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === field.state.value) ?? null;

  return (
    <FieldShell
      name={field.name}
      label={label}
      description={description}
      className={className}
      invalid={invalid}
      errors={errors}
    >
      <Combobox<SelectOption>
        open={open}
        onOpenChange={setOpen}
        items={options}
        value={selected}
        onValueChange={(option) => {
          field.handleChange(option?.value ?? '');
          field.handleBlur();
        }}
        itemToStringValue={(option) => option.label}
        disabled={disabled}
      >
        <ComboboxInput
          name={field.name}
          placeholder={open ? searchPlaceholder : placeholder}
          aria-label={label}
          aria-invalid={invalid}
          autoComplete="off"
          showTrigger
          showClear
          disabled={disabled}
          className={joinClassNames('w-full', controlClassName)}
          onBlur={field.handleBlur}
        />
        <ComboboxContent>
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
