
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { legalQueries, LegalDocType, LegalDocument } from "@/lib/api/queries/legalQueries";

export const useCurrentLegalDoc = (docType: LegalDocType) => {
  return useQuery({
    queryKey: ["legal", "current", docType],
    queryFn: () => legalQueries.getCurrent(docType),
  });
};

export const useLegalDocumentsByType = (docType: LegalDocType) => {
  return useQuery({
    queryKey: ["legal", "list", docType],
    queryFn: () => legalQueries.listByType(docType),
  });
};

export const useCreateLegalDraft = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (doc: {
      doc_type: LegalDocType;
      title: string;
      version: string;
      content_md: string;
      content_html?: string | null;
      summary?: string | null;
      change_notes?: string | null;
      effective_at: string;
    }) => legalQueries.createDraft(doc as any),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["legal"] });
    },
  });
};

export const useUpdateLegalDraft = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<Pick<LegalDocument, "title" | "version" | "content_md" | "content_html" | "summary" | "change_notes" | "effective_at">> }) =>
      legalQueries.updateDraft(id, updates),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["legal"] });
    },
  });
};

export const usePublishLegalDoc = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, publishedAt }: { id: string; publishedAt?: string }) => legalQueries.publish(id, publishedAt),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["legal"] });
    },
  });
};

export const useUserAcceptances = (docIds: string[]) => {
  return useQuery({
    queryKey: ["legal", "acceptances", docIds.join(",")],
    queryFn: () => legalQueries.getUserAcceptances(docIds),
    enabled: docIds.length > 0,
  });
};

export const useRecordAcceptance = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ documentId }: { documentId: string }) => legalQueries.recordAcceptance(documentId),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["legal", "acceptances"] });
    },
  });
};
