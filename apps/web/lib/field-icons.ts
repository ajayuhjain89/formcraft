import {
  Type,
  AlignLeft,
  Mail,
  Hash,
  CircleDot,
  ListChecks,
  SquareCheck,
  Star,
  Calendar,
  ChevronDown,
  type LucideIcon,
} from "lucide-react";
import type { FieldType } from "@repo/forms";

export const FIELD_ICONS: Record<FieldType, LucideIcon> = {
  SHORT_TEXT: Type,
  LONG_TEXT: AlignLeft,
  EMAIL: Mail,
  NUMBER: Hash,
  SINGLE_SELECT: CircleDot,
  MULTI_SELECT: ListChecks,
  CHECKBOX: SquareCheck,
  RATING: Star,
  DATE: Calendar,
  DROPDOWN: ChevronDown,
};
