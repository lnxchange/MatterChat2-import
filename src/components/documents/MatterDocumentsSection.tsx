import React from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DocumentManager } from "./DocumentManager";
import { DraftsPanel } from "./DraftsPanel";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

interface MatterDocumentsSectionProps {
  matterId: string;
  defaultTab?: 'correspondence' | 'drafts';
}

export const MatterDocumentsSection: React.FC<MatterDocumentsSectionProps> = ({ matterId, defaultTab = 'correspondence' }) => {
  return (
    <section aria-label="Documents">
      <Tabs defaultValue={defaultTab} className="w-full">
        <div className="flex items-center justify-between gap-2">
          <TabsList>
            <TabsTrigger value="correspondence">Correspondence</TabsTrigger>
            <TabsTrigger value="drafts">Drafts</TabsTrigger>
          </TabsList>
          <Link to={`/matters/${matterId}`} aria-label="Back to Matter">
            <Button variant="ghost">Back to Matter</Button>
          </Link>
        </div>
        <TabsContent value="correspondence" className="mt-4">
          <DocumentManager matterId={matterId} viewMode="emails" disableFullscreenToggle />
        </TabsContent>
        <TabsContent value="drafts" className="mt-4">
          <DraftsPanel matterId={matterId} />
        </TabsContent>
      </Tabs>
    </section>
  );
};
