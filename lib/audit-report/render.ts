import { launchPdfBrowser } from '@/lib/pdf/launch-browser';
import { buildAuditReportHtml } from '@/lib/audit-report/html';
import { buildClientReportHtml } from '@/lib/audit-report/client-html';
import type { AuditReportData } from '@/lib/audit-report/data';

export type AuditReportVersion = 'client' | 'technique';

/** Rapport client (court) ; annexe technique sur demande, ou pour un ancien audit sans sujet reconnu. */
export async function renderAuditReportPdf(data: AuditReportData, summary: string[] = [], version: AuditReportVersion = 'client'): Promise<Buffer> {
  const simple = version === 'client' && data.brief ? buildClientReportHtml(data, data.brief) : null;
  const margin = simple
    ? { top: '18mm', bottom: '18mm', left: '18mm', right: '18mm' }
    : { top: '15mm', bottom: '15mm', left: '12mm', right: '12mm' };
  const browser = await launchPdfBrowser();
  try {
    const page = await browser.newPage();
    await page.setContent(simple ?? buildAuditReportHtml(data, summary), { waitUntil: 'load' }); // HTML autonome (aucune ressource externe) : « load » suffit
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const pdf = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin,
      ...(simple && {
        displayHeaderFooter: true,
        headerTemplate: '<span></span>',
        footerTemplate: '<div style="width:100%;padding:0 18mm;font:8pt Arial,sans-serif;color:#4d585d;text-align:right"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
      }),
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}
