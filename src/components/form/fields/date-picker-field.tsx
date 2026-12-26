import { format } from 'date-fns';
import { CalendarIcon } from 'lucide-react';

import type { DatePickerFieldConfig } from '#/lib/form/types.ts';

import { Button } from '#/components/ui/button.tsx';
import { Calendar } from '#/components/ui/calendar.tsx';
import { Popover, PopoverContent, PopoverTrigger } from '#/components/ui/popover.tsx';

import { FieldShell, useFieldState } from './field-shell.tsx';

export type DatePickerFieldProps = DatePickerFieldConfig & { disabled?: boolean };

export function DatePickerField({
  label,
  description,
  placeholder = 'Pick a date',
  minDate,
  maxDate,
  disabledDates,
  className,
  controlClassName,
  disabled,
}: DatePickerFieldProps) {
  const { field, errors, invalid } = useFieldState<Date | undefined>();
  const value = field.state.value;
  return (
    <FieldShell
      name={field.name}
      label={label}
      description={description}
      className={className}
      invalid={invalid}
      errors={errors}
    >
      <Popover>
        <PopoverTrigger asChild>
          <Button
            id={field.name}
            type="button"
            variant="outline"
            disabled={disabled}
            aria-invalid={invalid}
            className={['w-full justify-start text-left font-normal', controlClassName]
              .flat()
              .filter(Boolean)
              .join(' ')}
          >
            <CalendarIcon className="mr-2 size-4" />
            {value ? format(value, 'PPP') : placeholder}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0">
          <Calendar
            mode="single"
            selected={value}
            onSelect={(date) => {
              field.handleChange(date);
              field.handleBlur();
            }}
            disabled={(date) =>
              Boolean(
                (minDate && date < minDate) || (maxDate && date > maxDate) || disabledDates?.(date),
              )
            }
          />
        </PopoverContent>
      </Popover>
    </FieldShell>
  );
}
