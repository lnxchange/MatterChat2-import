import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Users } from "lucide-react";
import { getStatusColor } from "@/lib/utils";
import { Proposal } from "@/integrations/supabase/types";

interface MyProposalsProps {
  proposals: (Proposal & { jobs: { job_title: string; practice_area_required: string; } | null })[];
}

const MyProposals = ({ proposals }: MyProposalsProps) => {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center">
            <Users className="h-5 w-5 mr-2" />
            My Proposals
          </CardTitle>
          <Link to="/jobs?filter=my-proposals">
            <Button variant="ghost" size="sm">View All</Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        {proposals.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">
            You haven't submitted any proposals yet.
          </p>
        ) : (
          <div className="space-y-4">
            {proposals.map((proposal) => (
              <div key={proposal.id} className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex-1">
                  <h4 className="font-medium">{proposal.jobs?.job_title}</h4>
                  <p className="text-sm text-muted-foreground">{proposal.jobs?.practice_area_required}</p>
                  <p className="text-sm font-medium text-primary">
                    ${proposal.proposed_fee?.toLocaleString()}
                  </p>
                </div>
                <Badge variant={getStatusColor(proposal.proposal_status)}>
                  {proposal.proposal_status.replace('_', ' ')}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default MyProposals;
