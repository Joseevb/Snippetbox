import { FieldLegend } from '#/components/ui/field.tsx';

type FormLegendProps = {
  primary: React.ReactNode;
  secondary?: {
    label?: string;
    content: React.ReactNode;
  };
};

export function FormLegend({ primary, secondary }: Readonly<FormLegendProps>) {
  return (
    <FieldLegend className="flex items-end gap-5">
      {primary}
      {secondary && (
        <div className="flex flex-col">
          {secondary.label && <span className="text-xs opacity-80">{secondary.label}</span>}
          {secondary.content}
        </div>
      )}
    </FieldLegend>
  );
}
