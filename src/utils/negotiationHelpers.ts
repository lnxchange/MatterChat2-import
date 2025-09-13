import type { JobResponseWithLawyer } from "@/types/domains/negotiation.types";
import { CounterOfferData } from "./jobResponseActions";

interface Change {
  field: string;
  old: string;
  new: string;
  label: string;
}

export const detectChanges = (oldResponse: JobResponseWithLawyer, newData: CounterOfferData): Change[] => {
  const changes: Change[] = [];
  
  if (oldResponse.payment_type !== newData.payment_type) {
    changes.push({
      field: "payment_type",
      old: oldResponse.payment_type,
      new: newData.payment_type,
      label: "Payment Type"
    });
  }
  
  if (oldResponse.proposed_rate?.toString() !== newData.proposed_rate) {
    changes.push({
      field: "proposed_rate",
      old: oldResponse.proposed_rate?.toString() || "",
      new: newData.proposed_rate,
      label: "Hourly Rate"
    });
  }
  
  if (oldResponse.fixed_price_amount?.toString() !== newData.fixed_price_amount) {
    changes.push({
      field: "fixed_price_amount",
      old: oldResponse.fixed_price_amount?.toString() || "",
      new: newData.fixed_price_amount,
      label: "Fixed Price"
    });
  }
  
  if (oldResponse.payment_terms !== newData.payment_terms) {
    changes.push({
      field: "payment_terms",
      old: oldResponse.payment_terms || "",
      new: newData.payment_terms,
      label: "Payment Terms"
    });
  }
  
  if (oldResponse.estimated_hours?.toString() !== newData.estimated_hours) {
    changes.push({
      field: "estimated_hours",
      old: oldResponse.estimated_hours?.toString() || "",
      new: newData.estimated_hours,
      label: "Estimated Hours"
    });
  }
  
  if (oldResponse.proposed_start_date !== newData.proposed_start_date) {
    changes.push({
      field: "proposed_start_date",
      old: oldResponse.proposed_start_date || "",
      new: newData.proposed_start_date,
      label: "Start Date"
    });
  }
  
  if (oldResponse.estimated_delivery_date !== newData.estimated_delivery_date) {
    changes.push({
      field: "estimated_delivery_date",
      old: oldResponse.estimated_delivery_date || "",
      new: newData.estimated_delivery_date,
      label: "Delivery Date"
    });
  }
  
  return changes;
};

export const formatChangeForNotification = (changes: Change[]) => {
  if (changes.length === 0) return "Terms updated";
  
  return changes.map(change => {
    if (change.field === "proposed_rate") {
      return `Rate: $${change.old}/hr → $${change.new}/hr`;
    }
    if (change.field === "fixed_price_amount") {
      return `Price: $${change.old} → $${change.new}`;
    }
    if (change.field === "payment_type") {
      return `Payment: ${change.old} → ${change.new}`;
    }
    if (change.field === "payment_terms") {
      return `Terms: ${change.old} → ${change.new}`;
    }
    return `${change.label}: ${change.old} → ${change.new}`;
  }).join(", ");
};

export const calculateTotalValue = (response: JobResponseWithLawyer) => {
  if (response.payment_type === "fixed_price") {
    return response.fixed_price_amount || 0;
  }
  if (response.payment_type === "hourly" && response.proposed_rate && response.estimated_hours) {
    return response.proposed_rate * response.estimated_hours;
  }
  return 0;
};