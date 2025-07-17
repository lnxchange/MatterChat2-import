import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Link } from "react-router-dom";
import { ArrowLeft, Save, Upload, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import Navigation from "@/components/Navigation";
import MemberSelector from "@/components/MemberSelector";
import { JobMutations } from "@/lib/api/mutations/jobMutations";
import { CreateJobRequest } from "@/types/domains";

const PostJob = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    job_title: "",
    job_description: "",
    practice_area_required: "",
    matter_type: "",
    your_reference: "",
    scope: "",
    budget_type: "hourly" as "hourly" | "fixed_price" | "open_to_offer",
    hourly_min: "",
    hourly_max: "",
    fixed_min: "",
    fixed_max: "",
    timeline_deadline: "",
    urgency_level: "standard" as "urgent" | "standard" | "flexible",
    required_skills: "",
    location_requirements: "Remote",
    preferred_start_date: new Date().toISOString().split('T')[0], // Set to today's date
    special_requirements: "",
    client_industry: "",
    matter_complexity: "moderate" as "simple" | "moderate" | "complex" | "highly_complex" | "unknown",
    document_requirements: "",
    payment_terms: "Net 30",
    distribution_method: "jobs_board" as "selected_members" | "jobs_board" | "both",
    selected_members: [] as string[],
    post_to_jobs_board: false,
    documents: [] as File[],
    job_expiry: "no_expiry" as "no_expiry" | "7_days" | "14_days" | "30_days" | "60_days"
  });

  const handleInputChange = (field: string, value: string | boolean | File[] | string[]) => {
    setFormData(prev => ({ 
      ...prev, 
      [field]: field === 'post_to_jobs_board' ? value === 'true' || value === true : value 
    }));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setFormData(prev => ({ ...prev, documents: [...prev.documents, ...files] }));
  };

  const removeDocument = (index: number) => {
    setFormData(prev => ({
      ...prev,
      documents: prev.documents.filter((_, i) => i !== index)
    }));
  };

  const getPaymentTermsOptions = () => {
    const baseOptions = ["Net 7", "Net 14", "Net 30", "Net 60", "Net 90", "Monthly", "Quarterly"];
    const fixedPriceOptions = ["Due on Receipt", "50% Upfront", "100% Upfront"];
    
    if (formData.budget_type === "fixed_price") {
      return [...baseOptions, ...fixedPriceOptions];
    }
    return baseOptions;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setLoading(true);
    try {
      // Validation
      if (!formData.job_title || !formData.job_description || !formData.practice_area_required || !formData.scope) {
        throw new Error("Please fill in all required fields");
      }

      if (formData.distribution_method === "selected_members" && formData.selected_members.length === 0) {
        throw new Error("Please select at least one member to send the job to");
      }

      // Calculate timeout date based on expiry selection
      let timeout_date = null;
      let auto_timeout_hours = null;
      
      if (formData.job_expiry !== "no_expiry") {
        const hoursMap = {
          "7_days": 7 * 24,
          "14_days": 14 * 24,
          "30_days": 30 * 24,
          "60_days": 60 * 24
        };
        
        auto_timeout_hours = hoursMap[formData.job_expiry as keyof typeof hoursMap];
        const now = new Date();
        timeout_date = new Date(now.getTime() + auto_timeout_hours * 60 * 60 * 1000);
      }

      // Map the new form structure to database fields
      const jobData = {
        job_title: formData.job_title,
        job_description: formData.job_description,
        practice_area_required: formData.practice_area_required,
        matter_type: formData.matter_type || null,
        client_name_coded: formData.your_reference || null,
        urgency_level: formData.urgency_level,
        required_skills: formData.required_skills ? formData.required_skills.split(',').map(s => s.trim()) : [],
        location_requirements: formData.location_requirements || null,
        preferred_start_date: formData.preferred_start_date || null,
        special_requirements: formData.special_requirements || null,
        client_industry: formData.client_industry || null,
        matter_complexity: formData.matter_complexity === "unknown" ? "moderate" : formData.matter_complexity,
        document_requirements: formData.document_requirements || null,
        timeline_deadline: formData.timeline_deadline || null,
        posted_by: user.id,
        confidentiality_level: "medium" as const,
        communication_preferences: null,
        estimated_hours: null,
        distribution_method: formData.distribution_method,
        auto_timeout_hours,
        timeout_date,
        // Payment information
        payment_type: formData.budget_type,
        payment_terms: formData.payment_terms,
        // Handle budget and hourly rate fields based on type
        budget_range_min: formData.budget_type === "fixed_price" && formData.fixed_min ? parseInt(formData.fixed_min) : null,
        budget_range_max: formData.budget_type === "fixed_price" && formData.fixed_max ? parseInt(formData.fixed_max) : null,
        hourly_rate_min: formData.budget_type === "hourly" && formData.hourly_min ? parseInt(formData.hourly_min) : null,
        hourly_rate_max: formData.budget_type === "hourly" && formData.hourly_max ? parseInt(formData.hourly_max) : null,
      };

      const jobResult = await JobMutations.createJob(jobData as CreateJobRequest, user.id);

      // If sending to selected members, create job distributions
      if (formData.distribution_method === "selected_members" || formData.distribution_method === "both") {
        const distributions = formData.selected_members.map(memberId => ({
          job_id: jobResult.id,
          member_id: memberId
        }));

        try {
          await JobMutations.createJobDistributions(distributions);
        } catch (distributionError) {

          console.error('Error creating job distributions:', distributionError);
          // Don't fail the whole operation, just log the error
        }
      }

      toast({
        title: "Job Posted Successfully!",
        description: formData.distribution_method === "selected_members" 
          ? `Your job has been sent to ${formData.selected_members.length} selected members.`
          : formData.distribution_method === "both"
          ? `Your job has been posted to the jobs board and sent to ${formData.selected_members.length} selected members.`
          : "Your job has been posted to the jobs board.",
      });

      navigate('/dashboard');
    } catch (error) {
      console.error('Error posting job:', error);
      toast({
        title: "Error Posting Job",
        description: error instanceof Error ? error.message : "There was an error posting your job. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user) {
      navigate("/auth");
    }
  }, [user, navigate]);

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <div className="max-w-4xl mx-auto px-3 sm:px-6 py-8">
        <div className="mb-8">
          <Link to="/dashboard" className="inline-flex items-center text-muted-foreground hover:text-foreground mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Link>
          <h1 className="text-3xl font-bold mb-2">Post a New Job</h1>
          <p className="text-muted-foreground">Create a detailed brief for legal professionals to review and submit proposals</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="space-y-8">
            {/* Basic Information */}
            <Card>
              <CardHeader>
                <CardTitle>Basic Information</CardTitle>
                <CardDescription>Provide essential details about the legal matter</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="job_title">Job Title *</Label>
                  <Input
                    id="job_title"
                    value={formData.job_title}
                    onChange={(e) => handleInputChange('job_title', e.target.value)}
                    placeholder="e.g., Commercial Contract Review and Negotiation"
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="job_description">Job Description *</Label>
                  <Textarea
                    id="job_description"
                    value={formData.job_description}
                    onChange={(e) => handleInputChange('job_description', e.target.value)}
                    placeholder="Provide a detailed description of the legal matter, background, and requirements..."
                    rows={6}
                    required
                  />
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="practice_area_required">Practice Area Required *</Label>
                    <Select value={formData.practice_area_required} onValueChange={(value) => handleInputChange('practice_area_required', value)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select practice area" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Commercial Law">Commercial Law</SelectItem>
                        <SelectItem value="Corporate Law">Corporate Law</SelectItem>
                        <SelectItem value="Employment Law">Employment Law</SelectItem>
                        <SelectItem value="Property Law">Property Law</SelectItem>
                        <SelectItem value="Litigation">Litigation</SelectItem>
                        <SelectItem value="Family Law">Family Law</SelectItem>
                        <SelectItem value="Criminal Law">Criminal Law</SelectItem>
                        <SelectItem value="Immigration Law">Immigration Law</SelectItem>
                        <SelectItem value="Intellectual Property">Intellectual Property</SelectItem>
                        <SelectItem value="Tax Law">Tax Law</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="matter_type">Matter Type</Label>
                    <Input
                      id="matter_type"
                      value={formData.matter_type}
                      onChange={(e) => handleInputChange('matter_type', e.target.value)}
                      placeholder="e.g., Contract drafting, Due diligence, Court appearance"
                    />
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="your_reference">Your Reference</Label>
                    <Input
                      id="your_reference"
                      value={formData.your_reference}
                      onChange={(e) => handleInputChange('your_reference', e.target.value)}
                      placeholder="e.g., Matter ID, Case Number, Internal Reference"
                    />
                  </div>

                  <div>
                    <Label htmlFor="scope">Scope *</Label>
                    <Select value={formData.scope} onValueChange={(value) => handleInputChange('scope', value)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select project scope" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="large">Large - Assistance on substantial projects with unpredictable timelines/costs</SelectItem>
                        <SelectItem value="medium">Medium - Well-defined projects requiring substantial work (2+ weeks)</SelectItem>
                        <SelectItem value="small">Small - Projects deliverable within 2 weeks or quick tasks</SelectItem>
                        <SelectItem value="ongoing">Ongoing Work</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Budget & Timeline */}
            <Card>
              <CardHeader>
                <CardTitle>Budget & Timeline</CardTitle>
                <CardDescription>Specify budget type, payment terms, and project timeline</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="budget_type">Budget Type *</Label>
                  <Select value={formData.budget_type} onValueChange={(value) => handleInputChange('budget_type', value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hourly">Hourly</SelectItem>
                      <SelectItem value="fixed_price">Fixed Price</SelectItem>
                      <SelectItem value="open_to_offer">Open to Offer</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {formData.budget_type === "hourly" && (
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="hourly_min">Minimum Rate (AUD/hour)</Label>
                      <Input
                        id="hourly_min"
                        type="number"
                        value={formData.hourly_min}
                        onChange={(e) => handleInputChange('hourly_min', e.target.value)}
                        placeholder="150"
                      />
                    </div>
                    <div>
                      <Label htmlFor="hourly_max">Maximum Rate (AUD/hour)</Label>
                      <Input
                        id="hourly_max"
                        type="number"
                        value={formData.hourly_max}
                        onChange={(e) => handleInputChange('hourly_max', e.target.value)}
                        placeholder="300"
                      />
                    </div>
                  </div>
                )}

                {formData.budget_type === "fixed_price" && (
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="fixed_min">Minimum Budget (AUD)</Label>
                      <Input
                        id="fixed_min"
                        type="number"
                        value={formData.fixed_min}
                        onChange={(e) => handleInputChange('fixed_min', e.target.value)}
                        placeholder="5000"
                      />
                    </div>
                    <div>
                      <Label htmlFor="fixed_max">Maximum Budget (AUD)</Label>
                      <Input
                        id="fixed_max"
                        type="number"
                        value={formData.fixed_max}
                        onChange={(e) => handleInputChange('fixed_max', e.target.value)}
                        placeholder="15000"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <Label htmlFor="payment_terms">Payment Terms</Label>
                  <Select value={formData.payment_terms} onValueChange={(value) => handleInputChange('payment_terms', value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {getPaymentTermsOptions().map((term) => (
                        <SelectItem key={term} value={term}>{term}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="preferred_start_date">Preferred Start Date</Label>
                    <Input
                      id="preferred_start_date"
                      type="date"
                      value={formData.preferred_start_date}
                      onChange={(e) => handleInputChange('preferred_start_date', e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="timeline_deadline">Deadline</Label>
                    <Input
                      id="timeline_deadline"
                      type="date"
                      value={formData.timeline_deadline}
                      onChange={(e) => handleInputChange('timeline_deadline', e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid md:grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="urgency_level">Urgency Level</Label>
                    <Select value={formData.urgency_level} onValueChange={(value) => handleInputChange('urgency_level', value)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="urgent">Urgent (1-5 business days) - Immediate legal needs</SelectItem>
                        <SelectItem value="standard">Standard (5+ business days) - Ongoing or complex matters</SelectItem>
                        <SelectItem value="flexible">Flexible - No specific timeframe</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="matter_complexity">Matter Complexity</Label>
                    <Select value={formData.matter_complexity} onValueChange={(value) => handleInputChange('matter_complexity', value)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="simple">Simple</SelectItem>
                        <SelectItem value="moderate">Moderate</SelectItem>
                        <SelectItem value="complex">Complex</SelectItem>
                        <SelectItem value="highly_complex">Highly Complex</SelectItem>
                        <SelectItem value="unknown">Unknown</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="job_expiry">Job Expiry</Label>
                    <Select value={formData.job_expiry} onValueChange={(value) => handleInputChange('job_expiry', value)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="no_expiry">No expiry (open until cancelled)</SelectItem>
                        <SelectItem value="7_days">7 days</SelectItem>
                        <SelectItem value="14_days">14 days</SelectItem>
                        <SelectItem value="30_days">30 days</SelectItem>
                        <SelectItem value="60_days">60 days</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Requirements & Documents */}
            <Card>
              <CardHeader>
                <CardTitle>Requirements & Documents</CardTitle>
                <CardDescription>Specify skills, location requirements, and attach relevant documents</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="required_skills">Required Skills (comma-separated)</Label>
                  <Input
                    id="required_skills"
                    value={formData.required_skills}
                    onChange={(e) => handleInputChange('required_skills', e.target.value)}
                    placeholder="contract negotiation, due diligence, regulatory compliance"
                  />
                </div>

                <div>
                  <Label htmlFor="location_requirements">Location Requirements</Label>
                  <Input
                    id="location_requirements"
                    value={formData.location_requirements}
                    onChange={(e) => handleInputChange('location_requirements', e.target.value)}
                    placeholder="Remote, Sydney CBD, Court appearances required"
                  />
                </div>

                <div>
                  <Label htmlFor="client_industry">Client Background</Label>
                  <Input
                    id="client_industry"
                    value={formData.client_industry}
                    onChange={(e) => handleInputChange('client_industry', e.target.value)}
                    placeholder="Technology, Healthcare, Manufacturing, Finance, Family, Individual"
                  />
                </div>

                <div>
                  <Label htmlFor="special_requirements">Special Requirements</Label>
                  <Textarea
                    id="special_requirements"
                    value={formData.special_requirements}
                    onChange={(e) => handleInputChange('special_requirements', e.target.value)}
                    placeholder="Any specific requirements, certifications, or preferences..."
                    rows={3}
                  />
                </div>

                <div>
                  <Label htmlFor="document_requirements">Document Requirements</Label>
                  <Textarea
                    id="document_requirements"
                    value={formData.document_requirements}
                    onChange={(e) => handleInputChange('document_requirements', e.target.value)}
                    placeholder="Types of documents that will be shared or required..."
                    rows={3}
                  />
                </div>

                <div>
                  <Label htmlFor="documents">Document Attachments</Label>
                  <div className="space-y-2">
                    <div className="flex items-center gap-3 min-h-[48px] p-2 border rounded-md">
                      <Input
                        id="documents"
                        type="file"
                        multiple
                        onChange={handleFileUpload}
                        className="flex-1 h-9 file:mr-4 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-primary file:text-primary-foreground hover:file:bg-primary/90"
                      />
                      <span className="text-sm text-muted-foreground whitespace-nowrap flex items-center h-9">
                        {formData.documents.length === 0 ? "No file chosen" : `${formData.documents.length} file(s) selected`}
                      </span>
                    </div>
                    {formData.documents.length > 0 && (
                      <div className="space-y-2">
                        {formData.documents.map((file, index) => (
                          <div key={index} className="flex items-center justify-between p-2 bg-muted rounded-md">
                            <span className="text-sm truncate">{file.name}</span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removeDocument(index)}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Distribution Method */}
            <Card>
              <CardHeader>
                <CardTitle>Distribution Method</CardTitle>
                <CardDescription>Choose how to distribute this job brief</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    <input
                      type="radio"
                      id="selected_members"
                      name="distribution_method"
                      value="selected_members"
                      checked={formData.distribution_method === "selected_members"}
                      onChange={(e) => handleInputChange('distribution_method', e.target.value)}
                      className="w-4 h-4 text-primary"
                    />
                    <Label htmlFor="selected_members">Send to selected members only</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input
                      type="radio"
                      id="jobs_board"
                      name="distribution_method"
                      value="jobs_board"
                      checked={formData.distribution_method === "jobs_board"}
                      onChange={(e) => handleInputChange('distribution_method', e.target.value)}
                      className="w-4 h-4 text-primary"
                    />
                    <Label htmlFor="jobs_board">Post to jobs board (visible to all members)</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input
                      type="radio"
                      id="both"
                      name="distribution_method"
                      value="both"
                      checked={formData.distribution_method === "both"}
                      onChange={(e) => handleInputChange('distribution_method', e.target.value)}
                      className="w-4 h-4 text-primary"
                    />
                    <Label htmlFor="both">Send to selected members AND post to jobs board</Label>
                  </div>
                </div>
                
                {(formData.distribution_method === "selected_members" || formData.distribution_method === "both") && (
                  <div className="space-y-4">
                    <Label>Select Members</Label>
                    <MemberSelector
                      selectedMembers={formData.selected_members}
                      onMembersChange={(memberIds) => handleInputChange('selected_members', memberIds)}
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Submit */}
            <div className="flex items-center justify-between">
              <Link to="/dashboard">
                <Button variant="outline">Cancel</Button>
              </Link>
              <Button type="submit" disabled={loading}>
                {loading ? (
                  <>
                    <Save className="h-4 w-4 mr-2 animate-spin" />
                    Posting Job...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    Post Job
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PostJob;

// Note: PostJob.tsx is now 647 lines long. Consider refactoring into smaller components for better maintainability.