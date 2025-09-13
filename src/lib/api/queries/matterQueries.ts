// @ts-nocheck
import { supabase } from "@/integrations/supabase/client";
import { User as Profile } from "@/types/domains/user.types";
import { JobWithPoster } from "@/types/domains/job.types";
import { ProfileRow } from "@/lib/supabase/type-helpers";
import type {
  MatterChangeRequest, 
  ChangeRequestWithApprovals,
  CreateChangeRequestInput,
  ApproveChangeRequestInput,
  ChangeRequestApproval 
} from "@/types/domains/matter-change.types";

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
          posted_by,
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
        matter_participants (
          id,
          role,
          joined_at,
          status,
          joined_via_job_id,
          lawyer_profile_id
        )
      `)
      .eq("id", matterId)
      .maybeSingle();

    if (error) throw error;
    
    if (!matterData) {
      throw new Error(`Matter not found or access denied for ID: ${matterId}`);
    }

    // Enrich job with poster profile if available
    if (matterData.jobs?.posted_by) {
      const { data: posterProfile } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name, practice_name, profile_picture")
        .eq("user_id", matterData.jobs.posted_by)
        .maybeSingle();

      if (posterProfile) {
        (matterData.jobs as JobWithPoster).poster = posterProfile as Profile;
      }
    }

    interface MatterParticipant {
      id: string;
      role: string;
      joined_at: string;
      status: string;
      joined_via_job_id: string;
      lawyer_profile_id: string;
    }

    // Fetch participant profiles separately and merge
    const participantProfileIds = Array.from(
      new Set((matterData?.matter_participants || []).map((p: MatterParticipant) => p.lawyer_profile_id).filter(Boolean))
    );

    const profilesMap: Record<string, Profile> = {};
    if (participantProfileIds.length > 0) {
      const { data: profilesData } = await supabase
        .from("profiles")
        .select("id, user_id, first_name, last_name, email, practice_areas, profile_picture, practice_name")
        .in("id", participantProfileIds);
      (profilesData as Profile[] || []).forEach((p: Profile) => {
        profilesMap[p.id] = p;
      });
    }

    const participants = (matterData?.matter_participants || []).map((mp: MatterParticipant) => ({
      id: mp.id,
      role: mp.role,
      joined_at: mp.joined_at,
      status: mp.status,
      joined_via_job_id: mp.joined_via_job_id,
      profiles: profilesMap[mp.lawyer_profile_id] || {
        id: mp.lawyer_profile_id,
        user_id: '',
        first_name: '',
        last_name: '',
        email: '',
        practice_areas: [],
        profile_picture: '',
        practice_name: ''
      }
    }));

    return {
      ...matterData,
      matter_participants: participants
    };
  },

  // Get matters for a user (align with Dashboard: instructing/responding lawyer only)
  async getUserMatters(userId: string) {
    console.log('[MatterQueries.getUserMatters] start', { userId });

    // Get user's profile ID (use maybeSingle to avoid throwing when missing)
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("user_id", userId)
      .maybeSingle();

    if (profileError) {
      console.warn('[MatterQueries.getUserMatters] profile fetch warning', profileError);
    }

    if (!profile?.id) {
      // No profile found; proceed to query matters using userId directly
    }

    // Fetch active matters where user is instructing or responding lawyer
    const { data: matters, error: mattersError } = await supabase
      .from("matters")
      .select(`
        id,
        job_id,
        status,
        start_date,
        instructing_lawyer_id,
        responding_lawyer_id,
        jobs!matters_job_id_fkey (
          id,
          job_title,
          job_description,
          payment_type,
          hourly_rate,
          fixed_budget,
          posted_date,
          urgency_level,
          posted_by
        )
      `)
      .or(`instructing_lawyer_id.eq.${userId},responding_lawyer_id.eq.${userId}`)
      .eq("status", "active")
      .order("start_date", { ascending: false });

    if (mattersError) {
      console.error('[MatterQueries.getUserMatters] matters error', mattersError);
      throw mattersError;
    }

    // Fetch counterparty profiles for each matter
    const allUserIds = [...new Set([
      ...(matters || []).map(m => m.jobs?.posted_by),
      ...(matters || []).map(m => m.instructing_lawyer_id),
      ...(matters || []).map(m => m.responding_lawyer_id)
    ].filter(Boolean))];

    const profilesMap: Record<string, Profile> = {};
    if (allUserIds.length > 0) {
      const { data: profilesData } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name, practice_name, profile_picture")
        .in("user_id", allUserIds);
      
      (profilesData as Profile[] || []).forEach((p: Profile) => {
        profilesMap[p.user_id] = p;
      });
    }

    // Enrich matters with counterparty profiles
    const enrichedMatters = (matters || []).map(matter => {
      // Determine counterparty: if user is instructing lawyer, counterparty is responding lawyer or poster
      // If user is responding lawyer, counterparty is instructing lawyer or poster
      let counterpartyUserId: string | null = null;
      
      if (matter.instructing_lawyer_id === userId) {
        // User is instructing lawyer, counterparty is responding lawyer or poster
        counterpartyUserId = matter.responding_lawyer_id || matter.jobs?.posted_by || null;
      } else if (matter.responding_lawyer_id === userId) {
        // User is responding lawyer, counterparty is instructing lawyer or poster
        counterpartyUserId = matter.instructing_lawyer_id || matter.jobs?.posted_by || null;
      }

      const counterpartyProfile = counterpartyUserId ? profilesMap[counterpartyUserId] : null;

      return {
        ...matter,
        counterparty_profile: counterpartyProfile
      };
    });

    console.log('[MatterQueries.getUserMatters] result count', enrichedMatters?.length || 0);
    return enrichedMatters || [];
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
    return data as any;
  },

  // ===== CHANGE REQUEST OPERATIONS =====

  // Create a new change request
  async createChangeRequest(input: CreateChangeRequestInput): Promise<MatterChangeRequest> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("User not authenticated");

    const { data, error } = await supabase
      .from("matter_change_requests")
      .insert([{
        matter_id: input.matter_id,
        requested_by_user_id: user.id,
        change_payload: input.change_payload as any,
        status: 'proposed'
      }])
      .select()
      .single();
    
    if (error) throw error;
    return data as unknown as any;
  },

  // Get change requests for a matter
  async getMatterChangeRequests(matterId: string): Promise<ChangeRequestWithApprovals[]> {
    const { data: requests, error } = await supabase
      .from("matter_change_requests")
      .select(`
        *,
        matter_change_approvals (
          id,
          request_id,
          approver_user_id,
          approver_role,
          decision,
          comments,
          decided_at
        )
      `)
      .eq("matter_id", matterId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    // Get requester profiles
    const requesterIds = [...new Set(requests?.map(r => r.requested_by_user_id))];
    const { data: profiles } = await supabase
      .from("profiles")
      .select("user_id, first_name, last_name, practice_name")
      .in("user_id", requesterIds);

    // Get current user for permission checks
    const { data: { user } } = await supabase.auth.getUser();
    const currentUserId = user?.id;

    // Get matter details for approval logic
    const { data: matter } = await supabase
      .from("matters")
      .select(`
        instructing_lawyer_id,
        responding_lawyer_id,
        jobs!matters_job_id_fkey (posted_by)
      `)
      .eq("id", matterId)
      .single();

    return ((requests || []) as any).map((request: any) => {
      const requesterProfile = profiles?.find(p => p.user_id === request.requested_by_user_id);
      const approvals = request.matter_change_approvals || [];
      
      // Determine who can approve (dual approval: job poster + lawyer)
      const canApprove = currentUserId && (
        currentUserId === matter?.jobs?.posted_by ||
        currentUserId === matter?.instructing_lawyer_id ||
        currentUserId === matter?.responding_lawyer_id
      );

      const userApproval = approvals.find(a => a.approver_user_id === currentUserId);
      const hasUserApproved = !!userApproval;

      return {
        ...request,
        approvals: approvals as ChangeRequestApproval[],
        requested_by: {
          id: request.requested_by_user_id,
          first_name: requesterProfile?.first_name || null,
          last_name: requesterProfile?.last_name || null,
          practice_name: requesterProfile?.practice_name || null,
        },
        approvals_needed: 2, // Dual approval required
        approvals_received: approvals.filter(a => a.decision === 'approved').length,
        can_approve: canApprove && !hasUserApproved && request.status === 'under_review',
        can_implement: request.status === 'approved' && (
          currentUserId === matter?.jobs?.posted_by ||
          currentUserId === matter?.instructing_lawyer_id ||
          currentUserId === matter?.responding_lawyer_id
        )
      };
    }) as unknown as any;
  },

  // Submit approval for a change request
  async approveChangeRequest(input: ApproveChangeRequestInput): Promise<ChangeRequestApproval> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("User not authenticated");

    // Get request details to determine approver role
    const { data: request, error: requestError } = await supabase
      .from("matter_change_requests")
      .select(`
        id,
        matter_id,
        matters!inner (
          instructing_lawyer_id,
          responding_lawyer_id,
          jobs!matters_job_id_fkey (posted_by)
        )
      `)
      .eq("id", input.request_id)
      .single();

    if (requestError) throw requestError;

    // Determine approver role
    let approverRole: string;
    const matter = request.matters;
    if (user.id === matter.jobs?.posted_by) {
      approverRole = 'instructing_lawyer';
    } else if (user.id === matter.instructing_lawyer_id || user.id === matter.responding_lawyer_id) {
      approverRole = 'responding_lawyer';
    } else {
      throw new Error("User not authorized to approve this request");
    }

    // Submit approval
    const { data, error } = await supabase
      .from("matter_change_approvals")
      .insert([{
        request_id: input.request_id,
        approver_user_id: user.id,
        approver_role: approverRole,
        decision: input.decision,
        comments: input.comments
      }])
      .select()
      .single();

    if (error) throw error;

    // Check if we have dual approval and update request status
    const { data: allApprovals } = await supabase
      .from("matter_change_approvals")
      .select("decision")
      .eq("request_id", input.request_id);

    const approvedCount = allApprovals?.filter(a => a.decision === 'approved').length || 0;
    const rejectedCount = allApprovals?.filter(a => a.decision === 'rejected').length || 0;

    let newStatus = 'under_review';
    if (rejectedCount > 0) {
      newStatus = 'rejected';
    } else if (approvedCount >= 2) {
      newStatus = 'approved';
    }

    await supabase
      .from("matter_change_requests")
      .update({ status: newStatus })
      .eq("id", input.request_id);

    return data;
  },

  // Implement an approved change request
  async implementChangeRequest(requestId: string): Promise<void> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("User not authenticated");

    // Call the database function to implement the change
    const { error } = await supabase.rpc('implement_change_request', {
      p_request_id: requestId
    });

    if (error) throw error;
  },

  // Get change request by ID with full details
  async getChangeRequestById(requestId: string): Promise<ChangeRequestWithApprovals> {
    const { data: request, error } = await supabase
      .from("matter_change_requests")
      .select(`
        *,
        matter_change_approvals (
          id,
          request_id,
          approver_user_id,
          approver_role,
          decision,
          comments,
          decided_at
        ),
        matters!inner (
          id,
          title,
          instructing_lawyer_id,
          responding_lawyer_id,
          jobs!matters_job_id_fkey (posted_by)
        )
      `)
      .eq("id", requestId)
      .single();

    if (error) throw error;

    // Get requester profile
    const { data: requesterProfile } = await supabase
      .from("profiles")
      .select("user_id, first_name, last_name, practice_name")
      .eq("user_id", request.requested_by_user_id)
      .single();

    const { data: { user } } = await supabase.auth.getUser();
    const currentUserId = user?.id;

    const approvals = request.matter_change_approvals || [];
    const matter = request.matters;
    
    const canApprove = currentUserId && (
      currentUserId === matter.jobs?.posted_by ||
      currentUserId === matter.instructing_lawyer_id ||
      currentUserId === matter.responding_lawyer_id
    );

    const userApproval = approvals.find(a => a.approver_user_id === currentUserId);
    const hasUserApproved = !!userApproval;

    return {
      ...request,
      approvals: approvals as ChangeRequestApproval[],
      requested_by: {
        id: request.requested_by_user_id,
        first_name: requesterProfile?.first_name || null,
        last_name: requesterProfile?.last_name || null,
        practice_name: requesterProfile?.practice_name || null,
      },
      approvals_needed: 2,
      approvals_received: approvals.filter(a => a.decision === 'approved').length,
      can_approve: canApprove && !hasUserApproved && request.status === 'under_review',
      can_implement: request.status === 'approved' && (
        currentUserId === matter.jobs?.posted_by ||
        currentUserId === matter.instructing_lawyer_id ||
        currentUserId === matter.responding_lawyer_id
      )
    };
  },

  // Get pending change requests requiring current user's approval
  async getUserPendingChangeRequests(): Promise<ChangeRequestWithApprovals[]> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("User not authenticated");

    // Fetch under_review requests with approvals and matter context
    const { data: requests, error } = await supabase
      .from("matter_change_requests")
      .select(`
        *,
        matter_change_approvals (
          id,
          request_id,
          approver_user_id,
          approver_role,
          decision,
          comments,
          decided_at
        ),
        matters!inner (
          id,
          instructing_lawyer_id,
          responding_lawyer_id,
          jobs!matters_job_id_fkey (posted_by)
        )
      `)
      .eq("status", "under_review")
      .order("created_at", { ascending: false });

    if (error) throw error;
    const currentUserId = user.id;

    interface RequestWithDetails extends MatterChangeRequest {
      matter_change_approvals: ChangeRequestApproval[];
      matters: {
        id: string;
        instructing_lawyer_id: string;
        responding_lawyer_id: string;
        jobs: { posted_by: string };
      };
    }

    // Filter to those where user can approve and hasn't approved yet
    const eligible = (requests as RequestWithDetails[] || []).filter((r) => {
      const matter = r.matters;
      const canApprove = currentUserId === matter?.jobs?.posted_by ||
                         currentUserId === matter?.instructing_lawyer_id ||
                         currentUserId === matter?.responding_lawyer_id;
      const hasApproved = (r.matter_change_approvals || []).some((a) => a.approver_user_id === currentUserId);
      return canApprove && !hasApproved;
    });

    // Get requester profiles
    const requesterIds = [...new Set(eligible.map((r) => r.requested_by_user_id))];
    let profiles: Profile[] = [];
    if (requesterIds.length > 0) {
      const { data: profilesData } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name, practice_name")
        .in("user_id", requesterIds);
      profiles = (profilesData as Profile[]) || [];
    }

    return eligible.map((request) => {
      const requesterProfile = profiles.find(p => p.user_id === request.requested_by_user_id);
      const approvals = request.matter_change_approvals || [];
      const matter = request.matters;

      return {
        ...request,
        approvals: approvals,
        requested_by: {
          id: request.requested_by_user_id,
          first_name: requesterProfile?.first_name || null,
          last_name: requesterProfile?.last_name || null,
          practice_name: requesterProfile?.practice_name || null,
        },
        approvals_needed: 2,
        approvals_received: approvals.filter((a) => a.decision === 'approved').length,
        can_approve: true,
        can_implement: false,
      };
    });
  },

  // New: initial job attachments for the matter (Schedule of originals)
  async getJobInitialAttachments(matterId: string) {
    const { data, error } = await supabase.rpc('get_job_initial_attachments', {
      p_matter_id: matterId,
    });
    if (error) throw error;
    return (data || []) as Array<{
      id: string;
      file_name: string;
      file_type: string | null;
      file_size: number | null;
      uploaded_at: string;
    }>;
  }
};
