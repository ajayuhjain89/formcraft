/**
 * The canonical set of field types supported by the form builder.
 * This list is the single source of truth shared by the DB enum, the builder
 * palette, the renderer, and the dynamic validator.
 */
export const FIELD_TYPES = [
  "SHORT_TEXT",
  "LONG_TEXT",
  "EMAIL",
  "NUMBER",
  "SINGLE_SELECT",
  "MULTI_SELECT",
  "CHECKBOX",
  "RATING",
  "DATE",
  "DROPDOWN",
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];

export interface FieldTypeMeta {
  label: string;
  description: string;
  /** lucide-react icon name (resolved on the web side). */
  icon: string;
  /** Choice-based types render a list of options. */
  isChoice: boolean;
  /** Whether the builder shows the option editor. */
  hasOptions: boolean;
  group: "text" | "choice" | "number" | "date";
}

export const FIELD_TYPE_META: Record<FieldType, FieldTypeMeta> = {
  SHORT_TEXT: {
    label: "Short text",
    description: "A single line of text",
    icon: "Type",
    isChoice: false,
    hasOptions: false,
    group: "text",
  },
  LONG_TEXT: {
    label: "Long text",
    description: "A multi-line paragraph",
    icon: "AlignLeft",
    isChoice: false,
    hasOptions: false,
    group: "text",
  },
  EMAIL: {
    label: "Email",
    description: "A validated email address",
    icon: "Mail",
    isChoice: false,
    hasOptions: false,
    group: "text",
  },
  NUMBER: {
    label: "Number",
    description: "A numeric value with optional range",
    icon: "Hash",
    isChoice: false,
    hasOptions: false,
    group: "number",
  },
  SINGLE_SELECT: {
    label: "Single select",
    description: "Choose exactly one option",
    icon: "CircleDot",
    isChoice: true,
    hasOptions: true,
    group: "choice",
  },
  MULTI_SELECT: {
    label: "Multi select",
    description: "Choose one or more options",
    icon: "ListChecks",
    isChoice: true,
    hasOptions: true,
    group: "choice",
  },
  CHECKBOX: {
    label: "Checkbox",
    description: "A single yes/no consent toggle",
    icon: "SquareCheck",
    isChoice: false,
    hasOptions: false,
    group: "choice",
  },
  RATING: {
    label: "Rating",
    description: "A star/scale rating",
    icon: "Star",
    isChoice: false,
    hasOptions: false,
    group: "number",
  },
  DATE: {
    label: "Date",
    description: "A calendar date",
    icon: "Calendar",
    isChoice: false,
    hasOptions: false,
    group: "date",
  },
  DROPDOWN: {
    label: "Dropdown",
    description: "Choose one option from a dropdown",
    icon: "ChevronDown",
    isChoice: true,
    hasOptions: true,
    group: "choice",
  },
};

export const CHOICE_FIELD_TYPES: ReadonlySet<FieldType> = new Set(
  FIELD_TYPES.filter((t) => FIELD_TYPE_META[t].hasOptions),
);
