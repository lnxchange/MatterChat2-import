import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Briefcase, Eye, Send, MessageSquare, X } from "lucide-react";

interface Job {
  job_status: 'posted' | 'cancelled';
  posted_by: string;
}

interface User {
  id: string;
}

interface JobActionsCardProps {
  job: Job;
  user: User;
  isJobAccepted: boolean;
  responseCount: number;
  userHasResponded: boolean;
  cancellingJob: boolean;
  onCancelJob: () => void;
  onShowMessage: () => void;
  onNavigateToResponses: () => void;
  onNavigateToResponse: () => void;
}

export const JobActionsCard = ({ 
  job, 
  user, 
  isJobAccepted, 
  responseCount, 
  userHasResponded,
  cancellingJob,
  onCancelJob,
  onShowMessage,
  onNavigateToResponses,
  onNavigateToResponse
}: JobActionsCardProps) => {
  const canCancelJob = job.job_status === 'posted' && job.posted_by === user?.id;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">
          {job.posted_by === user?.id ? "Manage Job" : isJobAccepted ? "Matter Status" : "Apply Now"}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {job.posted_by === user?.id ? (
          // Job poster view
          <>
            {isJobAccepted ? (
              <div className="text-center space-y-3">
                <div className="flex items-center justify-center space-x-2 text-green-600">
                  <Briefcase className="h-5 w-5" />
                  <span className="font-medium">Active Matter</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  This job has been accepted and is now an active matter.
                </p>
              </div>
            ) : (
              <>
                <Button 
                  className="w-full"
                  onClick={onNavigateToResponses}
                  disabled={job.job_status === 'cancelled'}
                >
                  <Eye className="h-4 w-4 mr-2" />
                  View Responses ({responseCount})
                </Button>
                
                {canCancelJob && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="destructive" className="w-full">
                        <X className="h-4 w-4 mr-2" />
                        Cancel Job
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Cancel Job</AlertDialogTitle>
                        <AlertDialogDescription>
                          Are you sure you want to cancel this job? This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Keep Job</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={onCancelJob}
                          disabled={cancellingJob}
                          className="bg-destructive text-destructive-foreground"
                        >
                          {cancellingJob ? "Cancelling..." : "Cancel Job"}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}
              </>
            )}
          </>
        ) : (
          // Regular user view
          <>
            {isJobAccepted ? (
              <div className="text-center space-y-3">
                <div className="flex items-center justify-center space-x-2 text-green-600">
                  <Briefcase className="h-5 w-5" />
                  <span className="font-medium">Position Filled</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  This position has been filled and is no longer accepting applications.
                </p>
              </div>
            ) : job.job_status === 'cancelled' ? (
              <div className="text-center space-y-3">
                <div className="flex items-center justify-center space-x-2 text-muted-foreground">
                  <X className="h-5 w-5" />
                  <span className="font-medium">Job Cancelled</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  This job has been cancelled by the poster.
                </p>
              </div>
            ) : (
              <>
                {userHasResponded ? (
                  <Button 
                    className="w-full"
                    onClick={onNavigateToResponse}
                  >
                    <Eye className="h-4 w-4 mr-2" />
                    View My Response
                  </Button>
                ) : (
                  <Button 
                    className="w-full"
                    onClick={onNavigateToResponse}
                  >
                    <Send className="h-4 w-4 mr-2" />
                    Submit Response
                  </Button>
                )}
                
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={onShowMessage}
                >
                  <MessageSquare className="h-4 w-4 mr-2" />
                  Message Poster
                </Button>
              </>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
};