-- Update the existing profile with more realistic test data
UPDATE public.profiles 
SET 
  practice_name = 'Lex Nova Legal Practice',
  practice_areas = '{"Corporate Law","Commercial Law","Contract Law"}',
  practice_description = 'Experienced legal practice specializing in corporate and commercial law with over 10 years serving Australian businesses.',
  collaboration_interest = 'both',
  verification_status = 'verified',
  rating_score = 4.7,
  review_count = 15,
  address = 'Level 15, 200 Queen Street, Melbourne VIC 3000',
  specialization_tags = '{"Corporate Governance","M&A","Commercial Contracts"}',
  abn = '98765432109',
  linkedin = 'https://linkedin.com/in/lex-nova-lawyer',
  website = 'https://lexnova.com.au',
  phone = '+61 3 9876 5432'
WHERE user_id = '51100964-ce0b-4a7f-9275-a5c5392c7d39';

-- Insert mock profiles that represent how the data would look (these won't have auth users but show the structure)
-- Note: These will fail RLS checks but demonstrate the data structure for UI development
INSERT INTO public.profiles (user_id, email, first_name, last_name, practice_name, practice_areas, practice_description, collaboration_interest, verification_status, rating_score, review_count, address, specialization_tags, abn, linkedin, website, phone) VALUES 
('22222222-2222-2222-2222-222222222222', 'michael.chen@chambers.com.au', 'Michael', 'Chen', 'Chen Chambers', '{"Criminal Law","Family Law"}', 'Barrister with extensive experience in criminal defense and family court proceedings across NSW.', 'instructing', 'verified', 4.6, 18, '456 George Street, Sydney NSW 2000', '{"Criminal Defense","Divorce Proceedings","Child Custody"}', '23456789012', 'https://linkedin.com/in/michael-chen-barrister', 'https://chenchambers.com.au', '+61 2 8765 4321'),
('33333333-3333-3333-3333-333333333333', 'emma.rodriguez@property.law.au', 'Emma', 'Rodriguez', 'Rodriguez Property Law', '{"Property Law","Conveyancing"}', 'Specialist property lawyer handling residential and commercial conveyancing, property disputes, and development matters.', 'picking_up_work', 'pending', 4.2, 12, '789 Queen Street, Brisbane QLD 4000', '{"Conveyancing","Property Development","Strata Law"}', '34567890123', 'https://linkedin.com/in/emma-rodriguez-property', 'https://rodriguezproperty.com.au', '+61 7 6543 2109');

-- Insert test jobs using the existing user
INSERT INTO public.jobs (id, job_title, job_description, practice_area_required, client_name_coded, budget_range_min, budget_range_max, timeline_deadline, urgency_level, posted_by, matter_type, required_skills, location_requirements, confidentiality_level, estimated_hours, preferred_start_date, special_requirements, client_industry, matter_complexity, document_requirements, communication_preferences) VALUES 
('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Commercial Contract Review and Negotiation', 'Need experienced commercial lawyer to review and negotiate a complex distribution agreement for our tech startup. The contract involves international suppliers and requires careful attention to IP clauses.', 'Commercial Law', 'TechStart-001', 15000, 25000, '2025-02-15', 'high', '51100964-ce0b-4a7f-9275-a5c5392c7d39', 'Contract Review', '{"Commercial Contracts","IP Law","International Trade"}', 'Sydney preferred, remote acceptable', 'high', 40, '2025-01-15', 'Must have experience with tech industry contracts', 'Technology', 'complex', 'Contract drafts, due diligence materials', 'Video calls preferred, urgent matters via phone'),
('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Family Court Representation - Custody Matter', 'Seeking experienced family lawyer for representation in Federal Circuit Court regarding custody arrangements. Matter involves interstate relocation and complex financial arrangements.', 'Family Law', 'Family-002', 8000, 15000, '2025-03-01', 'medium', '51100964-ce0b-4a7f-9275-a5c5392c7d39', 'Court Representation', '{"Family Law","Child Custody","Interstate Matters"}', 'Melbourne based, court appearances required', 'strict', 30, '2025-01-20', 'Must be admitted to practice in Federal Circuit Court', 'Personal/Family', 'moderate', 'Financial statements, parenting plans, correspondence', 'In-person meetings required, secure communications'),
('cccccccc-cccc-cccc-cccc-cccccccccccc', 'Property Development Approval Process', 'Large residential development project requiring legal support through council approval process. Involves environmental clearances, heritage considerations, and community consultation requirements.', 'Property Law', 'DevCorp-003', 20000, 35000, '2025-04-30', 'low', '51100964-ce0b-4a7f-9275-a5c5392c7d39', 'Development Application', '{"Planning Law","Environmental Law","Local Government"}', 'Gold Coast region, site visits required', 'medium', 60, '2025-02-01', 'Experience with Queensland planning laws essential', 'Real Estate Development', 'highly_complex', 'Development plans, environmental reports, council correspondence', 'Regular progress meetings, email updates');