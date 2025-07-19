import { supabase } from "@/integrations/supabase/client";

export const MatterQueries = {
  // Get matter details with all related data
  async getMatterDetails(matterId: string) {
    const { data, error } = await supabase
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
          profiles!inner (
            id,
            first_name,
            last_name,
            email,
            practice_areas,
            profile_picture
          )
        )
      `)
      .eq("id", matterId)
      .single();

    if (error) throw error;
    return data;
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

  // Get matter documents
  async getMatterDocuments(matterId: string) {
    const { data, error } = await supabase
      .from("matter_documents")
      .select(`
        *,
        profiles!inner (
          first_name,
          last_name
        )
      `)
      .eq("matter_id", matterId)
      .order("uploaded_at", { ascending: false });

    if (error) throw error;
    
    // Generate signed URLs for each document since the bucket is private
    if (data) {
      const documentsWithSignedUrls = await Promise.all(
        data.map(async (doc) => {
          // Extract the path from the stored file_url
          const urlParts = doc.file_url.split('/');
          const bucketIndex = urlParts.findIndex(part => part === 'matter-documents');
          const filePath = urlParts.slice(bucketIndex + 1).join('/');
          
          // Generate signed URL valid for 1 hour
          const { data: signedUrlData } = await supabase.storage
            .from('matter-documents')
            .createSignedUrl(filePath, 3600);
          
          return {
            ...doc,
            file_url: signedUrlData?.signedUrl || doc.file_url
          };
        })
      );
      return documentsWithSignedUrls;
    }
    
    return data;
  },

  // Upload matter document
  async uploadMatterDocument(matterId: string, file: File, description?: string) {
    // Get current user's profile
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("User not authenticated");

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (profileError) throw profileError;

    // Upload file to storage
    const fileName = `${matterId}/${Date.now()}-${file.name}`;
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from("matter-documents")
      .upload(fileName, file);

    if (uploadError) throw uploadError;

    // For private bucket, store the file path and generate signed URL when needed
    const filePath = fileName;

    // Save document record
    const { data, error } = await supabase
      .from("matter_documents")
      .insert([{
        matter_id: matterId,
        uploaded_by_profile_id: profile.id,
        file_name: file.name,
        file_url: filePath,
        file_type: file.type,
        file_size: file.size,
        description: description || null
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