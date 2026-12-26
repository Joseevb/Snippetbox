import type { ComponentType, ReactNode } from 'react';

import { FieldGroup } from '#/components/ui/field.tsx';

import type * as FieldComponents from './fields/index.ts';

import { FormGroup } from './layouts/form-group.tsx';
import { FormSeparator } from './layouts/form-separator.tsx';
import { FormSet } from './layouts/form-set.tsx';

type RendererProps<TConfig extends Record<string, unknown>> = {
  form: { AppField: ComponentType<any> };
  config: TConfig;
  className?: string;
};

function renderNode(
  form: RendererProps<Record<string, unknown>>['form'],
  name: string,
  node: any,
): ReactNode {
  if (node.type === 'group' || node.type === 'set') {
    const children = Object.entries(node.items).map(([childName, child]) =>
      renderNode(form, childName, child),
    );
    if (node.type === 'group')
      return (
        <FormGroup key={name} {...node}>
          {children}
        </FormGroup>
      );
    return (
      <FormSet key={name} {...node}>
        {children}
      </FormSet>
    );
  }
  if (node.type === 'separator') return <FormSeparator key={name} {...node} />;
  if (node.type === 'custom')
    return (
      <div key={name} className={node.className}>
        {node.render({ form: form as never })}
      </div>
    );

  const fieldConfig = node;
  return (
    <form.AppField key={name} name={name}>
      {(field: typeof FieldComponents) => {
        switch (fieldConfig.type) {
          case 'input':
          case 'text':
          case 'email':
          case 'password':
          case 'search':
          case 'tel':
          case 'url':
            return <field.TextField {...fieldConfig} />;
          case 'number':
            return <field.NumberField {...fieldConfig} />;
          case 'textarea':
            return <field.TextareaField {...fieldConfig} />;
          case 'checkbox':
            return <field.CheckboxField {...fieldConfig} />;
          case 'switch':
            return <field.SwitchField {...fieldConfig} />;
          case 'select':
            return <field.SelectField {...fieldConfig} />;
          case 'combobox':
            return <field.ComboboxField {...fieldConfig} />;
          case 'combobox-multiple':
            return <field.MultiComboboxField {...fieldConfig} />;
          case 'radio':
            return <field.RadioField {...fieldConfig} />;
          case 'choice-card':
            return fieldConfig.selection === 'multiple' ? (
              <field.MultiChoiceCardField {...fieldConfig} />
            ) : (
              <field.ChoiceCardField {...fieldConfig} />
            );
          case 'slider':
            return <field.SliderField {...fieldConfig} />;
          case 'date-picker':
            return <field.DatePickerField {...fieldConfig} />;
          case 'custom-field':
            return <field.CustomField render={fieldConfig.render} />;
          default:
            return null;
        }
      }}
    </form.AppField>
  );
}

export function FormRenderer<TConfig extends Record<string, unknown>>({
  form,
  config,
  className,
}: Readonly<RendererProps<TConfig>>) {
  return (
    <FieldGroup className={className}>
      {Object.entries(config).map(([name, node]) => renderNode(form, name, node))}
    </FieldGroup>
  );
}
