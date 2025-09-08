import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useCreateChangeRequest } from "@/hooks/useMatterChangeRequests";
import type { MatterChangeType, ChangePayload } from "@/types/domains/matter-change.types";
import { DollarSign, FileText, Users, Calendar } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
const changeRequestSchema = z.object({
  changeType: z.enum(['matter_details', 'payment_milestones', 'billing_terms', 'participants']),
  reason: z.string().min(10, "Please provide a detailed reason for this change"),
  impactDescription: z.string().optional(),
  // Matter details changes
  title: z.string().optional(),
  description: z.string().optional(),
  billingType: z.string().optional(),
  hourlyRate: z.number().optional(),
  estimatedCompletionDate: z.string().optional(),
  // Billing terms changes
  paymentTerms: z.string().optional(),
});

type FormData = z.infer<typeof changeRequestSchema>;

interface ProposeChangeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  matterId: string;
  currentMatter: {
    title: string;
    description: string;
    billing_type?: string;
    payment_terms?: string;
    hourly_rate?: number;
    estimated_completion_date?: string;
  };
}

const changeTypeIcons = {
  matter_details: FileText,
  payment_milestones: DollarSign,
  billing_terms: DollarSign,
  participants: Users,
};

const changeTypeLabels = {
  matter_details: "Matter Details",
  payment_milestones: "Payment Milestones",
  billing_terms: "Billing Terms",
  participants: "Team Members",
};

