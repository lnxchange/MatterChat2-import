
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useCurrentLegalDoc } from "@/hooks/useLegalDocuments";
import { Loader2 } from "lucide-react";
import DOMPurify from "dompurify";
const Terms = () => {
  const { data, isLoading, error } = useCurrentLegalDoc("terms_of_service");

  if (isLoading) {
    return (
      <div className="container mx-auto max-w-3xl py-8">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          Loading Terms of Service...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto max-w-3xl py-8 text-destructive">
        Failed to load Terms of Service. Please try again later.
      </div>
    );
  }

  if (!data) {
    return (
      <div className="container mx-auto max-w-3xl py-8 text-muted-foreground">
        No published Terms of Service found.
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-3xl py-8">
      <Card>
        <CardHeader>
          <CardTitle className="flex flex-col gap-1">
            <span>{data.title || "Terms of Service"}</span>
            <span className="text-sm font-normal text-muted-foreground">
              Version {data.version} • Effective {new Date(data.effective_at).toLocaleDateString()}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="prose dark:prose-invert max-w-none">
          {data.content_html ? (
            <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(data.content_html) }} />
          ) : (
            <pre className="whitespace-pre-wrap text-foreground">{data.content_md}</pre>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Terms;
