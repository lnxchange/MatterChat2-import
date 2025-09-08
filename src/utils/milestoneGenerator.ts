
import { Milestone } from "@/types/domains/milestone.types";

export interface MilestoneGenerationOptions {
  jobId: string;
  fixedBudget: number;
  strategy: string;
  upfrontPercentage?: number;
  preferredStartDate?: string;
  timelineDeadline?: string;
  estimatedDeliveryDate?: string;
}

/**
 * Generate milestones based on the breakdown strategy
 */
export const generateMilestonesForStrategy = (options: MilestoneGenerationOptions): Milestone[] => {
  const { jobId, fixedBudget, strategy, upfrontPercentage, preferredStartDate, timelineDeadline, estimatedDeliveryDate } = options;
  const milestones: Milestone[] = [];
  
  switch (strategy) {
    case 'single_payment_at_completion':
      milestones.push({
        title: "Project Completion",
        description: "100% of fixed budget due upon project completion",
        amount: fixedBudget,
        due_date: timelineDeadline || estimatedDeliveryDate,
        order_index: 1,
        milestone_type: 'deliverable'
      });
      break;
      
    case '100%_upfront':
      milestones.push({
        title: "Full Upfront Payment",
        description: "100% of fixed budget due upon job acceptance",
        amount: fixedBudget,
        due_date: preferredStartDate || new Date().toISOString().split('T')[0],
        order_index: 1,
        milestone_type: 'payment_only'
      });
      break;
      
    case 'upfront_and_completion_split': {
      const upfrontPct = upfrontPercentage || 50;
      const upfrontAmount = fixedBudget * (upfrontPct / 100);
      const completionAmount = fixedBudget - upfrontAmount;
      
      milestones.push({
        title: `Upfront Payment (${upfrontPct}%)`,
        description: `${upfrontPct}% of fixed budget due upon job acceptance`,
        amount: upfrontAmount,
        due_date: preferredStartDate || new Date().toISOString().split('T')[0],
        order_index: 1,
        milestone_type: 'payment_only'
      }, {
        title: `Final Payment (${100 - upfrontPct}%)`,
        description: `${100 - upfrontPct}% of fixed budget due upon project completion`,
        amount: completionAmount,
        due_date: timelineDeadline || estimatedDeliveryDate,
        order_index: 2,
        milestone_type: 'deliverable'
      });
      break;
    }
      
    case 'custom_milestones':
      // Custom milestones should be provided separately, not generated
      break;
      
    default:
      // Default to single payment at completion for unknown strategies
      milestones.push({
        title: "Project Completion",
        description: "100% of fixed budget due upon project completion",
        amount: fixedBudget,
        due_date: timelineDeadline || estimatedDeliveryDate,
        order_index: 1,
        milestone_type: 'deliverable'
      });
  }
  
  return milestones;
};

/**
 * Convert generated milestones to database format
 */
export const prepareMilestonesForDatabase = (jobId: string, milestones: Milestone[]) => {
  return milestones.map(milestone => ({
    job_id: jobId,
    title: milestone.title,
    description: milestone.description,
    amount: milestone.amount,
    percentage: milestone.percentage,
    due_date: milestone.due_date,
    order_index: milestone.order_index,
    milestone_type: milestone.milestone_type,
    status: 'pending'
  }));
};
