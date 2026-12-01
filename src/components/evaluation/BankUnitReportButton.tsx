import { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { apiDownload } from '@/lib/api';
import { useWorkspaceContext } from '@/contexts/WorkspaceContext';

/**
 * The server's question-bank workbook: one sheet per exam stage with each unit's questions by difficulty, and for SSC
 * CHSL the earlier-exam units its questions come from. Built on the server, so it counts the whole bank.
 */
export const BANK_UNIT_REPORT_PATH = '/api/v1/admin/reports/question-bank-units.xlsx';

export function BankUnitReportButton() {
  const { orgId } = useWorkspaceContext();
  const [busy, setBusy] = useState(false);

  const download = async () => {
    setBusy(true);
    try {
      const qs = orgId ? `?org_id=${encodeURIComponent(orgId)}` : '';
      const blob = await apiDownload(`${BANK_UNIT_REPORT_PATH}${qs}`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `question-bank-units-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not download the unit report');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button variant="outline" size="sm" onClick={download} disabled={busy} className="gap-1.5">
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
      {busy ? 'Preparing report…' : 'Download unit report (Excel)'}
    </Button>
  );
}
