
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useCurrentLegalDoc, useUserAcceptances, useRecordAcceptance } from "@/hooks/useLegalDocuments";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";

const LegalAcceptanceGate = () => {
  const { user, loading } = useAuth();
  const { toast } = useToast();

  const tosQuery = useCurrentLegalDoc("terms_of_service");
  const privacyQuery = useCurrentLegalDoc("privacy_policy");

  const currentDocs = useMemo(() => {
    const docs = [];
    if (tosQuery.data) docs.push(tosQuery.data);
    if (privacyQuery.data) docs.push(privacyQuery.data);
    return docs;
  }, [tosQuery.data, privacyQuery.data]);

  const docIds = useMemo(() => currentDocs.map((d) => d.id), [currentDocs]);
  const acceptancesQuery = useUserAcceptances(docIds);

  const recordAcceptance = useRecordAcceptance();

  const [tosChecked, setTosChecked] = useState(false);
  const [privacyChecked, setPrivacyChecked] = useState(false);

  // Reset checkboxes when docs change
  useEffect(() => {
    setTosChecked(false);
    setPrivacyChecked(false);
  }, [tosQuery.data?.id, privacyQuery.data?.id]);

  const hasAccepted = (docId?: string) => {
    if (!docId) return true; // no doc published => no acceptance required
    const acc = (acceptancesQuery.data || []).find((a) => a.document_id === docId);
    return !!acc;
  };

  const tosAccepted = hasAccepted(tosQuery.data?.id);
  const privacyAccepted = hasAccepted(privacyQuery.data?.id);

  const shouldShow =
    !!user && !loading &&
    !tosQuery.isLoading && !privacyQuery.isLoading &&
    !acceptancesQuery.isLoading &&
    // Only show if there is at least one current doc not yet accepted
    ((!tosAccepted && !!tosQuery.data) || (!privacyAccepted && !!privacyQuery.data));

  const isBusy = recordAcceptance.isPending;

  const handleAccept = async () => {
    try {
      const toAccept: string[] = [];
      if (tosQuery.data && !tosAccepted) toAccept.push(tosQuery.data.id);
      if (privacyQuery.data && !privacyAccepted) toAccept.push(privacyQuery.data.id);
      await Promise.all(toAccept.map((id) => recordAcceptance.mutateAsync({ documentId: id })));
      toast({ title: "Thank you", description: "Your acceptance has been recorded." });
    } catch (e) {
      const error = e as { message: string };
      toast({ title: "Error", description: error.message || "Failed to record acceptance", variant: "destructive" });
    }
  };

  // If not signed in, or no docs, or already accepted, render nothing
  if (!shouldShow) return null;

  const needTos = !!tosQuery.data && !tosAccepted;
  const needPrivacy = !!privacyQuery.data && !privacyAccepted;

  const canConfirm =
    (!needTos || tosChecked) &&
    (!needPrivacy || privacyChecked) &&
    !isBusy;

  return (
    <Dialog open>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Please review and accept our updated terms</DialogTitle>
          <DialogDescription className="space-y-2">
            We’ve updated our legal documents. You need to accept the latest versions to continue using the app.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {needTos && tosQuery.data && (
            <label className="flex items-start gap-3 cursor-pointer">
              <Checkbox checked={tosChecked} onCheckedChange={(v) => setTosChecked(!!v)} />
              <div className="space-y-1">
                <div className="font-medium">Terms of Service (v{tosQuery.data.version})</div>
                <div className="text-sm text-muted-foreground">
                  Effective {new Date(tosQuery.data.effective_at).toLocaleDateString()}
                  {" • "}
                  <a href="/legal/terms" target="_blank" rel="noopener noreferrer" className="text-primary underline">
                    Read full Terms
                  </a>
                </div>
                {tosQuery.data.summary && (
                  <div className="text-sm text-foreground whitespace-pre-wrap">{tosQuery.data.summary}</div>
                )}
              </div>
            </label>
          )}

          {needPrivacy && privacyQuery.data && (
            <label className="flex items-start gap-3 cursor-pointer">
              <Checkbox checked={privacyChecked} onCheckedChange={(v) => setPrivacyChecked(!!v)} />
              <div className="space-y-1">
                <div className="font-medium">Privacy Policy (v{privacyQuery.data.version})</div>
                <div className="text-sm text-muted-foreground">
                  Effective {new Date(privacyQuery.data.effective_at).toLocaleDateString()}
                  {" • "}
                  <a href="/legal/privacy" target="_blank" rel="noopener noreferrer" className="text-primary underline">
                    Read full Privacy Policy
                  </a>
                </div>
                {privacyQuery.data.summary && (
                  <div className="text-sm text-foreground whitespace-pre-wrap">{privacyQuery.data.summary}</div>
                )}
              </div>
            </label>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 pt-4">
          <Button
            onClick={handleAccept}
            disabled={!canConfirm}
          >
            {isBusy ? (<span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Saving...</span>) : "I Accept"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default LegalAcceptanceGate;
