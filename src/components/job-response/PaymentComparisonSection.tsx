import { JobResponse } from "@/types/jobResponse";

interface PaymentComparisonSectionProps {
  job: any;
  response: JobResponse;
}

const PaymentComparisonSection = ({ job, response }: PaymentComparisonSectionProps) => {
  return (
    <div className="bg-muted/50 p-4 rounded-lg">
      <h4 className="font-medium mb-3">Payment Comparison</h4>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Job Requirements */}
        <div className="space-y-2">
          <h5 className="font-medium text-sm text-muted-foreground">Job Requirements</h5>
          <div className="space-y-1 text-sm">
            {job.payment_type && (
              <div>
                <span className="font-medium">Payment Type:</span> {
                  job.payment_type === 'hourly' ? 'Hourly Rate' : 
                  job.payment_type === 'fixed_price' ? 'Fixed Price' : 'Open to Offer'
                }
              </div>
            )}
            
            {job.payment_type === 'hourly' && job.hourly_rate_min && (
              <div>
                <span className="font-medium">Expected Rate:</span> ${job.hourly_rate_min.toLocaleString()}/hour
                {job.hourly_rate_max && ` - $${job.hourly_rate_max.toLocaleString()}/hour`}
              </div>
            )}
            
            {job.payment_type === 'fixed_price' && job.budget_range_min && (
              <div>
                <span className="font-medium">Budget Range:</span> ${job.budget_range_min?.toLocaleString()}
                {job.budget_range_max && ` - $${job.budget_range_max?.toLocaleString()}`}
              </div>
            )}
            
            {job.payment_terms && (
              <div>
                <span className="font-medium">Payment Terms:</span> {job.payment_terms}
              </div>
            )}
          </div>
        </div>

        {/* Response Proposal */}
        <div className="space-y-2">
          <h5 className="font-medium text-sm text-muted-foreground">Lawyer's Proposal</h5>
          <div className="space-y-1 text-sm">
            <div>
              <span className="font-medium">Payment Type:</span> {response.payment_type}
            </div>
            
            {response.payment_type === "hourly" && response.proposed_rate && (
              <div>
                <span className="font-medium">Proposed Rate:</span> ${response.proposed_rate}/hour
              </div>
            )}
            
            {response.payment_type === "fixed_price" && response.fixed_price_amount && (
              <div>
                <span className="font-medium">Fixed Price:</span> ${response.fixed_price_amount?.toLocaleString()}
              </div>
            )}
            
            {response.payment_terms && (
              <div>
                <span className="font-medium">Payment Terms:</span> {response.payment_terms}
              </div>
            )}
            
            {response.estimated_hours && (
              <div>
                <span className="font-medium">Estimated Hours:</span> {response.estimated_hours} hours
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PaymentComparisonSection;