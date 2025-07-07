import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link } from "react-router-dom";
import { Scale, ArrowLeft, Save } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const PostJob = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    job_title: "",
    job_description: "",
    practice_area_required: "",
    matter_type: "",
    client_name_coded: "",
    budget_range_min: "",
    budget_range_max: "",
    timeline_deadline: "",
    urgency_level: "medium" as const,
    required_skills: "",
    location_requirements: "",
    confidentiality_level: "medium" as const,
    estimated_hours: "",
    preferred_start_date: "",
    special_requirements: "",
    client_industry: "",
    matter_complexity: "moderate" as const,
    document_requirements: "",
    communication_preferences: "",
    distribution_method: "selected_members" as "selected_members" | "jobs_board",
    selected_members: [] as string[],
    post_to_jobs_board: false
  });

  const handleInputChange = (field: string, value: string | boolean) => {
    setFormData(prev => ({ 
      ...prev, 
      [field]: field === 'post_to_jobs_board' ? value === 'true' || value === true : value 
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setLoading(true);
    try {
      const jobData = {
        ...formData,
        posted_by: user.id,
        budget_range_min: formData.budget_range_min ? parseInt(formData.budget_range_min) : null,
        budget_range_max: formData.budget_range_max ? parseInt(formData.budget_range_max) : null,
        estimated_hours: formData.estimated_hours ? parseInt(formData.estimated_hours) : null,
        timeline_deadline: formData.timeline_deadline || null,
        preferred_start_date: formData.preferred_start_date || null,
        required_skills: formData.required_skills ? formData.required_skills.split(',').map(s => s.trim()) : []
      };

      const { error } = await supabase
        .from('jobs')
        .insert([jobData]);

      if (error) throw error;

      toast({
        title: "Job Posted Successfully!",
        description: "Your job has been posted and is now visible to other members.",
      });

      navigate('/dashboard');
    } catch (error) {
      console.error('Error posting job:', error);
      toast({
        title: "Error Posting Job",
        description: "There was an error posting your job. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    navigate("/auth");
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="bg-card border-b px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Link to="/" className="flex items-center space-x-2">
              <Scale className="h-8 w-8 text-primary" />
              <img 
                src="/lovable-uploads/c6e5e153-0a83-4430-b5d2-38837f56c116.png" 
                alt="Lex Nova Guild" 
                className="h-8"
              />
            </Link>
          </div>
          <div className="flex items-center space-x-4">
            <Link to="/dashboard">
              <Button variant="ghost">Dashboard</Button>
            </Link>
            <Link to="/jobs">
              <Button variant="ghost">Browse Jobs</Button>
            </Link>
            <Link to="/profile">
              <Button variant="ghost">Profile</Button>
            </Link>
            <Button variant="outline" onClick={signOut}>
              Sign Out
            </Button>
          </div>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Header */}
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

                <div>
                  <Label htmlFor="client_name_coded">Client Reference (Anonymized)</Label>
                  <Input
                    id="client_name_coded"
                    value={formData.client_name_coded}
                    onChange={(e) => handleInputChange('client_name_coded', e.target.value)}
                    placeholder="e.g., Client A, Tech Startup, Manufacturing Company"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Project Details */}
            <Card>
              <CardHeader>
                <CardTitle>Project Details</CardTitle>
                <CardDescription>Specify timeline, budget, and complexity requirements</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="budget_range_min">Minimum Budget (AUD)</Label>
                    <Input
                      id="budget_range_min"
                      type="number"
                      value={formData.budget_range_min}
                      onChange={(e) => handleInputChange('budget_range_min', e.target.value)}
                      placeholder="5000"
                    />
                  </div>
                  <div>
                    <Label htmlFor="budget_range_max">Maximum Budget (AUD)</Label>
                    <Input
                      id="budget_range_max"
                      type="number"
                      value={formData.budget_range_max}
                      onChange={(e) => handleInputChange('budget_range_max', e.target.value)}
                      placeholder="15000"
                    />
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="timeline_deadline">Deadline</Label>
                    <Input
                      id="timeline_deadline"
                      type="date"
                      value={formData.timeline_deadline}
                      onChange={(e) => handleInputChange('timeline_deadline', e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="preferred_start_date">Preferred Start Date</Label>
                    <Input
                      id="preferred_start_date"
                      type="date"
                      value={formData.preferred_start_date}
                      onChange={(e) => handleInputChange('preferred_start_date', e.target.value)}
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
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="urgent">Urgent</SelectItem>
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
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="estimated_hours">Estimated Hours</Label>
                    <Input
                      id="estimated_hours"
                      type="number"
                      value={formData.estimated_hours}
                      onChange={(e) => handleInputChange('estimated_hours', e.target.value)}
                      placeholder="40"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Requirements & Preferences */}
            <Card>
              <CardHeader>
                <CardTitle>Requirements & Preferences</CardTitle>
                <CardDescription>Specify skills, location, and confidentiality requirements</CardDescription>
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

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="location_requirements">Location Requirements</Label>
                    <Input
                      id="location_requirements"
                      value={formData.location_requirements}
                      onChange={(e) => handleInputChange('location_requirements', e.target.value)}
                      placeholder="Sydney CBD, Remote, Australia-wide"
                    />
                  </div>

                  <div>
                    <Label htmlFor="confidentiality_level">Confidentiality Level</Label>
                    <Select value={formData.confidentiality_level} onValueChange={(value) => handleInputChange('confidentiality_level', value)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="strict">Strict</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label htmlFor="client_industry">Client Industry</Label>
                  <Input
                    id="client_industry"
                    value={formData.client_industry}
                    onChange={(e) => handleInputChange('client_industry', e.target.value)}
                    placeholder="Technology, Healthcare, Manufacturing, Finance"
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
                  <Label htmlFor="communication_preferences">Communication Preferences</Label>
                  <Input
                    id="communication_preferences"
                    value={formData.communication_preferences}
                    onChange={(e) => handleInputChange('communication_preferences', e.target.value)}
                    placeholder="Email, Phone, Video calls, In-person meetings"
                  />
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
                </div>
                
                {formData.distribution_method === "selected_members" && (
                  <div className="space-y-2">
                    <Label>Also post to jobs board?</Label>
                    <div className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        id="post_to_jobs_board"
                        checked={formData.post_to_jobs_board}
                        onChange={(e) => handleInputChange('post_to_jobs_board', e.target.checked.toString())}
                        className="w-4 h-4 text-primary"
                      />
                      <Label htmlFor="post_to_jobs_board">Yes, also make this job visible on the jobs board</Label>
                    </div>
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