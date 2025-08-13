import React, { useEffect } from "react";
import { DocumentManager } from "@/components/documents/DocumentManager";

const EmailsPage: React.FC = () => {
  useEffect(() => {
    document.title = "Lex Nova Guild Emails | Document Preview";
    const meta = document.querySelector('meta[name="description"]');
    if (meta) {
      meta.setAttribute('content', 'Review and preview legal emails with metadata-first SharePoint-style interface.');
    }
  }, []);

  return (
    <main className="h-screen">
      <header className="px-4 py-3 border-b border-border">
        <h1 className="text-xl font-semibold text-foreground">Email Document Review</h1>
      </header>
      <section className="h-[calc(100vh-56px)]">
        <DocumentManager viewMode="emails" />
      </section>
    </main>
  );
};

export default EmailsPage;
