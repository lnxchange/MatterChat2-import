import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, MapPin, Clock, DollarSign, Calendar, Users, FileText, Shield } from "lucide-react";
import Navigation from "@/components/Navigation";

interface Job {
  id: string;
  job_title: string;
  job_description: string;
  practice_area_required: string;
  urgency_level: string;
  job_status: string;
  budget_range_min?: number;
  budget_range_max?: number;
  posted_date: string;
  location_requirements?: string;
  confidentiality_level: string;
  estimated_hours?: number;
  matter_complexity: string;
  client_industry?: string;
  client_name_coded?: string;
  timeline_deadline?: string;
  preferred_start_date?: string;
  document_requirements?: string;
  special_requirements?: string;
  required_skills?: string[];
  communication_preferences?: string;
}

const JobDetails = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { jobId } = useParams();
  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    if (!jobId) {
      navigate("/jobs");
      return;
    }
    loadJob();
  }, [user, jobId, navigate]);

  const loadJob = async () => {
    try {
      const { data, error } = await supabase
        .from('jobs')
        .select('*')
        .eq('id', jobId)
        .single();

      if (error) throw error;
      if (data) {
        setJob(data);
      }
    } catch (error) {
      console.error('Error loading job:', error);
      navigate("/jobs");
    } finally {
      setLoading(false);
    }
  };

  const getUrgencyColor = (urgency: string) => {
    switch (urgency) {
      case 'urgent': return 'destructive';
      case 'high': return 'secondary';
      case 'medium': return 'outline';
      default: return 'outline';
    }
  };

  const getConfidentialityColor = (level: string) => {
    switch (level) {
      case 'strict': return 'destructive';
      case 'high': return 'secondary';
      case 'medium': return 'outline';
      default: return 'outline';
    }
  };

  if (!user || loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="max-w-4xl mx-auto px-6 py-8">
          <p className="text-center text-muted-foreground">Loading job details...</p>
        </div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="max-w-4xl mx-auto px-6 py-8">
          <p className="text-center text-muted-foreground">Job not found.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Back button */}
        <Button variant="ghost" onClick={() => navigate("/jobs")} className="mb-6">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Jobs
        </Button>

        {/* Job Header */}
        <Card className="mb-6">
          <CardHeader>
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <CardTitle className="text-2xl mb-2">{job.job_title}</CardTitle>
                <CardDescription className="text-base">
                  {job.client_name_coded && `${job.client_name_coded} • `}
                  {job.client_industry}
                </CardDescription>
              </div>
              <div className="flex flex-col space-y-2 ml-4">
                <Badge variant={getUrgencyColor(job.urgency_level)}>
                  {job.urgency_level} urgency
                </Badge>
                <Badge variant={getConfidentialityColor(job.confidentiality_level)}>
                  <Shield className="h-3 w-3 mr-1" />
                  {job.confidentiality_level} confidentiality
                </Badge>
              </div>
            </div>
          </CardHeader>
        </Card>

        {/* Job Details Grid */}
        <div className="grid md:grid-cols-3 gap-6 mb-6">
          {/* Key Details */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Key Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center">
                <Badge variant="outline" className="mr-2">{job.practice_area_required}</Badge>
              </div>
              <div className="flex items-center">
                <Badge variant="outline">{job.matter_complexity} complexity</Badge>
              </div>
              {job.budget_range_min && (
                <div className="flex items-center">
                  <DollarSign className="h-4 w-4 mr-2 text-muted-foreground" />
                  <span>
                    ${job.budget_range_min.toLocaleString()}
                    {job.budget_range_max && ` - $${job.budget_range_max.toLocaleString()}`}
                  </span>
                </div>
              )}
              {job.estimated_hours && (
                <div className="flex items-center">
                  <Clock className="h-4 w-4 mr-2 text-muted-foreground" />
                  <span>{job.estimated_hours} hours estimated</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Timeline & Location */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Timeline & Location</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center">
                <Calendar className="h-4 w-4 mr-2 text-muted-foreground" />
                <span>Posted {new Date(job.posted_date).toLocaleDateString()}</span>
              </div>
              {job.preferred_start_date && (
                <div className="flex items-center">
                  <Calendar className="h-4 w-4 mr-2 text-muted-foreground" />
                  <span>Start: {new Date(job.preferred_start_date).toLocaleDateString()}</span>
                </div>
              )}
              {job.timeline_deadline && (
                <div className="flex items-center">
                  <Clock className="h-4 w-4 mr-2 text-muted-foreground" />
                  <span>Deadline: {new Date(job.timeline_deadline).toLocaleDateString()}</span>
                </div>
              )}
              {job.location_requirements && (
                <div className="flex items-center">
                  <MapPin className="h-4 w-4 mr-2 text-muted-foreground" />
                  <span>{job.location_requirements}</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Apply Section */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Apply Now</CardTitle>
            </CardHeader>
            <CardContent>
              <Button className="w-full mb-4">
                Submit Proposal
              </Button>
              <Button variant="outline" className="w-full">
                <Users className="h-4 w-4 mr-2" />
                Contact Client
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Description */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Job Description</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground whitespace-pre-wrap">{job.job_description}</p>
          </CardContent>
        </Card>

        {/* Additional Requirements */}
        {(job.required_skills?.length || job.document_requirements || job.special_requirements) && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Requirements & Specifications</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {job.required_skills?.length && (
                <div>
                  <h4 className="font-medium mb-2">Required Skills</h4>
                  <div className="flex flex-wrap gap-2">
                    {job.required_skills.map((skill, index) => (
                      <Badge key={index} variant="outline">{skill}</Badge>
                    ))}
                  </div>
                </div>
              )}
              
              {job.document_requirements && (
                <div>
                  <h4 className="font-medium mb-2 flex items-center">
                    <FileText className="h-4 w-4 mr-2" />
                    Document Requirements
                  </h4>
                  <p className="text-muted-foreground">{job.document_requirements}</p>
                </div>
              )}

              {job.special_requirements && (
                <div>
                  <h4 className="font-medium mb-2">Special Requirements</h4>
                  <p className="text-muted-foreground">{job.special_requirements}</p>
                </div>
              )}

              {job.communication_preferences && (
                <div>
                  <h4 className="font-medium mb-2">Communication Preferences</h4>
                  <p className="text-muted-foreground">{job.communication_preferences}</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default JobDetails;