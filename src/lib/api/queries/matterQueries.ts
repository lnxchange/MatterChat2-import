import { supabase } from "@/integrations/supabase/client";

export const MatterQueries = {
  // Get matter details with all related data
  async getMatterDetails(matterId: string) {
    const { data: matterData, error } = await supabase
      .from("matters")
      .select(`
        *,
        jobs!matters_job_id_fkey (
          id,
          job_title,
          job_description,
          practice_area_required,
          payment_type,
          hourly_rate,
          fixed_budget,
          payment_terms,
          urgency_level,
          confidentiality_level,
          timeline_deadline,
          estimated_hours,
          matter_complexity,
          milestones (
            id,
            title,
            description,
            amount,
            due_date,
            status,
            milestone_type,
            order_index
          )
        ),
        matter_participants!inner (
          id,
          role,
          joined_at,
          status,
          joined_via_job_id,
          lawyer_profile_id
        )
      `)
      .eq("id", matterId)
      .single();

    if (error) throw error;

    // Fetch participant profiles separately and merge
    const participantProfileIds = Array.from(
      new Set((matterData?.matter_participants || []).map((p: any) => p.lawyer_profile_id).filter(Boolean))
    );

    let profilesMap: Record<string, any> = {};
    if (participantProfileIds.length > 0) {
      const { data: profilesData } = await supabase
        .from("profiles")
        .select("id, first_name, last_name, email, practice_areas, profile_picture")
        .in("id", participantProfileIds);
      (profilesData || []).forEach((p: any) => {
        profilesMap[p.id] = p;
      });
    }

    const participants = (matterData?.matter_participants || []).map((mp: any) => ({
      id: mp.id,
      role: mp.role,
      joined_at: mp.joined_at,
      status: mp.status,
      joined_via_job_id: mp.joined_via_job_id,
      profiles: profilesMap[mp.lawyer_profile_id] || {
        id: mp.lawyer_profile_id,
        first_name: '',
        last_name: '',
        email: '',
        practice_areas: [],
        profile_picture: ''
      }
    }));

    return {
      ...matterData,
      matter_participants: participants
    };
  },

  // Get matters for a user (either as poster or participant)
  async getUserMatters(userId: string) {
    // Get user's profile ID first
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("user_id", userId)
      .single();

    if (profileError) throw profileError;

    // Get matters where user is the poster
    const { data: posterMatters, error: posterError } = await supabase
      .from("matters")
      .select(`
        *,
        jobs!matters_job_id_fkey (
          id,
          job_title,
          job_description,
          payment_type,
          hourly_rate,
          fixed_budget,
          posted_date,
          urgency_level
        ),
        matter_participants (
          id,
          role,
          profiles (
            id,
            first_name,
            last_name
          )
        )
      `)
      .eq("poster_profile_id", profile.id)
      .eq("status", "active");

    // Get matters where user is a participant
    const { data: participantMatterIds, error: participantError } = await supabase
      .from("matter_participants")
      .select("matter_id")
      .eq("lawyer_profile_id", profile.id);

    let participantMatters = [];
    if (!participantError && participantMatterIds?.length > 0) {
      const matterIds = participantMatterIds.map(p => p.matter_id);
      const { data: participantMattersData, error: participantMattersError } = await supabase
        .from("matters")
        .select(`
          *,
          jobs!matters_job_id_fkey (
            id,
            job_title,
            job_description,
            payment_type,
            hourly_rate,
            fixed_budget,
            posted_date,
            urgency_level
          ),
          matter_participants (
            id,
            role,
            profiles (
              id,
              first_name,
              last_name
            )
          )
        `)
        .in("id", matterIds)
        .eq("status", "active");

      if (!participantMattersError) {
        participantMatters = participantMattersData || [];
      }
    }

    if (posterError) throw posterError;

    // Combine and deduplicate results
    const allMatters = [...(posterMatters || []), ...participantMatters];
    const uniqueMatters = allMatters.filter((matter, index, self) => 
      index === self.findIndex(m => m.id === matter.id)
    );

    // Sort by last activity
    uniqueMatters.sort((a, b) => 
      new Date(b.last_activity_at).getTime() - new Date(a.last_activity_at).getTime()
    );

    return uniqueMatters;
  },

  // Get matter documents with category filtering
  async getMatterDocuments(matterId: string, category?: 'correspondence' | 'drafts') {
    let query = supabase
      .from("matter_documents")
      .select(`
        id,
        file_name,
        file_url,
        folder_path,
        file_type,
        file_size,
        description,
        uploaded_at,
        document_category,
        email_date,
        email_from,
        email_to,
        email_subject,
        has_attachments,
        attachment_count,
        original_message_id,
        parsing_status,
        requires_manual_review,
        file_mime_type,
        parent_document_id,
        uploaded_by_profile_id
      `)
      .eq("matter_id", matterId);
    
    if (category) {
      query = query.eq("document_category", category);
    }
    
    const { data: documents, error } = await query.order("uploaded_at", { ascending: false });

    if (error) throw error;

    // Get unique profile IDs
    const profileIds = [...new Set(documents?.map(d => d.uploaded_by_profile_id).filter(Boolean))];
    
    // Fetch profiles separately
    const { data: profiles, error: profilesError } = await supabase
      .from("profiles")
      .select("id, first_name, last_name, practice_name")
      .in("id", profileIds);

    if (profilesError) throw profilesError;

    // Map profiles to documents
    const documentsWithProfiles = documents?.map(doc => ({
      ...doc,
      profiles: profiles?.find(p => p.id === doc.uploaded_by_profile_id) || {
        first_name: null,
        last_name: null,
        practice_name: null
      }
    }));
    
    return documentsWithProfiles;
  },

  // Upload matter document with category support
  async uploadMatterDocument(matterId: string, file: File, description?: string, category: 'correspondence' | 'drafts' = 'correspondence') {
    // Get current user's profile
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("User not authenticated");

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (profileError) throw profileError;

    // Upload file to storage with category-based folder structure
    const timestamp = Date.now();
    const fileExt = file.name.split('.').pop();
    const folderPath = `${matterId}/${category}/${timestamp}.${fileExt}`;
    
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from("matter-documents")
      .upload(folderPath, file);

    if (uploadError) throw uploadError;

    // Save document record with category and folder path
    const { data, error } = await supabase
      .from("matter_documents")
      .insert([{
        matter_id: matterId,
        uploaded_by_profile_id: profile.id,
        file_name: file.name,
        file_url: file.name, // Store original filename
        folder_path: folderPath, // Store full storage path
        file_type: file.type,
        file_size: file.size,
        description: description || null,
        document_category: category
      }])
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  // Add participant to matter
  async addMatterParticipant(matterId: string, lawyerProfileId: string, joinedViaJobId?: string) {
    const { data, error } = await supabase
      .from("matter_participants")
      .insert([{
        matter_id: matterId,
        lawyer_profile_id: lawyerProfileId,
        role: 'contributing_lawyer',
        joined_via_job_id: joinedViaJobId || null
      }])
      .select(`
        *,
        profiles!inner (
          first_name,
          last_name,
          email
        )
      `)
      .single();

    if (error) throw error;

    // Update matter last activity
    await supabase
      .from("matters")
      .update({ last_activity_at: new Date().toISOString() })
      .eq("id", matterId);

    return data;
  },

  // Update matter status
  async updateMatterStatus(matterId: string, status: string) {
    const { data, error } = await supabase
      .from("matters")
      .update({ 
        status,
        last_activity_at: new Date().toISOString()
      })
      .eq("id", matterId)
      .select()
      .single();

    if (error) throw error;
    return data;
  }
};