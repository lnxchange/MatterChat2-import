import { PDFDocument, StandardFonts } from 'pdf-lib';

export interface AttachmentItem {
  id: string;
  file_name: string;
  file_type?: string | null;
  file_size?: number | null;
  uploaded_at: string;
}

interface Milestone {
  order_index: number;
  title: string;
  milestone_type: string;
  description: string;
  amount: number;
  due_date: string;
}

interface Job {
  job_title: string;
  practice_area_required: string;
  payment_type: string;
  hourly_rate: number;
  fixed_budget: number;
  estimated_hours: number;
  payment_terms: string;
  confidentiality_level: string;
  urgency_level: string;
  timeline_deadline: string;
  milestones: Milestone[];
}

interface Matter {
  id: string;
  title: string;
  jobs: Job | null;
}

export interface BuildAgreedTermsOptions {
  matter: Matter;
  attachments: AttachmentItem[];
  tos?: { title: string; version: string; effective_at: string; content_md: string } | null;
}

function wrapText(text: string, maxChars = 90): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current.length ? current + ' ' + w : w;
    if (test.length > maxChars) {
      if (current) lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function buildAgreedJobTermsPdf({ matter, attachments, tos }: BuildAgreedTermsOptions) {
  const pdfDoc = await PDFDocument.create();
  let page = pdfDoc.addPage();
  const { width, height } = page.getSize();
  const margin = 50;
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  let y = height - margin;

  const drawHeader = (title: string) => {
    y -= 24;
    page.drawText(title, { x: margin, y, size: 16, font: fontBold });
    y -= 8;
    page.drawLine({ start: { x: margin, y }, end: { x: width - margin, y }, thickness: 1 });
    y -= 12;
  };

  const drawParagraph = (label: string, value?: string | number | null) => {
    if (!value && value !== 0) return;
    const text = `${label}: ${String(value)}`;
    const lines = wrapText(text);
    for (const line of lines) {
      if (y < margin + 60) newPage();
      page.drawText(line, { x: margin, y, size: 11, font });
      y -= 14;
    }
    y -= 4;
  };

  const newPage = () => {
    const p = pdfDoc.addPage();
    y = p.getSize().height - margin;
    page = p; // rebind
  };

  // Title
  page.drawText('Agreed Job Terms', { x: margin, y, size: 22, font: fontBold });
  y -= 18;
  page.drawText(`Matter: ${matter?.title ?? matter?.id}`, { x: margin, y, size: 12, font });
  y -= 14;
  page.drawText(`Generated: ${new Date().toLocaleString()}`, { x: margin, y, size: 10, font });
  y -= 18;

  // Section: Job Summary
  drawHeader('Job Summary');
  drawParagraph('Job Title', matter?.jobs?.job_title);
  drawParagraph('Practice Area', matter?.jobs?.practice_area_required);
  drawParagraph('Payment Type', matter?.jobs?.payment_type);
  drawParagraph('Hourly Rate', matter?.jobs?.hourly_rate ? `$${matter.jobs.hourly_rate}` : null);
  drawParagraph('Fixed Budget', matter?.jobs?.fixed_budget ? `$${matter.jobs.fixed_budget}` : null);
  drawParagraph('Estimated Hours', matter?.jobs?.estimated_hours);
  drawParagraph('Payment Terms', matter?.jobs?.payment_terms);
  drawParagraph('Confidentiality Level', matter?.jobs?.confidentiality_level);
  drawParagraph('Urgency', matter?.jobs?.urgency_level);
  drawParagraph('Timeline Deadline', matter?.jobs?.timeline_deadline);

  // Section: Milestones
  drawHeader('Milestones');
  const milestones = (matter?.jobs?.milestones || []).sort((a: Milestone, b: Milestone) => (a.order_index ?? 0) - (b.order_index ?? 0));
  if (!milestones.length) {
    drawParagraph('Milestones', 'None');
  } else {
    milestones.forEach((m: Milestone, idx: number) => {
      drawParagraph(`Milestone ${idx + 1}`, `${m.title} (${m.milestone_type || 'standard'})`);
      if (m.description) drawParagraph('  Description', m.description);
      if (m.amount != null) drawParagraph('  Amount', `$${m.amount}`);
      if (m.due_date) drawParagraph('  Due Date', m.due_date);
      drawParagraph('', '');
    });
  }

  // Section: Schedule A - Initial Attachments
  drawHeader('Schedule A: Initial Attachments');
  if (!attachments.length) {
    drawParagraph('Attachments', 'No initial attachments were provided in the job post.');
  } else {
    attachments.forEach((a, i) => {
      const info = `${i + 1}. ${a.file_name} (${a.file_type || 'file'}, ${a.file_size ? `${Math.round((a.file_size/1024/1024)*100)/100} MB` : 'N/A'}) uploaded ${new Date(a.uploaded_at).toLocaleDateString()}`;
      const lines = wrapText(info);
      for (const line of lines) {
        if (y < margin + 60) newPage();
        page.drawText(line, { x: margin, y, size: 11, font });
        y -= 14;
      }
    });
  }

  // Optional Appendix: Terms of Service at acceptance
  if (tos) {
    drawHeader(`Appendix: ${tos.title} (Version ${tos.version}, effective ${new Date(tos.effective_at).toLocaleDateString()})`);
    const lines = wrapText(tos.content_md || '');
    for (const line of lines) {
      if (y < margin + 60) newPage();
      page.drawText(line, { x: margin, y, size: 10, font });
      y -= 12;
    }
  }

  const bytes = await pdfDoc.save();
  return bytes;
}
