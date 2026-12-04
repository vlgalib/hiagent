import type { JobReceipt, ReportDocument } from '@hiagent/shared';
import { anchorReceiptToHcs } from '../adapters/hedera';
import { store } from '../store/store';

export interface ObserveSpan {
  traceId: string;
  spanName: string;
  actor: string;
  status: 'ok' | 'error';
  durationMs: number;
  metadata?: Record<string, unknown>;
}

export const evidenceStore = {
  saveReport(report: ReportDocument) {
    store.saveReport(report);
  },

  saveReceipt(receipt: JobReceipt) {
    store.saveReceipt(receipt);
  },

  getReceipt(jobId: string): JobReceipt | undefined {
    return store.getReceipt(jobId);
  },

  async anchorHcs(jobId: string, reportHash: string) {
    return anchorReceiptToHcs({ jobId, reportHash });
  },

  /**
   * Non-blocking export of report to isolated DocsMint workspace if configured.
   * Report always remains safely persisted in PostgreSQL regardless of export status.
   */
  async exportReportToDocsMint(report: ReportDocument): Promise<'exported' | 'failed' | 'pending'> {
    const baseUrl = process.env.DOCSMINT_API_URL;
    const apiKey = process.env.DOCSMINT_API_KEY;
    if (!baseUrl || !apiKey) {
      return 'pending';
    }

    try {
      const res = await fetch(`${baseUrl.replace(/\/$/, '')}/api/documents`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        signal: AbortSignal.timeout(5000),
        body: JSON.stringify({
          title: `${report.jobId} · ${report.title}`,
          content: report.markdown,
          metadata: {
            jobId: report.jobId,
            reportHash: report.reportHash,
            snapshotAt: report.snapshotAt
          }
        })
      });
      const status = res.ok ? 'exported' : 'failed';
      report.docsmintExportStatus = status;
      store.saveReport(report);
      return status;
    } catch {
      report.docsmintExportStatus = 'failed';
      store.saveReport(report);
      return 'failed';
    }
  },

  /**
   * Emit Observe-compatible structured trace log by jobId.
   */
  emitObserveSpan(span: ObserveSpan) {
    console.log(
      JSON.stringify({
        service: 'hiagent-api',
        type: 'observe.span',
        timestamp: new Date().toISOString(),
        ...span
      })
    );
  }
};
