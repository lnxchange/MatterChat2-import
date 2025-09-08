
import { useState, useMemo } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { useLegalDocumentsByType, useCreateLegalDraft, useUpdateLegalDraft, usePublishLegalDoc } from "@/hooks/useLegalDocuments";
import type { LegalDocType, LegalDocument } from "@/lib/api/queries/legalQueries";
import { Loader2, FileText } from "lucide-react";

function DocManager({ docType }: { docType: LegalDocType }) {
  const { data, isLoading, error } = useLegalDocumentsByType(docType);
  const createDraft = useCreateLegalDraft();
  const updateDraft = useUpdateLegalDraft();
  const publishDoc = usePublishLegalDoc();
  const { toast } = useToast();

  const latestDraft = useMemo(() => (data || []).find((d) => d.is_draft), [data]);

  const [form, setForm] = useState<{
    title: string;
    version: string;
    effective_at: string;
    summary: string;
    change_notes: string;
    content_md: string;
  }>({
    title: latestDraft?.title || (docType === "terms_of_service" ? "Terms of Service" : "Privacy Policy"),
    version: latestDraft?.version || "",
    effective_at: latestDraft?.effective_at || new Date().toISOString().slice(0, 16),
    summary: latestDraft?.summary || "",
    change_notes: latestDraft?.change_notes || "",
    content_md: latestDraft?.content_md || "",
  });

  // Update form when latestDraft changes

  useMemo(() => {
    if (latestDraft) {
      setForm({
        title: latestDraft.title || (docType === "terms_of_service" ? "Terms of Service" : "Privacy Policy"),
        version: latestDraft.version || "",
        effective_at: latestDraft.effective_at?.slice(0, 16),
        summary: latestDraft.summary || "",
        change_notes: latestDraft.change_notes || "",
        content_md: latestDraft.content_md || "",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestDraft?.id]);

  const handleCreateOrSave = async () => {
    const payload = {
      doc_type: docType,
      title: form.title.trim(),
      version: form.version.trim(),
      content_md: form.content_md,
      summary: form.summary || null,
      change_notes: form.change_notes || null,
      content_html: null as string | null,
      effective_at: new Date(form.effective_at).toISOString(),
    };

    try {
      if (latestDraft) {
        await updateDraft.mutateAsync({ id: latestDraft.id, updates: payload });
        toast({ title: "Draft updated" });
      } else {
        await createDraft.mutateAsync(payload);
        toast({ title: "Draft created" });
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to save draft";
      toast({ title: "Error", description: message, variant: "destructive" });
    }
  };

  const handlePublish = async () => {
    if (!latestDraft) return;
    try {
      await publishDoc.mutateAsync({ id: latestDraft.id });
      toast({ title: "Document published" });
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to publish";
      toast({ title: "Error", description: message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            {docType === "terms_of_service" ? "Terms of Service" : "Privacy Policy"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading documents...
            </div>
          ) : error ? (
            <div className="text-destructive">Failed to load documents.</div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="grid gap-2">
                    <label className="text-sm font-medium">Title</label>
                    <Input
                      value={form.title}
                      onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                      placeholder={docType === "terms_of_service" ? "Terms of Service" : "Privacy Policy"}
                    />
                  </div>
                  <div className="grid gap-2">
                    <label className="text-sm font-medium">Version</label>
                    <Input
                      value={form.version}
                      onChange={(e) => setForm((f) => ({ ...f, version: e.target.value }))}
                      placeholder="e.g. v1.0 or 2025-01"
                    />
                  </div>
                  <div className="grid gap-2">
                    <label className="text-sm font-medium">Effective at</label>
                    <Input
                      type="datetime-local"
                      value={form.effective_at}
                      onChange={(e) => setForm((f) => ({ ...f, effective_at: e.target.value }))}
                    />
                  </div>
                  <div className="grid gap-2">
                    <label className="text-sm font-medium">Summary (optional)</label>
                    <Textarea
                      value={form.summary}
                      onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
                      placeholder="Highlights of changes (shown to users when asked to accept)"
                      className="min-h-[80px]"
                    />
                  </div>
                  <div className="grid gap-2">
                    <label className="text-sm font-medium">Editor notes (optional)</label>
                    <Textarea
                      value={form.change_notes}
                      onChange={(e) => setForm((f) => ({ ...f, change_notes: e.target.value }))}
                      placeholder="Internal notes about the revision"
                      className="min-h-[80px]"
                    />
                  </div>
                </div>

                <div className="grid gap-2">
                  <label className="text-sm font-medium">Content (Markdown)</label>
                  <Textarea
                    value={form.content_md}
                    onChange={(e) => setForm((f) => ({ ...f, content_md: e.target.value }))}
                    placeholder={"Paste or type the full policy content in Markdown"}
                    className="min-h-[420px]"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 pt-4">
                <Button onClick={handleCreateOrSave} disabled={createDraft.isPending || updateDraft.isPending}>
                  {(latestDraft ? "Save Draft" : "Create Draft")}
                </Button>
                <Button
                  variant="secondary"
                  onClick={handlePublish}
                  disabled={!latestDraft || publishDoc.isPending}
                  title={!latestDraft ? "Create or load a draft before publishing" : "Publish the current draft"}
                >
                  Publish
                </Button>
                <Button variant="outline" asChild>
                  <a href={docType === "terms_of_service" ? "/legal/terms" : "/legal/privacy"} target="_blank" rel="noopener noreferrer">
                    View public page
                  </a>
                </Button>
              </div>

              <Separator className="my-6" />

              <div className="space-y-2">
                <div className="text-sm font-medium">History</div>
                <div className="rounded-md border">
                  <div className="grid grid-cols-5 gap-2 p-2 text-xs font-medium text-muted-foreground">
                    <div>Version</div>
                    <div>Status</div>
                    <div>Effective</div>
                    <div>Published</div>
                    <div>Updated</div>
                  </div>
                  <div className="divide-y">
                    {(data || []).map((d: LegalDocument) => (
                      <div key={d.id} className="grid grid-cols-5 gap-2 p-2 text-sm">
                        <div className="truncate">{d.version}</div>
                        <div className={d.is_draft ? "text-orange-600" : "text-green-600"}>
                          {d.is_draft ? "Draft" : "Published"}
                        </div>
                        <div>{d.effective_at ? new Date(d.effective_at).toLocaleString() : "-"}</div>
                        <div>{d.published_at ? new Date(d.published_at).toLocaleString() : "-"}</div>
                        <div>{d.updated_at ? new Date(d.updated_at).toLocaleString() : "-"}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

const AdminLegalDocuments = () => {
  return (
    <div className="container mx-auto py-6 space-y-6">
      <h1 className="text-2xl font-bold">Legal Documents</h1>
      <p className="text-sm text-muted-foreground">
        Create drafts, edit content, and publish new versions of the Terms of Service and Privacy Policy.
      </p>

      <Tabs defaultValue="terms">
        <TabsList className="grid grid-cols-2 w-full sm:w-auto">
          <TabsTrigger value="terms">Terms of Service</TabsTrigger>
          <TabsTrigger value="privacy">Privacy Policy</TabsTrigger>
        </TabsList>

        <TabsContent value="terms" className="mt-4">
          <DocManager docType="terms_of_service" />
        </TabsContent>
        <TabsContent value="privacy" className="mt-4">
          <DocManager docType="privacy_policy" />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AdminLegalDocuments;
