import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link } from "react-router-dom";
import { Scale, Search, Filter, MapPin, Clock, DollarSign } from "lucide-react";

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
}

const Jobs = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [filteredJobs, setFilteredJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [practiceAreaFilter, setPracticeAreaFilter] = useState("");
  const [urgencyFilter, setUrgencyFilter] = useState("");

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    loadJobs();
  }, [user, navigate]);

  useEffect(() => {
    filterJobs();
  }, [jobs, searchTerm, practiceAreaFilter, urgencyFilter]);

  const loadJobs = async () => {
    try {
      const { data, error } = await supabase
        .from('jobs')
        .select('*')
        .eq('job_status', 'posted')
        .order('posted_date', { ascending: false });

      if (error) throw error;
      if (data) {
        setJobs(data);
        setFilteredJobs(data);
      }
    } catch (error) {
      console.error('Error loading jobs:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterJobs = () => {
    let filtered = jobs;

    if (searchTerm) {
      filtered = filtered.filter(job => 
        job.job_title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        job.job_description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        job.practice_area_required.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (practiceAreaFilter && practiceAreaFilter !== "all") {
      filtered = filtered.filter(job => job.practice_area_required === practiceAreaFilter);
    }

    if (urgencyFilter && urgencyFilter !== "all") {
      filtered = filtered.filter(job => job.urgency_level === urgencyFilter);
    }

    setFilteredJobs(filtered);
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

  const practiceAreas = [...new Set(jobs.map(job => job.practice_area_required))];

  if (!user) return null;

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="bg-card border-b px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Link to="/" className="flex items-center space-x-2">
              <Scale className="h-8 w-8 text-primary" />
              <img 
                src="/lovable-uploads/9e84e7bc-7528-482c-948d-bfbf0da4268d.png" 
                alt="Lex Nova Guild" 
                className="h-8"
              />
            </Link>
          </div>
          <div className="flex items-center space-x-4">
            <Link to="/dashboard">
              <Button variant="ghost">Dashboard</Button>
            </Link>
            <Link to="/post-job">
              <Button variant="ghost">Post Job</Button>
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

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Browse Legal Opportunities</h1>
          <p className="text-muted-foreground">Discover jobs matching your expertise and practice areas</p>
        </div>

        {/* Filters */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center">
              <Filter className="h-5 w-5 mr-2" />
              Search & Filter
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-3 gap-4">
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search jobs, descriptions, or practice areas..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Select value={practiceAreaFilter} onValueChange={setPracticeAreaFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Practice Area" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Practice Areas</SelectItem>
                  {practiceAreas.map(area => (
                    <SelectItem key={area} value={area}>{area}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={urgencyFilter} onValueChange={setUrgencyFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Urgency Level" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Urgency Levels</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Results */}
        <div className="flex items-center justify-between mb-6">
          <p className="text-muted-foreground">
            {filteredJobs.length} opportunities found
          </p>
          <div className="flex items-center space-x-2">
            <Button variant="outline" size="sm">
              Sort by Date
            </Button>
            <Button variant="outline" size="sm">
              Sort by Budget
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Loading opportunities...</p>
          </div>
        ) : (
          <div className="grid gap-6">
            {filteredJobs.length === 0 ? (
              <Card>
                <CardContent className="text-center py-12">
                  <p className="text-muted-foreground">No opportunities found matching your criteria.</p>
                  <Link to="/post-job" className="mt-4 inline-block">
                    <Button>Post Your First Job</Button>
                  </Link>
                </CardContent>
              </Card>
            ) : (
              filteredJobs.map((job) => (
                <Card key={job.id} className="hover:shadow-lg transition-shadow">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <CardTitle className="text-lg mb-2">{job.job_title}</CardTitle>
                        <CardDescription className="text-base mb-3">
                          {job.job_description.length > 200 
                            ? `${job.job_description.substring(0, 200)}...` 
                            : job.job_description}
                        </CardDescription>
                      </div>
                      <div className="flex flex-col space-y-2 ml-4">
                        <Badge variant={getUrgencyColor(job.urgency_level)}>
                          {job.urgency_level}
                        </Badge>
                        <Badge variant={getConfidentialityColor(job.confidentiality_level)}>
                          {job.confidentiality_level} confidentiality
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {/* Practice Area and Complexity */}
                      <div className="flex items-center space-x-4 text-sm">
                        <Badge variant="outline">{job.practice_area_required}</Badge>
                        <Badge variant="outline">{job.matter_complexity} complexity</Badge>
                      </div>

                      {/* Job Details */}
                      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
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
                        {job.location_requirements && (
                          <div className="flex items-center">
                            <MapPin className="h-4 w-4 mr-2 text-muted-foreground" />
                            <span>{job.location_requirements}</span>
                          </div>
                        )}
                        <div className="flex items-center">
                          <Clock className="h-4 w-4 mr-2 text-muted-foreground" />
                          <span>
                            Posted {new Date(job.posted_date).toLocaleDateString()}
                          </span>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center justify-between pt-4 border-t">
                        <div className="text-sm text-muted-foreground">
                          Click to view full details and submit a proposal
                        </div>
                        <Button>
                          View & Apply
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Jobs;