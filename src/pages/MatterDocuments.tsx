import React, { useEffect, useMemo } from "react";
import { useParams, useSearchParams } from "react-router-dom";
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
    <div className="p-6">
      <MatterDocumentsSection matterId={matterId} defaultTab={defaultTab} />
    </div>
  );
};

export default MatterDocuments;
