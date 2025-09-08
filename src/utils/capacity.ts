export const CAPACITY_LABELS: Record<number, string> = {
  1: "Seeking Opportunities",
  2: "Available for Collaboration",
  3: "Selective Availability",
  4: "Limited Availability",
  5: "At Capacity",
};

export function getCapacityLabel(level?: number | null) {
  if (!level) return undefined;
  return CAPACITY_LABELS[level as 1 | 2 | 3 | 4 | 5];
}
