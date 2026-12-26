import type { DeepKeys, DeepValue, FormApi } from '@tanstack/form-core';
import type { ComponentProps, ReactNode } from 'react';

import type { Checkbox } from '@/components/ui/checkbox';
import type { Input } from '@/components/ui/input';
import type { RadioGroup } from '@/components/ui/radio-group';
import type { Select } from '@/components/ui/select';
import type { Slider } from '@/components/ui/slider';
import type { Switch } from '@/components/ui/switch';
import type { Textarea } from '@/components/ui/textarea';

// -----------------------------------------------------------------------------
// Shared utilities
// -----------------------------------------------------------------------------

export type ClassName = string | ReadonlyArray<string>;

export type Orientation = 'horizontal' | 'vertical' | 'responsive';

export type Alignment = 'start' | 'center' | 'end' | 'stretch';

export type Justification = 'start' | 'center' | 'end' | 'between' | 'around' | 'evenly';

export type LayoutProps = {
  orientation?: Orientation;
  align?: Alignment;
  justify?: Justification;
  gap?: number;
  wrap?: boolean;
  columns?: number;
  className?: ClassName;
};

export type FieldProps = {
  label?: string;
  description?: string;
  required?: boolean;
  disabled?: boolean;
  orientation?: Orientation;

  // Styles the complete Field wrapper.
  className?: ClassName;

  // Styles the actual interactive control.
  controlClassName?: ClassName;
};

// -----------------------------------------------------------------------------
// Form value type utilities
// -----------------------------------------------------------------------------

type FormKey<TValues> = Extract<keyof TValues, string> | DeepKeys<TValues>;

type ValueAt<TValues, TName extends string> = NonNullable<
  TName extends keyof TValues
    ? TValues[TName]
    : TName extends DeepKeys<TValues>
      ? DeepValue<TValues, TName>
      : never
>;

type StringValue<TValues, TName extends FormKey<TValues>> = Extract<
  ValueAt<TValues, TName>,
  string
>;

type ArrayItem<TValues, TName extends FormKey<TValues>> =
  ValueAt<TValues, TName> extends ReadonlyArray<infer TItem> ? TItem : never;

type StringArrayItem<TValues, TName extends FormKey<TValues>> = Extract<
  ArrayItem<TValues, TName>,
  string
>;

// -----------------------------------------------------------------------------
// Form API
// -----------------------------------------------------------------------------

export type FormApiFor<TValues> = FormApi<
  TValues,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  never
>;

export type FormRenderContext<TValues> = {
  form: FormApiFor<TValues>;
};

// -----------------------------------------------------------------------------
// Options
// -----------------------------------------------------------------------------

export type SelectOption<TValue extends string = string> = {
  label: string;
  value: TValue;
  description?: string;
  disabled?: boolean;
  group?: string;
};

export type ChoiceOption<TValue extends string = string> = {
  label: string;
  value: TValue;
  description?: string;
  disabled?: boolean;
  icon?: ReactNode;
};

// -----------------------------------------------------------------------------
// Native component props
// -----------------------------------------------------------------------------

type InputProps = Omit<
  ComponentProps<typeof Input>,
  | 'id'
  | 'name'
  | 'type'
  | 'value'
  | 'defaultValue'
  | 'onChange'
  | 'onBlur'
  | 'aria-invalid'
  | 'className'
>;

type TextareaProps = Omit<
  ComponentProps<typeof Textarea>,
  'id' | 'name' | 'value' | 'defaultValue' | 'onChange' | 'onBlur' | 'aria-invalid' | 'className'
>;

type CheckboxProps = Omit<
  ComponentProps<typeof Checkbox>,
  | 'id'
  | 'name'
  | 'checked'
  | 'defaultChecked'
  | 'onCheckedChange'
  | 'onBlur'
  | 'aria-invalid'
  | 'className'
>;

type SwitchProps = Omit<
  ComponentProps<typeof Switch>,
  | 'id'
  | 'name'
  | 'checked'
  | 'defaultChecked'
  | 'onCheckedChange'
  | 'onBlur'
  | 'aria-invalid'
  | 'className'
>;

type SliderProps = Omit<
  ComponentProps<typeof Slider>,
  | 'id'
  | 'name'
  | 'value'
  | 'defaultValue'
  | 'onValueChange'
  | 'onValueCommit'
  | 'aria-invalid'
  | 'className'
>;

type SelectProps = Omit<
  ComponentProps<typeof Select>,
  'name' | 'value' | 'defaultValue' | 'onValueChange' | 'children' | 'className'
>;

