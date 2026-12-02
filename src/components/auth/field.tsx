import { TextField } from "@/components/ui/text-field";

export function Field(
  props: {
    id: string;
    label: string;
    name: string;
    type?: string;
    autoComplete?: string;
    inputMode?: "numeric" | "tel" | "email" | "text";
    defaultValue?: string;
    value?: string;
    onChange?: (value: string) => void;
    onFocus?: () => void;
    describedBy?: string;
    invalid?: boolean;
    errors?: string[];
  },
) {
  return <TextField required {...props} />;
}
