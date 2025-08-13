import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

import { type BadgeProps } from "@/components/ui/badge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const getUrgencyColor = (urgency: string): BadgeProps['variant'] => {
  switch (urgency) {
    case 'urgent': return 'destructive';
    case 'high': return 'secondary';
    case 'medium': return 'outline';
    default: return 'outline';
  }
};

export const getStatusColor = (status: string): BadgeProps['variant'] => {
  switch (status) {
    case 'accepted': return 'default';
    case 'submitted': return 'secondary';
    case 'under_review': return 'outline';
    case 'rejected': return 'destructive';
    default: return 'outline';
  }
};
