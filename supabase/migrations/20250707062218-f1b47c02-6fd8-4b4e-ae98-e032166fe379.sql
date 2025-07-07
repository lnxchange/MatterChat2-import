-- Create enum types for the legal marketplace
CREATE TYPE public.member_status AS ENUM ('active', 'inactive', 'pending');
CREATE TYPE public.collaboration_interest AS ENUM ('instructing', 'picking_up_work', 'both');
CREATE TYPE public.verification_status AS ENUM ('verified', 'pending', 'unverified');
CREATE TYPE public.urgency_level AS ENUM ('low', 'medium', 'high', 'urgent');
CREATE TYPE public.job_status AS ENUM ('posted', 'in_progress', 'completed', 'cancelled');
CREATE TYPE public.proposal_status AS ENUM ('submitted', 'under_review', 'accepted', 'rejected', 'withdrawn');
CREATE TYPE public.confidentiality_level AS ENUM ('low', 'medium', 'high', 'strict');
CREATE TYPE public.matter_complexity AS ENUM ('simple', 'moderate', 'complex', 'highly_complex');

-- Create profiles table (extends auth.users)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  practice_name TEXT,
  first_name TEXT,
  last_name TEXT,
  email TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  practice_areas TEXT[],
  member_status member_status DEFAULT 'pending',
  membership_since TIMESTAMPTZ DEFAULT now(),
  last_contact_date TIMESTAMPTZ,
  practice_description TEXT,
  collaboration_interest collaboration_interest DEFAULT 'both',
  website TEXT,
  abn TEXT,
  linkedin TEXT,
  professional_indemnity_details TEXT,
  verification_status verification_status DEFAULT 'unverified',
  rating_score DECIMAL(3,2) DEFAULT 0.00,
  review_count INTEGER DEFAULT 0,
  preferred_communication TEXT,
  time_zone TEXT DEFAULT 'Australia/Sydney',
  profile_picture TEXT,
  specialization_tags TEXT[],
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create jobs/matters table
CREATE TABLE public.jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_title TEXT NOT NULL,
  job_description TEXT NOT NULL,
  matter_type TEXT,
  practice_area_required TEXT NOT NULL,
  client_name_coded TEXT,
  budget_range_min INTEGER,
  budget_range_max INTEGER,
  timeline_deadline DATE,
  urgency_level urgency_level DEFAULT 'medium',
  job_status job_status DEFAULT 'posted',
  posted_by UUID NOT NULL REFERENCES auth.users(id),
  posted_date TIMESTAMPTZ DEFAULT now(),
  required_skills TEXT[],
  location_requirements TEXT,
  confidentiality_level confidentiality_level DEFAULT 'medium',
  estimated_hours INTEGER,
  preferred_start_date DATE,
  special_requirements TEXT,
  client_industry TEXT,
  matter_complexity matter_complexity DEFAULT 'moderate',
  document_requirements TEXT,
  communication_preferences TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create proposals table
CREATE TABLE public.proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  proposing_member_id UUID NOT NULL REFERENCES auth.users(id),
  proposal_date TIMESTAMPTZ DEFAULT now(),
  proposed_fee INTEGER,
  proposed_timeline INTEGER, -- in days
  availability_start_date DATE,
  proposal_description TEXT NOT NULL,
  relevant_experience TEXT,
  team_composition TEXT,
  proposal_status proposal_status DEFAULT 'submitted',
  supporting_documents TEXT[],
  questions_clarifications TEXT,
  negotiation_notes TEXT,
  counter_offer_details TEXT,
  acceptance_date TIMESTAMPTZ,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create reviews/ratings table
CREATE TABLE public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES public.jobs(id),
  reviewer_id UUID NOT NULL REFERENCES auth.users(id),
  reviewed_member_id UUID NOT NULL REFERENCES auth.users(id),
  rating INTEGER CHECK (rating >= 1 AND rating <= 5),
  review_text TEXT,
  review_date TIMESTAMPTZ DEFAULT now(),
  review_type TEXT,
  recommendation_status BOOLEAN,
  response_from_reviewed TEXT,
  review_status TEXT DEFAULT 'published',
  helpful_votes INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create documents table
CREATE TABLE public.documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES public.jobs(id),
  uploaded_by UUID NOT NULL REFERENCES auth.users(id),
  document_name TEXT NOT NULL,
  document_type TEXT,
  file_size INTEGER,
  upload_date TIMESTAMPTZ DEFAULT now(),
  access_permissions TEXT[],
  version_number INTEGER DEFAULT 1,
  document_status TEXT DEFAULT 'active',
  encryption_status BOOLEAN DEFAULT true,
  download_count INTEGER DEFAULT 0,
  last_accessed_date TIMESTAMPTZ,
  retention_period INTEGER, -- in days
  confidentiality_level confidentiality_level DEFAULT 'medium',
  file_path TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for profiles
CREATE POLICY "Users can view all profiles" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can create own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Create RLS policies for jobs
CREATE POLICY "Users can view all jobs" ON public.jobs FOR SELECT USING (true);
CREATE POLICY "Users can create jobs" ON public.jobs FOR INSERT WITH CHECK (auth.uid() = posted_by);
CREATE POLICY "Users can update own jobs" ON public.jobs FOR UPDATE USING (auth.uid() = posted_by);

-- Create RLS policies for proposals
CREATE POLICY "Users can view proposals for their jobs or their own proposals" ON public.proposals FOR SELECT 
USING (auth.uid() = proposing_member_id OR auth.uid() IN (SELECT posted_by FROM public.jobs WHERE id = job_id));
CREATE POLICY "Users can create proposals" ON public.proposals FOR INSERT WITH CHECK (auth.uid() = proposing_member_id);
CREATE POLICY "Users can update own proposals" ON public.proposals FOR UPDATE USING (auth.uid() = proposing_member_id);

-- Create RLS policies for reviews
CREATE POLICY "Users can view all reviews" ON public.reviews FOR SELECT USING (true);
CREATE POLICY "Users can create reviews" ON public.reviews FOR INSERT WITH CHECK (auth.uid() = reviewer_id);

-- Create RLS policies for documents
CREATE POLICY "Users can view documents for jobs they're involved in" ON public.documents FOR SELECT 
USING (auth.uid() = uploaded_by OR auth.uid() IN (SELECT posted_by FROM public.jobs WHERE id = job_id) OR auth.uid() IN (SELECT proposing_member_id FROM public.proposals WHERE job_id = documents.job_id));
CREATE POLICY "Users can upload documents" ON public.documents FOR INSERT WITH CHECK (auth.uid() = uploaded_by);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for updated_at
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_jobs_updated_at BEFORE UPDATE ON public.jobs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_proposals_updated_at BEFORE UPDATE ON public.proposals FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_reviews_updated_at BEFORE UPDATE ON public.reviews FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_documents_updated_at BEFORE UPDATE ON public.documents FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to handle new user profile creation
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, email, first_name, last_name)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data ->> 'first_name',
    NEW.raw_user_meta_data ->> 'last_name'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for new user profile creation
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();