type RadioGroupProps = Omit<
  ComponentProps<typeof RadioGroup>,
  'name' | 'value' | 'defaultValue' | 'onValueChange' | 'children' | 'className'
>;

// -----------------------------------------------------------------------------
// Input fields
// -----------------------------------------------------------------------------

export type TextInputType = 'text' | 'email' | 'password' | 'search' | 'tel' | 'url';

/**
 * Regular input configuration.
 *
 * Example: { type: 'input', inputType: 'email', }
 */
export type InputFieldConfig = FieldProps &
  InputProps & {
    type: 'input';
    inputType?: TextInputType;
  };

/**
 * Input shorthand configuration.
 *
 * Example: { type: 'email', }
 *
 * Equivalent to: { type: 'input', inputType: 'email', }
 */
export type InputShorthandConfig = FieldProps &
  InputProps & {
    type: TextInputType;
  };

export type NumberFieldConfig = FieldProps &
  InputProps & {
    type: 'number';
    min?: number;
    max?: number;
    step?: number;
  };

export type TextareaFieldConfig = FieldProps &
  TextareaProps & {
    type: 'textarea';
    rows?: number;
    maxLength?: number;
  };

// -----------------------------------------------------------------------------
// Boolean fields
// -----------------------------------------------------------------------------

export type CheckboxFieldConfig = FieldProps &
  CheckboxProps & {
    type: 'checkbox';
  };

export type SwitchFieldConfig = FieldProps &
  SwitchProps & {
    type: 'switch';
  };

// -----------------------------------------------------------------------------
// Select fields
// -----------------------------------------------------------------------------

export type SelectFieldConfig<TValue extends string = string> = FieldProps &
  SelectProps & {
    type: 'select';
    placeholder?: string;
    options: ReadonlyArray<SelectOption<TValue>>;
  };

// -----------------------------------------------------------------------------
// Combobox fields
// -----------------------------------------------------------------------------

export type ComboboxFieldConfig<TValue extends string = string> = FieldProps & {
  type: 'combobox';
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  options: ReadonlyArray<SelectOption<TValue>>;
};

export type MultiComboboxFieldConfig<TValue extends string = string> = FieldProps & {
  type: 'combobox-multiple';
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  options: ReadonlyArray<SelectOption<TValue>>;
};

// -----------------------------------------------------------------------------
// Radio fields
// -----------------------------------------------------------------------------

export type RadioFieldConfig<TValue extends string = string> = FieldProps &
  RadioGroupProps & {
    type: 'radio';
    options: ReadonlyArray<ChoiceOption<TValue>>;
  };

// -----------------------------------------------------------------------------
// Choice card fields
// -----------------------------------------------------------------------------

export type ChoiceCardFieldConfig<TValue extends string = string> = FieldProps & {
  type: 'choice-card';
  selection: 'single';
  options: ReadonlyArray<ChoiceOption<TValue>>;
};

export type MultiChoiceCardFieldConfig<TValue extends string = string> = FieldProps & {
  type: 'choice-card';
  selection: 'multiple';
  options: ReadonlyArray<ChoiceOption<TValue>>;
};

// -----------------------------------------------------------------------------
// Slider fields
// -----------------------------------------------------------------------------

export type SliderFieldConfig = FieldProps &
  SliderProps & {
    type: 'slider';
    min?: number;
    max?: number;
    step?: number;
    showValue?: boolean;
  };

// -----------------------------------------------------------------------------
// Date fields
// -----------------------------------------------------------------------------

export type DatePickerFieldConfig = FieldProps & {
  type: 'date-picker';
  placeholder?: string;
  minDate?: Date;
  maxDate?: Date;
  disabledDates?: (date: Date) => boolean;
};

// -----------------------------------------------------------------------------
// Custom fields and components
// -----------------------------------------------------------------------------

export type CustomFieldContext<TValues, TName extends DeepKeys<TValues>> = {
  name: TName;
  value: DeepValue<TValues, TName>;
  form: FormApiFor<TValues>;
  setValue: (value: DeepValue<TValues, TName>) => void;
};

export type CustomFieldConfig<TValues, TName extends DeepKeys<TValues>> = {
  type: 'custom-field';
  className?: ClassName;
  render: (context: CustomFieldContext<TValues, TName>) => ReactNode;
};

export type CustomComponentConfig<TValues> = {
  type: 'custom';
  className?: ClassName;
  render: (context: FormRenderContext<TValues>) => ReactNode;
};

// -----------------------------------------------------------------------------
// Field configuration by form value type
// -----------------------------------------------------------------------------

