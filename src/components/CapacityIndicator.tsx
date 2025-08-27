import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface CapacityIndicatorProps {
  capacity?: number | null;
  lastUpdated?: string | null;
  className?: string;
}

const CAPACITY_LABELS: Record<number, string> = {
  1: "Seeking Opportunities",
  2: "Available for Collaboration",
  3: "Selective Availability",
  4: "Limited Availability",
  5: "At Capacity",
};

function getDotClass(level: number) {
  switch (level) {
    case 1:
      return "bg-primary"; // most available
    case 2:
      return "bg-primary/80";
    case 3:
      return "bg-primary/50";
    case 4:
      return "bg-secondary";
    case 5:
      return "bg-destructive";
    default:
      return "bg-muted";
  }
}

export function CapacityIndicator({ capacity, lastUpdated, className }: CapacityIndicatorProps) {
  if (!capacity || capacity < 1 || capacity > 5) return null;
  const label = CAPACITY_LABELS[capacity];
  const updated = lastUpdated ? new Date(lastUpdated) : null;
  const updatedText = updated ? updated.toLocaleString() : "Not available";

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-muted-foreground hover:text-foreground transition-colors",
            className
          )}
          aria-label={`Capacity: ${label}. Click to view last updated date.`}
        >
          <span className={cn("inline-block h-2 w-2 rounded-full", getDotClass(capacity))} />
          <span>{label}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-56" sideOffset={6}>
        <div className="text-sm">
          <div className="font-medium mb-1">Capacity details</div>
          <div className="text-muted-foreground">
            Level {capacity}: {label}
          </div>
          <div className="mt-2 text-muted-foreground">
            Last updated: {updatedText}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function getCapacityLabel(level?: number | null) {
  if (!level) return undefined;
  return CAPACITY_LABELS[level as 1 | 2 | 3 | 4 | 5];
}
