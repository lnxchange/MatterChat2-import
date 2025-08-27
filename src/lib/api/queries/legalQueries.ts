
import { supabase } from "@/integrations/supabase/client";

export type LegalDocType = "terms_of_service" | "privacy_policy";

export interface LegalDocument {
  id: string;
  doc_type: LegalDocType;
  version: string;
  title: string;
  content_md: string;
  content_html?: string | null;
  summary?: string | null;
  change_notes?: string | null;
  effective_at: string;
  published_at?: string | null;
  is_draft: boolean;
  created_at: string;
  updated_at: string;
  created_by?: string | null;
  updated_by?: string | null;
}

export interface UserLegalAcceptance {
  id: string;
  user_id: string;
  document_id: string;
  doc_type: LegalDocType;
  accepted_version: string;
  accepted_at: string;
  user_agent?: string | null;
  ip_address?: string | null;
  created_at: string;
}

export const legalQueries = {
  getCurrent: async (docType: LegalDocType) => {
    const { data, error } = await supabase.rpc("get_current_legal_document", {
      p_doc_type: docType,
    });
    if (error) throw error;
    return data as LegalDocument | null;
  },

  listByType: async (docType: LegalDocType) => {
    const { data, error } = await supabase
      .from("legal_documents")
      .select("*")
      .eq("doc_type", docType)
      .order("effective_at", { ascending: false })
      .order("published_at", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data || []) as LegalDocument[];
  },

  createDraft: async (doc: Omit<LegalDocument, "id" | "created_at" | "updated_at" | "is_draft" | "published_at"> & { is_draft?: boolean; published_at?: string | null }) => {
    const payload = {
      ...doc,
      is_draft: true,
      published_at: null,
    };
    const { data, error } = await supabase
      .from("legal_documents")
      .insert(payload)
      .select("*")
      .single();
    if (error) throw error;
    return data as LegalDocument;
  },

  updateDraft: async (id: string, updates: Partial<Pick<LegalDocument, "title" | "version" | "content_md" | "content_html" | "summary" | "change_notes" | "effective_at">>) => {
    const { data, error } = await supabase
      .from("legal_documents")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw error;
    return data as LegalDocument;
  },

  publish: async (id: string, publishedAt?: string) => {
    const { data, error } = await supabase
      .from("legal_documents")
      .update({
        is_draft: false,
        published_at: publishedAt ?? new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw error;
    return data as LegalDocument;
  },

  // New: fetch the legal doc at a specific time (e.g., matter acceptance)
  getAt: async (docType: LegalDocType, atIso: string) => {
    const { data, error } = await supabase.rpc("get_legal_document_at", {
      p_doc_type: docType,
      p_at: atIso,
    });
    if (error) throw error;
    return data as LegalDocument | null;
  },

  getUserAcceptances: async (docIds: string[]) => {
    const ids = (docIds || []).filter((id): id is string => !!id);
    if (!ids.length) return [] as UserLegalAcceptance[];
    const { data, error } = await supabase
      .from("user_legal_acceptances")
      .select("*")
      .in("document_id", ids);
    if (error) throw error;
    return (data || []) as UserLegalAcceptance[];
  },

  recordAcceptance: async (documentId: string, userAgent?: string | null) => {
    const { data, error } = await supabase.rpc("record_legal_acceptance", {
      p_document_id: documentId,
      p_user_agent: userAgent ?? (typeof navigator !== "undefined" ? navigator.userAgent : null),
      p_ip: null,
    });
    if (error) throw error;
    return data as string; // acceptance id
  },
};
