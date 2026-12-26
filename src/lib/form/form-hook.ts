import { createFormHook } from '@tanstack/react-form';

import {
  CheckboxField,
  ChoiceCardField,
  ComboboxField,
  CustomField,
  DatePickerField,
  MultiChoiceCardField,
  MultiComboboxField,
  NumberField,
  RadioField,
  SelectField,
  SliderField,
  SwitchField,
  TextField,
  TextareaField,
} from '#/components/form/fields/index.ts';
import {
  FormErrors,
  FormProgress,
  ResetButton,
  SubmitButton,
} from '#/components/form/form-controls/index.ts';

import { fieldContext, formContext } from './form-context.ts';

export const { useAppForm, withForm } = createFormHook({
  fieldContext,
  formContext,

  fieldComponents: {
    TextField,
    NumberField,
    TextareaField,
    CheckboxField,
    CustomField,
    SwitchField,
    SelectField,
    ComboboxField,
    MultiComboboxField,
    RadioField,
    ChoiceCardField,
    MultiChoiceCardField,
    SliderField,
    DatePickerField,
  },

  formComponents: {
    SubmitButton,
    ResetButton,
    FormErrors,
    FormProgress,
  },
});
