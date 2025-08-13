import React from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DocumentManager } from "./DocumentManager";
import { DraftsPanel } from "./DraftsPanel";

interface MatterDocumentsSectionProps {
  matterId: string;
}

export const MatterDocumentsSection: React.FC<MatterDocumentsSectionProps> = ({ matterId }) => {
  return (
    <section aria-label="Documents">
      <Tabs defaultValue="correspondence" className="w-full">
        <TabsList>
          <TabsTrigger value="correspondence">Correspondence</TabsTrigger>
          <TabsTrigger value="drafts">Drafts</TabsTrigger>
        </TabsList>
        <TabsContent value="correspondence" className="mt-4">
          <DocumentManager matterId={matterId} viewMode="emails" />
        </TabsContent>
        <TabsContent value="drafts" className="mt-4">
          <DraftsPanel matterId={matterId} />
        </TabsContent>
      </Tabs>
    </section>
  );
};
