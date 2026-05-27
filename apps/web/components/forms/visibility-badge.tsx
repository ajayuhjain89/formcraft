import { Globe, Link2, EyeOff, Archive } from "lucide-react";
import { Badge } from "~/components/ui/badge";

type Visibility = "PUBLIC" | "UNLISTED" | "UNPUBLISHED";

const MAP: Record<Visibility, { label: string; icon: typeof Globe; className: string }> = {
  PUBLIC: {
    label: "Public",
    icon: Globe,
    className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  },
  UNLISTED: {
    label: "Unlisted",
    icon: Link2,
    className: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
  },
  UNPUBLISHED: {
    label: "Draft",
    icon: EyeOff,
    className: "bg-muted text-muted-foreground",
  },
};

export function VisibilityBadge({
  visibility,
  archived,
}: {
  visibility: Visibility;
  archived?: boolean;
}) {
  if (archived) {
    return (
      <Badge variant="secondary" className="gap-1">
        <Archive className="size-3" /> Archived
      </Badge>
    );
  }
  const { label, icon: Icon, className } = MAP[visibility];
  return (
    <Badge variant="secondary" className={`gap-1 border-0 ${className}`}>
      <Icon className="size-3" /> {label}
    </Badge>
  );
}
