import { FIELD_TYPE_META, type FieldType, type FieldConfig, type FieldOption } from "@repo/forms";

export function makeOption(label: string): FieldOption {
  return {
    id: crypto.randomUUID(),
    label,
    value: label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || crypto.randomUUID().slice(0, 6),
  };
}

export function defaultConfig(type: FieldType): FieldConfig {
  switch (type) {
    case "SINGLE_SELECT":
    case "MULTI_SELECT":
    case "DROPDOWN":
      return { options: [makeOption("Option 1"), makeOption("Option 2"), makeOption("Option 3")] };
    case "RATING":
      return { maxRating: 5, ratingIcon: "star" };
    default:
      return {};
  }
}

export interface BuilderField {
  id: string;
  type: FieldType;
  label: string;
  description: string | null;
  placeholder: string | null;
  required: boolean;
  position: number;
  pageIndex: number;
  config: FieldConfig;
  conditionalLogic: import("@repo/forms").ConditionalLogic | null;
}

export function newField(type: FieldType, position: number): BuilderField {
  return {
    id: crypto.randomUUID(),
    type,
    label: FIELD_TYPE_META[type].label,
    description: null,
    placeholder: null,
    required: false,
    position,
    pageIndex: 0,
    config: defaultConfig(type),
    conditionalLogic: null,
  };
}