type StringFieldConfig<TValues, TName extends DeepKeys<TValues>> =
  | InputFieldConfig
  | InputShorthandConfig
  | TextareaFieldConfig
  | SelectFieldConfig<StringValue<TValues, TName>>
  | ComboboxFieldConfig<StringValue<TValues, TName>>
  | RadioFieldConfig<StringValue<TValues, TName>>
  | ChoiceCardFieldConfig<StringValue<TValues, TName>>;

type NumberValueFieldConfig = NumberFieldConfig | SliderFieldConfig;

type BooleanFieldConfig = CheckboxFieldConfig | SwitchFieldConfig;

type StringArrayFieldConfig<TValues, TName extends DeepKeys<TValues>> =
  | MultiComboboxFieldConfig<StringArrayItem<TValues, TName>>
  | MultiChoiceCardFieldConfig<StringArrayItem<TValues, TName>>;

/**
 * Determines which field configurations are valid for a particular form key.
 *
 * The field's name is inferred from the object's key, not from a `name` property.
 */
type FieldConfigForKey<TValues, TName extends FormKey<TValues>> =
  | CustomFieldConfig<TValues, TName>
  | (ValueAt<TValues, TName> extends string ? StringFieldConfig<TValues, TName> : never)
  | (ValueAt<TValues, TName> extends number ? NumberValueFieldConfig : never)
  | (ValueAt<TValues, TName> extends boolean ? BooleanFieldConfig : never)
  | (ValueAt<TValues, TName> extends ReadonlyArray<string>
      ? StringArrayFieldConfig<TValues, TName>
      : never)
  | (ValueAt<TValues, TName> extends Date ? DatePickerFieldConfig : never);

/**
 * Union of all field configurations valid for any field in TValues.
 *
 * The key-aware `defineFormConfig` helper provides stricter validation.
 */
export type FieldConfig<TValues> = {
  [TName in DeepKeys<TValues>]: FieldConfigForKey<TValues, TName>;
}[DeepKeys<TValues>];

// -----------------------------------------------------------------------------
// Layout nodes
// -----------------------------------------------------------------------------

export type GroupConfig<TValues> = LayoutProps & {
  type: 'group';
  items: Record<string, FormNode<TValues>>;
};

export type SetConfig<TValues> = LayoutProps & {
  type: 'set';
  label?: string;
  description?: string;
  legendVariant?: 'legend' | 'label';
  items: Record<string, FormNode<TValues>>;
};

export type SeparatorConfig = {
  type: 'separator';
  label?: string;
  className?: ClassName;
};

// -----------------------------------------------------------------------------
// Form nodes
// -----------------------------------------------------------------------------

export type FormNode<TValues> =
  | FieldConfig<TValues>
  | GroupConfig<TValues>
  | SetConfig<TValues>
  | SeparatorConfig
  | CustomComponentConfig<TValues>;

// -----------------------------------------------------------------------------
// Recursive configuration validation
// -----------------------------------------------------------------------------

/**
 * Validates a single node against its key.
 *
 * Layout nodes recursively validate their children. Custom components and separators can appear
 * under arbitrary keys. Field nodes must use a key that exists in TValues and a compatible type.
 */
type ValidateNode<TValues, TKey extends string, TNode> = TNode extends {
  type: 'group' | 'set';
  items: infer TItems;
}
  ? Omit<TNode, 'items'> & {
      items: ValidateTree<TValues, TItems>;
    }
  : TNode extends { type: 'custom' } | { type: 'separator' }
    ? TNode
    : TKey extends keyof TValues
      ? TNode extends { type: 'checkbox' | 'switch' }
        ? TValues[TKey] extends boolean
          ? TNode
          : never
        : TNode extends FieldConfigForKey<TValues, TKey>
          ? TNode
          : never
      : TKey extends DeepKeys<TValues>
        ? TNode extends FieldConfigForKey<TValues, TKey>
          ? TNode
          : never
        : never;

/** Recursively validates every key in a configuration object. */
export type ValidateTree<TValues, TConfig> =
  TConfig extends Record<string, unknown>
    ? {
        [TKey in keyof TConfig]: ValidateNode<TValues, TKey & string, TConfig[TKey]>;
      }
    : never;

// -----------------------------------------------------------------------------
// Root configuration
// -----------------------------------------------------------------------------

/**
 * Broad form configuration type.
 *
 * For key-aware validation, use `defineFormConfig<TValues>()(config)`.
 */
export type FormConfig<TValues> = Record<string, FormNode<TValues>>;

/**
 * Creates a form configuration with key-aware, recursive type validation.
 *
 * The object's keys are used as field names. No `name` property is required.
 *
 * Example:
 *
 * Const config = defineFormConfig<SignInInput>()({ email: { type: 'email', }, });
 */
