import { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { MatterQueries } from '@/lib/api/queries/matterQueries';
import { legalQueries } from '@/lib/api/queries/legalQueries';
import { buildAgreedJobTermsPdf } from '@/lib/pdf/agreedTermsPdf';
import { FileDown } from 'lucide-react';

interface Matter {
  id: string;
  title: string;
  start_date: string;
  created_at: string;
  instructing_lawyer_id: string;
  responding_lawyer_id: string;
  jobs: {
    job_title: string;
  } | null;
}

interface AgreedJobTermsCardProps {
  matter: Matter;
}

export function AgreedJobTermsCard({ matter }: AgreedJobTermsCardProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [includeTos, setIncludeTos] = useState(true);
  const [downloading, setDownloading] = useState(false);

  const canAccess = useMemo(() => {
    if (!user || !matter) return false;
    const uid = user.id;
    return uid === matter?.instructing_lawyer_id || uid === matter?.responding_lawyer_id;
  }, [user, matter]);

  const handleDownload = async () => {
    if (!matter?.id) return;
    try {
      setDownloading(true);

      const attachments = await MatterQueries.getJobInitialAttachments(matter.id);

      interface TOS {
        title: string;
        version: string;
        effective_at: string;
        content_md: string;
      }
      let tos: TOS | null = null;
      if (includeTos) {
        const at = matter?.start_date || matter?.created_at || new Date().toISOString();
        tos = await legalQueries.getAt('terms_of_service', at);
      }

      const bytes = await buildAgreedJobTermsPdf({ matter, attachments, tos });
      const blob = new Blob([bytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeTitle = (matter?.title || matter?.jobs?.job_title || 'agreed-job-terms').toString().replace(/[^a-z0-9\-_]+/gi, '-').toLowerCase();
      a.download = `${safeTitle}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast({ title: 'Download started', description: 'Your PDF is being downloaded.' });
    } catch (e) {
      console.error('Failed to generate PDF', e);
      toast({ title: 'Failed to download', description: 'Could not generate the PDF.', variant: 'destructive' });
    } finally {
      setDownloading(false);
    }
  };

  if (!canAccess) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileDown className="h-5 w-5" />
          Agreed Job Terms
        </CardTitle>
        <CardDescription>
          Download a PDF summary of the agreed job terms, milestones, and initial attachments.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <Switch id="include-tos" checked={includeTos} onCheckedChange={setIncludeTos} />
          <Label htmlFor="include-tos">Include Terms of Service at acceptance</Label>
        </div>
        <Button onClick={handleDownload} disabled={downloading}>
          <FileDown className="h-4 w-4 mr-2" />
          {downloading ? 'Preparing…' : 'Download PDF'}
        </Button>
      </CardContent>
    </Card>
  );
}
