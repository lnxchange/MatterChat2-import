import { JobResponseWithLawyer } from "@/types/domains/negotiation.types";

interface PaymentProposalSectionProps {
  response: JobResponseWithLawyer;
}

const PaymentProposalSection = ({ response }: PaymentProposalSectionProps) => {
  return (
    <div className="bg-muted/50 p-4 rounded-lg">
      <h4 className="font-medium mb-3">Payment Proposal</h4>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Payment Type</p>
          <p className="font-medium capitalize">{response.payment_type}</p>
        </div>
        
        {response.payment_type === "hourly" ? (
          <div>
            <p className="text-sm text-muted-foreground">Hourly Rate</p>
            <p className="font-medium">${response.proposed_rate}/hour</p>
          </div>
        ) : (
          <div>
            <p className="text-sm text-muted-foreground">Fixed Price</p>
            <p className="font-medium">${response.fixed_price_amount?.toLocaleString()}</p>
          </div>
        )}
        
        {response.estimated_hours && (
          <div>
            <p className="text-sm text-muted-foreground">Estimated Hours</p>
            <p className="font-medium">{response.estimated_hours} hours</p>
          </div>
        )}
        
        {response.payment_terms && (
          <div>
            <p className="text-sm text-muted-foreground">Payment Terms</p>
            <p className="font-medium">{response.payment_terms}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default PaymentProposalSection;