export function ProposeChangeDialog({
  open,
  onOpenChange,
  matterId,
  currentMatter,
}: ProposeChangeDialogProps) {
  const [selectedType, setSelectedType] = useState<MatterChangeType | null>(null);
  const createChangeRequest = useCreateChangeRequest();
  const { toast } = useToast();
  const form = useForm<FormData>({
    resolver: zodResolver(changeRequestSchema),
    defaultValues: {
      reason: "",
      impactDescription: "",
    },
  });

  const watchedType = form.watch("changeType");

  React.useEffect(() => {
    setSelectedType(watchedType || null);
  }, [watchedType]);

  const onSubmit = async (data: FormData) => {
    const changes: Record<string, string | number> = {};

    // Build changes object based on change type
    switch (data.changeType) {
      case 'matter_details':
        if (data.title && data.title !== currentMatter.title) {
          changes.title = data.title;
        }
        if (data.description && data.description !== currentMatter.description) {
          changes.description = data.description;
        }
        if (data.billingType && data.billingType !== currentMatter.billing_type) {
          changes.billing_type = data.billingType;
        }
        if (data.hourlyRate && data.hourlyRate !== currentMatter.hourly_rate) {
          changes.hourly_rate = data.hourlyRate;
        }
        if (data.estimatedCompletionDate && data.estimatedCompletionDate !== currentMatter.estimated_completion_date) {
          changes.estimated_completion_date = data.estimatedCompletionDate;
        }
        break;
      case 'billing_terms':
        if (data.paymentTerms && data.paymentTerms !== currentMatter.payment_terms) {
          changes.payment_terms = data.paymentTerms;
        }
        break;
      // Add more cases for milestones and participants when needed
    }

    const changePayload: ChangePayload = {
      type: data.changeType,
      changes,
      reason: data.reason,
      impact_description: data.impactDescription,
    };

    try {
      await createChangeRequest.mutateAsync({
        matter_id: matterId,
        change_payload: changePayload,
      });
      toast({
        title: "Change request submitted",
        description: "Your request has been sent for review.",
      });
      // Reset form and close dialog
      form.reset();
      onOpenChange(false);
    } catch (error) {
      console.error('Error creating change request:', error);
      toast({
        title: "Submission failed",
        description: "We couldn't submit your change request. Please try again.",
        variant: "destructive",
      });
    }
  };

  const getCurrentValue = (field: string) => {
    switch (field) {
      case 'title':
        return currentMatter.title;
      case 'description':
        return currentMatter.description;
      case 'billing_type':
        return currentMatter.billing_type || 'Not set';
      case 'payment_terms':
        return currentMatter.payment_terms || 'Not set';
      case 'hourly_rate':
        return currentMatter.hourly_rate ? `$${currentMatter.hourly_rate}/hour` : 'Not set';
      case 'estimated_completion_date':
        return currentMatter.estimated_completion_date 
          ? new Date(currentMatter.estimated_completion_date).toLocaleDateString()
          : 'Not set';
      default:
        return 'Not available';
    }
  };

  const renderChangeTypeFields = () => {
    if (!selectedType) return null;

    const Icon = changeTypeIcons[selectedType];

    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4" />
          <h4 className="font-medium">{changeTypeLabels[selectedType]} Changes</h4>
        </div>
        
        {selectedType === 'matter_details' && (
          <div className="space-y-4">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Matter Title</FormLabel>
                  <FormControl>
                    <Input placeholder={currentMatter.title} {...field} />
                  </FormControl>
                  <FormDescription>
                    Current: <Badge variant="outline">{getCurrentValue('title')}</Badge>
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder={currentMatter.description}
                      className="min-h-[80px]"
                      {...field} 
                    />
                  </FormControl>
                  <FormDescription>
                    Current: <Badge variant="outline" className="max-w-xs truncate">
                      {getCurrentValue('description')}
                    </Badge>
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="billingType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Billing Type</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select billing type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="hourly">Hourly</SelectItem>
                      <SelectItem value="fixed_price">Fixed Price</SelectItem>
                      <SelectItem value="retainer">Retainer</SelectItem>
                      <SelectItem value="contingency">Contingency</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    Current: <Badge variant="outline">{getCurrentValue('billing_type')}</Badge>
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="hourlyRate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Hourly Rate ($)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      placeholder="Enter hourly rate"
                      {...field}
                      onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)}
                    />
                  </FormControl>
                  <FormDescription>
                    Current: <Badge variant="outline">{getCurrentValue('hourly_rate')}</Badge>
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="estimatedCompletionDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Estimated Completion Date</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormDescription>
                    Current: <Badge variant="outline">{getCurrentValue('estimated_completion_date')}</Badge>
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        )}

        {selectedType === 'billing_terms' && (
          <div className="space-y-4">
            <FormField
              control={form.control}
              name="paymentTerms"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Payment Terms</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select payment terms" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="net_15">Net 15</SelectItem>
                      <SelectItem value="net_30">Net 30</SelectItem>
                      <SelectItem value="net_60">Net 60</SelectItem>
                      <SelectItem value="immediate">Due on Receipt</SelectItem>
                      <SelectItem value="milestone_based">Milestone Based</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    Current: <Badge variant="outline">{getCurrentValue('payment_terms')}</Badge>
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        )}

        {selectedType === 'payment_milestones' && (
          <div className="p-4 border rounded-lg bg-muted/20">
            <p className="text-sm text-muted-foreground">
              Milestone management interface will be implemented in the next phase.
            </p>
          </div>
        )}

        {selectedType === 'participants' && (
          <div className="p-4 border rounded-lg bg-muted/20">
            <p className="text-sm text-muted-foreground">
              Team member management interface will be implemented in the next phase.
            </p>
          </div>
        )}
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Propose Matter Change</DialogTitle>
          <DialogDescription>
            Request changes to matter details, billing terms, milestones, or team members. 
            All changes require approval from relevant parties.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="changeType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Change Type</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select what you want to change" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="matter_details">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4" />
                          Matter Details
                        </div>
                      </SelectItem>
                      <SelectItem value="billing_terms">
                        <div className="flex items-center gap-2">
                          <DollarSign className="h-4 w-4" />
                          Billing Terms
                        </div>
                      </SelectItem>
                      <SelectItem value="payment_milestones">
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4" />
                          Payment Milestones
                        </div>
                      </SelectItem>
                      <SelectItem value="participants">
                        <div className="flex items-center gap-2">
                          <Users className="h-4 w-4" />
                          Team Members
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {selectedType && (
              <>
                <Separator />
                {renderChangeTypeFields()}
              </>
            )}

            <Separator />

            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason for Change *</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Explain why this change is necessary..."
                      className="min-h-[100px]"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    Provide a clear justification for this change request
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="impactDescription"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Impact Description</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Describe how this change will affect the matter..."
                      className="min-h-[80px]"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    Optional: Explain the expected impact of this change
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => onOpenChange(false)}
                disabled={createChangeRequest.isPending}
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={createChangeRequest.isPending}
              >
                {createChangeRequest.isPending ? 'Submitting...' : 'Submit Change Request'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}