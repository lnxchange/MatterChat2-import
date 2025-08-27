import { DocumentCategoryConfig } from "@/types/domains/document.types";

interface EmptyDocumentStateProps {
  categoryConfig: DocumentCategoryConfig;
}

export function EmptyDocumentState({ categoryConfig }: EmptyDocumentStateProps) {
  return (
    <div className="text-center py-8 text-muted-foreground" role="status">
      <div className="flex flex-col items-center">
        <categoryConfig.icon 
          className="w-12 h-12 mb-4 opacity-50" 
          aria-hidden="true"
        />
        <p className="font-medium">{categoryConfig.emptyStateMessage}</p>
        <p className="text-sm mt-2 max-w-md">
          {categoryConfig.description}
        </p>
      </div>
    </div>
  );
}