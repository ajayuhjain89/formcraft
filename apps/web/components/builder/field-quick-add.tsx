"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { FIELD_TYPES, FIELD_TYPE_META, type FieldType } from "@repo/forms";
import { FIELD_ICONS } from "~/lib/field-icons";
import { Button } from "~/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "~/components/ui/popover";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "~/components/ui/command";

export function FieldQuickAdd({
  onAdd,
  trigger,
  align = "start",
}: {
  onAdd: (type: FieldType) => void;
  trigger?: React.ReactNode;
  align?: "start" | "center" | "end";
}) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {trigger ?? (
          <Button variant="outline" className="gap-2">
            <Plus className="size-4" /> Add field
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent align={align} className="w-72 p-0" sideOffset={8}>
        <Command>
          <CommandInput placeholder="Search field types…" />
          <CommandList>
            <CommandEmpty>No matching field type.</CommandEmpty>
            <CommandGroup>
              {FIELD_TYPES.map((t) => {
                const meta = FIELD_TYPE_META[t];
                const Icon = FIELD_ICONS[t];
                return (
                  <CommandItem
                    key={t}
                    value={`${meta.label} ${meta.description} ${t}`}
                    onSelect={() => {
                      onAdd(t);
                      setOpen(false);
                    }}
                    className="gap-3 py-2"
                  >
                    <Icon className="text-muted-foreground size-4" />
                    <div>
                      <p className="text-sm font-medium">{meta.label}</p>
                      <p className="text-muted-foreground text-xs">{meta.description}</p>
                    </div>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
