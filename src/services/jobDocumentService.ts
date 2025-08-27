import { supabase } from "@/integrations/supabase/client";

export interface JobDocumentRecord {
  id: string;
  job_id: string;
  file_name: string;
  file_url: string; // path in bucket
  folder_path: string;
  file_type: string | null;
  file_size: number | null;
  uploaded_at: string;
  uploaded_by_profile_id: string | null;
  description?: string | null;
  migrated_to_matter_id?: string | null;
  migrated_at?: string | null;
}

export class JobDocumentService {
  static async getUserProfileId(userId: string): Promise<string | null> {
    const { data, error } = await supabase
      .from("profiles")
      .select("id")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    return data?.id ?? null;
    
  }

  static async uploadJobDocuments(jobId: string, files: File[], postedByUserId: string) {
    if (!files || files.length === 0) return [] as JobDocumentRecord[];

    const profileId = await this.getUserProfileId(postedByUserId);

    const uploadedRecords: JobDocumentRecord[] = [];

    for (const file of files) {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `jobs/${jobId}/supporting/${Date.now()}_${safeName}`;

      const { error: uploadError } = await supabase
        .storage
        .from("job-documents")
        .upload(path, file, { contentType: file.type || undefined, upsert: false });

      if (uploadError) {
        console.error("Upload failed for", file.name, uploadError);
        throw uploadError;
      }

      const { data: record, error: insertError } = await supabase
        .from("job_documents")
        .insert({
          job_id: jobId,
          file_name: file.name,
          file_url: path,
          folder_path: path,
          file_type: file.type || null,
          file_size: file.size || null,
          uploaded_by_profile_id: profileId,
        })
        .select()
        .single();

      if (insertError) {
        console.error("Failed to insert job_documents row for", file.name, insertError);
        throw insertError;
      }

      uploadedRecords.push(record as unknown as JobDocumentRecord);
    }

    return uploadedRecords;
  }

  static async migrateJobDocumentsToMatter(jobId: string, matterId: string) {
    // Fetch job documents
    const { data: docs, error } = await supabase
      .from("job_documents")
      .select("*")
      .eq("job_id", jobId);

    if (error) throw error;
    if (!docs || docs.length === 0) return [];

    const migrated: string[] = [];

    for (const doc of docs) {
      // Download from job-documents
      const { data: fileData, error: dlErr } = await supabase
        .storage
        .from("job-documents")
        .download(doc.file_url);
      if (dlErr) {
        console.error("Download failed for", doc.file_url, dlErr);
        throw dlErr;
      }

      const newPath = `matters/${matterId}/correspondence/${doc.file_name}`;

      // Upload to matter-documents
      const { error: upErr } = await supabase
        .storage
        .from("matter-documents")
        .upload(newPath, fileData, { contentType: doc.file_type || undefined, upsert: true });
      if (upErr) {
        console.error("Upload to matter bucket failed for", doc.file_name, upErr);
        throw upErr;
      }

      // Insert into matter_documents table
      const { error: insertMatterErr } = await supabase
        .from("matter_documents")
        .insert({
          matter_id: matterId,
          file_name: doc.file_name,
          file_url: newPath,
          folder_path: newPath,
          file_type: doc.file_type,
          file_size: doc.file_size,
          uploaded_at: new Date().toISOString(),
          uploaded_by_profile_id: doc.uploaded_by_profile_id,
          document_category: "correspondence",
          file_mime_type: doc.file_type,
        });
      if (insertMatterErr) {
        console.error("Failed to insert matter_documents row for", doc.file_name, insertMatterErr);
        throw insertMatterErr;
      }

      // Mark migrated and remove from job bucket
      const { error: updateDocErr } = await supabase
        .from("job_documents")
        .update({ migrated_to_matter_id: matterId, migrated_at: new Date().toISOString() })
        .eq("id", doc.id);
      if (updateDocErr) {
        console.warn("Failed to mark job_document migrated", doc.id, updateDocErr);
      }

      const { error: rmErr } = await supabase
        .storage
        .from("job-documents")
        .remove([doc.file_url]);
      if (rmErr) {
        console.warn("Failed to delete original job document", doc.file_url, rmErr);
      }

      migrated.push(doc.id);
    }

    return migrated;
  }
}
