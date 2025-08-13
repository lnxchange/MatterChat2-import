import React, { useEffect, useMemo } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import Navigation from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft } from "lucide-react";
import { MatterDocumentsSection } from "@/components/documents/MatterDocumentsSection";

const MatterDocuments: React.FC = () => {
  const { matterId } = useParams();
  const [sp] = useSearchParams();
  const tab = sp.get("tab");
  const defaultTab = useMemo(() => (tab === 'drafts' ? 'drafts' : 'correspondence'), [tab]);

  useEffect(() => {
    document.title = `Documents | Matter ${matterId}`;
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', 'Documents for this matter: correspondence and drafts.');
  }, [matterId]);

  if (!matterId) return null;

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <div className="max-w-6xl mx-auto px-3 sm:px-6 py-8">
        <div className="mb-4">
          <Link to={`/matters/${matterId}`}>
            <Button variant="ghost">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Matter
            </Button>
          </Link>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>
              Documents
            </CardTitle>
          </CardHeader>
          <CardContent>
            <MatterDocumentsSection matterId={matterId} defaultTab={defaultTab} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default MatterDocuments;
