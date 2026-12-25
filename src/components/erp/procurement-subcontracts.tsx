'use client';
import { useState, useEffect, useMemo } from 'react';
import { FileText, Plus, Pencil, Trash2, Search, ExternalLink, DollarSign, Calendar, CheckCircle2, Loader2, AlertTriangle, User, Building2, Percent, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel } from '@/components/ui/alert-dialog';
import { ExportButton, type ExportColumn } from './_import-export';
import ImportWizard, { type ImportField } from './_import-wizard';
import { Skeleton } from '@/components/ui/skeleton';
import { useTableControls, SearchInput, PaginationBar } from './_table-controls';
import { useContractors } from './_contractor-master';
import { useERPStore } from '@/store/erp-store';

interface Milestone {
  id: number;
  description: string;
  scheduledAmount: number;
  percentOfTotal: number;
  dueDate: string;
  amountPaid: number;
  percentComplete: number;
  balance: number;
  status: 'Pending' | 'Paid' | 'Overdue';
}

interface RetentionRelease {
  id: number;
  date: string;
  amountReleased: number;
  status: string;
  condition: string;
}

interface ProgressClaim {
  id: number;
  claimNo: string;
  date: string;
  amountClaimed: number;
  certifiedAmount: number;
  amountPaid: number;
  balance: number;
  status: 'Submitted' | 'Certified' | 'Paid' | 'Disputed';
}

interface Subcontract {
  id: number;
  subcontractNo: string;
  vendor: string;
  project: string;
  scopeSummary: string;
  value: number;
  startDate: string;
  endDate: string;
  percentComplete: number;
  status: 'Active' | 'Completed' | 'On Hold' | 'Terminated';
  retentionPercent: number;
  notes: string;
  milestones: Milestone[];
  retentionReleases: RetentionRelease[];
  progressClaims: ProgressClaim[];
}

const SC_COLUMNS: ExportColumn<Subcontract>[] = [
  { header: 'Contract No', accessor: 'subcontractNo' },
  { header: 'Vendor', accessor: 'vendor' },
  { header: 'Project', accessor: 'project' },
  { header: 'Scope Summary', accessor: 'scopeSummary' },
  { header: 'Value', accessor: 'value' },
  { header: 'Start Date', accessor: (r) => r.startDate?.split('T')[0] ?? '' },
  { header: 'End Date', accessor: (r) => r.endDate?.split('T')[0] ?? '' },
  { header: '% Complete', accessor: 'percentComplete' },
  { header: 'Retention %', accessor: 'retentionPercent' },
  { header: 'Milestones', accessor: (r) => r.milestones.length },
  { header: 'Status', accessor: 'status' },
  { header: 'Notes', accessor: 'notes' },
];

const SC_IMPORT_FIELDS: ImportField[] = [
  { key: 'subcontractNo', label: 'Contract No', required: true },
  { key: 'vendor', label: 'Vendor' },
  { key: 'project', label: 'Project' },
  { key: 'scopeSummary', label: 'Scope Summary' },
  { key: 'value', label: 'Value', type: 'number' },
  { key: 'startDate', label: 'Start Date', type: 'date' },
  { key: 'endDate', label: 'End Date', type: 'date' },
  { key: 'percentComplete', label: '% Complete', type: 'number' },
  { key: 'retentionPercent', label: 'Retention %', type: 'number' },
  { key: 'status', label: 'Status' },
  { key: 'notes', label: 'Notes' },
];
const SC_SAMPLE_ROW = { subcontractNo: 'SUB-2026-001', vendor: 'KEC International', project: 'Godda Unit 5', scopeSummary: 'Electrical works', value: 5000000, startDate: '2026-02-01', endDate: '2026-08-31', percentComplete: 25, retentionPercent: 10, status: 'Active', notes: '' };


const PROJECTS = ['BALCO', 'NTPC', 'Hindalco', 'Coal India'];
const STATUSES: Subcontract['status'][] = ['Active', 'Completed', 'On Hold', 'Terminated'];
const STATUS_STYLES: Record<Subcontract['status'], string> = {
  Active: 'bg-[#00d4ff]/15 text-[#00d4ff]',
  Completed: 'bg-[#00e676]/15 text-[#00e676]',
  'On Hold': 'bg-[#f5a623]/15 text-[#f5a623]',
  Terminated: 'bg-[#ff3d3d]/15 text-[#ff3d3d]',
};
const CLAIM_STATUS_STYLES: Record<ProgressClaim['status'], string> = {
  Submitted: 'bg-[#00d4ff]/15 text-[#00d4ff]',
  Certified: 'bg-[#f5a623]/15 text-[#f5a623]',
  Paid: 'bg-[#00e676]/15 text-[#00e676]',
  Disputed: 'bg-[#ff3d3d]/15 text-[#ff3d3d]',
};
const MILESTONE_STATUS_STYLES: Record<Milestone['status'], string> = {
  Pending: 'bg-[#f5a623]/15 text-[#f5a623]',
  Paid: 'bg-[#00e676]/15 text-[#00e676]',
  Overdue: 'bg-[#ff3d3d]/15 text-[#ff3d3d]',
};

function formatCr(amount: number): string {
  return '₹' + (amount / 10000000).toFixed(2) + ' Cr';
}

function formatInr(amount: number): string {
  return '₹' + (amount ?? 0).toLocaleString('en-IN');
}

const EMPTY_FORM: Subcontract = {
  id: 0, subcontractNo: '', vendor: '', project: PROJECTS[0], scopeSummary: '', value: 0,
  startDate: '', endDate: '', percentComplete: 0, status: 'Active', retentionPercent: 5, notes: '',
  milestones: [], retentionReleases: [], progressClaims: [],
};

const STYLE = {
  btn: 'bg-[#f5a623] hover:bg-[#e8991a] text-[#0f1318] text-[11px] font-semibold rounded-lg px-3 py-1.5 flex items-center gap-1.5 transition-colors',
  btnOutline: 'border border-[#252e3a] hover:border-[#f5a623] text-[#e2e8f0] text-[11px] rounded-lg px-3 py-1.5 flex items-center gap-1.5 transition-colors',
  ghost: 'text-[#8899aa] hover:text-[#e2e8f0] text-[11px] rounded-lg px-3 py-1.5 flex items-center gap-1.5 transition-colors',
  input: 'bg-[#0f1318] border border-[#252e3a] rounded-lg px-3 py-1.5 text-[11px] text-[#e2e8f0] placeholder:text-[#5a6878] focus:border-[#f5a623] focus:outline-none w-full',
  label: 'text-[9px] uppercase tracking-[1.5px] text-[#5a6878] font-bold mb-1 block',
};

export default function ProcurementSubcontracts() {
  const [records, setRecords] = useState<Subcontract[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [claimFormOpen, setClaimFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Subcontract | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Subcontract | null>(null);
  const [detailTarget, setDetailTarget] = useState<Subcontract | null>(null);
  const [claimTargetSub, setClaimTargetSub] = useState<Subcontract | null>(null);
  const [form, setForm] = useState<Subcontract>(JSON.parse(JSON.stringify(EMPTY_FORM)));
  const [quickFilter, setQuickFilter] = useState<string>('All');
  const [sortKey, setSortKey] = useState<keyof Subcontract>('subcontractNo');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [saving, setSaving] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [detailTab, setDetailTab] = useState<'general' | 'milestones' | 'retention' | 'claims'>('general');
  const [claimForm, setClaimForm] = useState({ claimNo: '', date: '', amountClaimed: 0 });

  // Contractors are owned by Contractors Management — this module only reads
  // the master to fill its dropdown (and never creates a contractor).
  const setActiveModule = useERPStore(s => s.setActiveModule);
  const { optionsWith, loading: contractorsLoading } = useContractors();
  const vendorOptions = useMemo(
    () => optionsWith(records.map(r => r.vendor)),
    [optionsWith, records],
  );

  // Show the subcontracts the server actually has. Every branch here used to
  // fall back to invented ones, so an empty list, a failed request and a real
  // list were indistinguishable on screen.
  useEffect(() => {
    fetch('/api/procurement/subcontracts')
      .then(res => {
        if (!res.ok) throw new Error('Failed to fetch contracts');
        return res.json();
      })
      .then(json => {
        if (!json.success) throw new Error(json.error || 'Could not load subcontracts');
        setRecords(json.data || []);
      })
      .catch(err => {
        setRecords([]);
        toast.error(err?.message || 'Could not load subcontracts — check the connection and try again');
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const filteredByStatus = useMemo(() => {
    if (quickFilter === 'All') return records;
    return records.filter(r => r.status === quickFilter);
  }, [records, quickFilter]);

  const tc = useTableControls(filteredByStatus, (r) => `${r.subcontractNo} ${r.vendor} ${r.project} ${r.scopeSummary}`);

  const sorted = useMemo(() => {
    const arr = [...tc.pageItems];
    arr.sort((a, b) => {
      let cmp = 0;
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === 'string' && typeof bv === 'string') cmp = av.localeCompare(bv);
      else if (typeof av === 'number' && typeof bv === 'number') cmp = av - bv;
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return arr;
  }, [tc.pageItems, sortKey, sortDir]);

  const handleSort = (key: keyof Subcontract) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('asc'); }
  };

  const generateSubcontractNo = () => {
    const year = new Date().getFullYear();
    const existing = new Set(records.map(r => r.subcontractNo));
    let seq = records.length + 1;
    let candidate = `SC-${year}-${String(seq).padStart(3, '0')}`;
    while (existing.has(candidate)) { seq += 1; candidate = `SC-${year}-${String(seq).padStart(3, '0')}`; }
    return candidate;
  };
  const openNew = () => {
    setEditTarget(null);
    setForm({ ...JSON.parse(JSON.stringify(EMPTY_FORM)), subcontractNo: generateSubcontractNo() });
    setFormOpen(true);
  };

  const openDetail = (r: Subcontract) => {
    setDetailTarget(JSON.parse(JSON.stringify(r)));
    setDetailTab('general');
    setDetailOpen(true);
  };

  const handleSave = async () => {
    if (!form.subcontractNo || !form.vendor || !form.project || !form.value || !form.startDate || !form.endDate) {
      toast.error('Please fill in all required fields');
      return;
    }
    setSaving(true);
    try {
      if (editTarget) {
        const res = await fetch(`/api/procurement/subcontracts/${form.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        });
        const json = await res.json();
        if (!json.success) throw new Error(json.message || 'Update failed');
        setRecords(prev => prev.map(r => r.id === json.data.id ? json.data : r));
        toast.success('Contract updated');
      } else {
        const res = await fetch('/api/procurement/subcontracts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        });
        const json = await res.json();
        if (!json.success) throw new Error(json.message || 'Create failed');
        setRecords(prev => [...prev, json.data]);
        toast.success('Contract created');
      }
      setFormOpen(false);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await fetch(`/api/procurement/subcontracts/${deleteTarget.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) throw new Error(json.message || 'Delete failed');
      setRecords(prev => prev.filter(r => r.id !== deleteTarget.id));
      toast.success(`Contract ${deleteTarget.subcontractNo} deleted`);
    } catch (err: any) {
      toast.error(err.message);
    }
    setDeleteOpen(false);
    setDeleteTarget(null);
  };

  const handleUpdateDetail = async () => {
    if (!detailTarget) return;
    try {
      const res = await fetch(`/api/procurement/subcontracts/${detailTarget.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(detailTarget),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message || 'Update failed');
      setRecords(prev => prev.map(r => r.id === json.data.id ? json.data : r));
      setDetailTarget(json.data);
      toast.success('Contract details updated');
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const recordPayment = (milestone: Milestone) => {
    toast.success(`Payment recorded for "${milestone.description}" — ${formatInr(milestone.balance)}`);
  };

  const updateMilestonePct = (msId: number, val: number) => {
    if (!detailTarget) return;
    const upd = detailTarget.milestones.map(m => m.id === msId ? { ...m, percentComplete: Math.min(100, Math.max(0, val)) } : m);
    setDetailTarget({ ...detailTarget, milestones: upd, percentComplete: Math.round(upd.reduce((s, m) => s + m.percentComplete * m.percentOfTotal, 0) / 100) });
  };

  const addProgressClaim = async () => {
    if (!claimTargetSub || !claimForm.claimNo || !claimForm.date || !claimForm.amountClaimed) {
      toast.error('Please fill claim no, date and amount');
      return;
    }
    try {
      const res = await fetch(`/api/procurement/subcontracts/${claimTargetSub.id}/progress-claims`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(claimForm),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message || 'Failed to add claim');
      setRecords(prev => prev.map(r => r.id === json.data.id ? json.data : r));
      if (detailTarget?.id === json.data.id) setDetailTarget(json.data);
      toast.success('Progress claim added');
    } catch (err: any) {
      toast.error(err.message);
    }
    setClaimFormOpen(false);
    setClaimForm({ claimNo: '', date: '', amountClaimed: 0 });
  };

  const totalRetention = (sc: Subcontract) => Math.round(sc.value * sc.retentionPercent / 100);
  const totalReleased = (sc: Subcontract) => sc.retentionReleases.filter(r => r.status === 'Released').reduce((s, r) => s + r.amountReleased, 0);

  if (importOpen) {
    return (
      <ImportWizard
        title="Contracts"
        fields={SC_IMPORT_FIELDS}
        keyField="subcontractNo"
        existingKeys={new Set(records.map(r => r.subcontractNo))}
        commitEndpoint="/api/procurement/subcontracts/import"
        sampleRow={SC_SAMPLE_ROW}
        onClose={() => setImportOpen(false)}
        onImported={() => window.location.reload()}
      />
    );
  }

  if (error) return (
    <div className="p-6">
      <div className="vc-panel p-8 text-center">
        <AlertTriangle size={28} className="mx-auto mb-3 text-[#ff3d3d]" />
        <p className="text-[#e2e8f0] font-semibold text-[13px]">Failed to load contracts</p>
        <p className="text-[#8899aa] text-[11px] mt-1">{error}</p>
        <button onClick={() => window.location.reload()} className={STYLE.btn + ' mt-5 mx-auto inline-flex'}>Retry</button>
      </div>
    </div>
  );

  if (loading) return (
    <div className="space-y-4">
      <div className="vc-panel">
        <div className="p-4"><Skeleton className="h-8 bg-[#252e3a] w-full mb-4" /></div>
        {[1, 2, 3, 4, 5].map(i => <div key={i} className="px-4 py-2"><Skeleton className="h-6 bg-[#252e3a] w-full" /></div>)}
      </div>
    </div>
  );

  return (
    <div className="space-y-4 p-6">
      <div className="vc-panel">
        <div className="vc-panel-header">
          <FileText size={15} className="text-[#f5a623]" />
          <span className="text-[12px] font-semibold text-[#e2e8f0]">Contracts</span>
          <span className="vc-badge bg-[#252e3a] text-[#8899aa] ml-auto">{records.length}</span>
          <div className="ml-2"><SearchInput value={tc.search} onChange={tc.setSearch} placeholder="Search contract, vendor..." /></div>
          <button onClick={() => setImportOpen(true)} className="vc-btn-ghost flex items-center gap-1.5 text-[11px]"><Upload size={13} /> Import</button><ExportButton records={records} columns={SC_COLUMNS} filename="purchase-contracts" />
          <div className="ml-2 flex gap-1">
            {['All', 'Active', 'Completed', 'On Hold', 'Terminated'].map(f => (
              <button key={f} onClick={() => setQuickFilter(f)}
                className={`text-[10px] px-2 py-1 rounded transition-colors ${quickFilter === f ? 'bg-[#f5a623] text-[#0f1318] font-semibold' : 'text-[#8899aa] hover:text-[#e2e8f0]'}`}
              >{f}</button>
            ))}
          </div>
          <button onClick={() => setActiveModule('procurement-vendors')} className="vc-btn-ghost flex items-center gap-1.5 ml-2 text-[11px]">
            <Plus size={13} /> New Contractor
          </button>
          <button onClick={openNew} className={STYLE.btn}>
            <Plus size={13} /> New Contract
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[11px]">
            <thead>
              <tr className="bg-[#0f1318]">
                {[
                  { key: 'subcontractNo', label: 'Contract No' },
                  { key: 'vendor', label: 'Vendor/Contractor' },
                  { key: 'project', label: 'Project/Site' },
                  { key: '' as any, label: 'Scope Summary' },
                  { key: 'value', label: 'Value' },
                  { key: 'startDate', label: 'Start Date' },
                  { key: 'endDate', label: 'End Date' },
                  { key: 'percentComplete', label: '% Complete' },
                  { key: 'status', label: 'Status' },
                  { key: '' as any, label: 'Retention Held' },
                  { key: '' as any, label: '' },
                ].map(h => (
                  <th key={h.label || 'actions'} onClick={() => h.key && handleSort(h.key)}
                    className={`text-left py-2 px-3 text-[#5a6878] font-semibold uppercase tracking-wider text-[9px] ${h.key ? 'cursor-pointer hover:text-[#f5a623] select-none' : ''}`}
                  >
                    {h.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1a2028]">
              {sorted.map(r => {
                const retHeld = Math.round(r.value * r.retentionPercent / 100);
                return (
                  <tr key={r.id} className="hover:bg-[#141920]">
                    <td className="py-2.5 px-3">
                      <button onClick={() => openDetail(r)} className="text-[#f5a623] font-mono hover:underline flex items-center gap-1">
                        {r.subcontractNo} <ExternalLink size={10} />
                      </button>
                    </td>
                    <td className="py-2.5 px-3 text-[#e2e8f0] font-medium">{r.vendor}</td>
                    <td className="py-2.5 px-3 text-[#8899aa]">{r.project}</td>
                    <td className="py-2.5 px-3 text-[#5a6878] max-w-[160px] truncate" title={r.scopeSummary}>{r.scopeSummary}</td>
                    <td className="py-2.5 px-3 text-[#e2e8f0] font-mono font-medium">{formatCr(r.value)}</td>
                    <td className="py-2.5 px-3 text-[#8899aa] font-mono">{r.startDate}</td>
                    <td className="py-2.5 px-3 text-[#8899aa] font-mono">{r.endDate}</td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 bg-[#0f1318] rounded-full overflow-hidden">
                          <div className="h-full rounded-full transition-all" style={{ width: r.percentComplete + '%', backgroundColor: r.percentComplete === 100 ? '#00e676' : '#f5a623' }} />
                        </div>
                        <span className="text-[10px] font-mono text-[#8899aa]">{r.percentComplete}%</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`vc-badge ${STATUS_STYLES[r.status]}`}>{r.status}</span>
                    </td>
                    <td className="py-2.5 px-3 text-[#8899aa] font-mono">{formatInr(retHeld)}</td>
                    <td className="py-2.5 px-3">
                      <div className="flex gap-1">
                        <button onClick={() => { setEditTarget(r); setForm({ ...JSON.parse(JSON.stringify(r)), scopeSummary: r.scopeSummary || '', notes: r.notes || '' }); setFormOpen(true); }} className="p-1 rounded text-[#5a6878] hover:text-[#00d4ff] hover:bg-[#00d4ff]/10" title="Edit"><Pencil size={13} /></button>
                        <button onClick={() => { openDetail(r); }} className="p-1 rounded text-[#5a6878] hover:text-[#f5a623] hover:bg-[#f5a623]/10" title="View"><FileText size={13} /></button>
                        <button onClick={() => { setDeleteTarget(r); setDeleteOpen(true); }} className="p-1 rounded text-[#5a6878] hover:text-[#ff3d3d] hover:bg-[#ff3d3d]/10" title="Delete"><Trash2 size={13} /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {sorted.length === 0 && (
                <tr><td colSpan={11} className="py-12 text-center text-[#5a6878]">No matching contracts found</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar page={tc.page} totalPages={tc.totalPages} pageSize={tc.pageSize} setPage={tc.setPage} setPageSize={tc.setPageSize} from={tc.from} to={tc.to} total={tc.total} />
      </div>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent aria-describedby={undefined} className="bg-[#161c24] border-[#252e3a] text-[#e2e8f0] sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editTarget ? 'Edit' : 'New'} Contract</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-4">
            <div>
              <label className="block text-[11px] font-semibold text-[#8899aa] mb-1">Contract No</label>
              <input value={form.subcontractNo} readOnly className="vc-input opacity-60" placeholder="Auto-generated" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#8899aa] mb-1">Contractor <span className="text-[#ff3d3d]">*</span></label>
              <select value={form.vendor} onChange={e => setForm({...form, vendor: e.target.value})} className="vc-input">
                <option value="">Select contractor…</option>
                {vendorOptions.map(v => <option key={v.value} value={v.value}>{v.label}</option>)}
              </select>
              <div className="text-[10px] text-[#5a6878] mt-1">
                {contractorsLoading ? 'Loading contractors…' : 'From Contractors Management master — add new ones there.'}
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#8899aa] mb-1">Project</label>
              <select value={form.project} onChange={e => setForm({...form, project: e.target.value})} className="vc-input">
                {PROJECTS.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#8899aa] mb-1">Value</label>
              <input type="number" value={form.value} onChange={e => setForm({...form, value: Number(e.target.value)})} className="vc-input" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#8899aa] mb-1">Start Date</label>
              <input type="date" value={form.startDate} onChange={e => setForm({...form, startDate: e.target.value})} className="vc-input" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#8899aa] mb-1">End Date</label>
              <input type="date" value={form.endDate} onChange={e => setForm({...form, endDate: e.target.value})} className="vc-input" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#8899aa] mb-1">Status</label>
              <select value={form.status} onChange={e => setForm({...form, status: e.target.value as Subcontract['status']})} className="vc-input">
                {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#8899aa] mb-1">Retention %</label>
              <input type="number" value={form.retentionPercent} onChange={e => setForm({...form, retentionPercent: Number(e.target.value)})} className="vc-input" />
            </div>
            <div className="col-span-2">
              <label className="block text-[11px] font-semibold text-[#8899aa] mb-1">Scope Summary</label>
              <textarea value={form.scopeSummary} onChange={e => setForm({...form, scopeSummary: e.target.value})} className="vc-input" rows={2} />
            </div>
            <div className="col-span-2">
              <label className="block text-[11px] font-semibold text-[#8899aa] mb-1">Notes</label>
              <textarea value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} className="vc-input" rows={2} />
            </div>
          </div>
          <DialogFooter>
            <button onClick={() => setFormOpen(false)} className="vc-btn-ghost">Cancel</button>
            <button onClick={handleSave} disabled={saving} className="vc-btn-primary">{saving ? 'Saving...' : editTarget ? 'Update' : 'Create'}</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent aria-describedby={undefined} className="bg-[#161c24] border-[#252e3a] text-[#e2e8f0] sm:max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Contract Details</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {detailTarget && (
              <div className="grid grid-cols-2 gap-4">
                <div>
<label className="block text-[11px] font-semibold text-[#8899aa] mb-1">Contract No</label>
                  <div className="text-[#e2e8f0]">{detailTarget.subcontractNo}</div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#8899aa] mb-1">Vendor</label>
                  <div className="text-[#e2e8f0]">{detailTarget.vendor}</div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#8899aa] mb-1">Project</label>
                  <div className="text-[#e2e8f0]">{detailTarget.project}</div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#8899aa] mb-1">Status</label>
                  <span className="vc-badge">{detailTarget.status}</span>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#8899aa] mb-1">Value</label>
                  <div className="text-[#e2e8f0] font-mono">{formatInr(detailTarget.value)}</div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#8899aa] mb-1">% Complete</label>
                  <div className="text-[#e2e8f0]">{detailTarget.percentComplete}%</div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#8899aa] mb-1">Start Date</label>
                  <div className="text-[#e2e8f0]">{detailTarget.startDate?.split('T')[0]}</div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#8899aa] mb-1">End Date</label>
                  <div className="text-[#e2e8f0]">{detailTarget.endDate?.split('T')[0]}</div>
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] font-semibold text-[#8899aa] mb-1">Scope</label>
                  <div className="text-[#e2e8f0]">{detailTarget.scopeSummary}</div>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <button onClick={() => setDetailOpen(false)} className="vc-btn-ghost">Close</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={claimFormOpen} onOpenChange={setClaimFormOpen}>
        <DialogContent aria-describedby={undefined} className="bg-[#161c24] border-[#252e3a] text-[#e2e8f0] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Progress Claim</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <label className="block text-[11px] font-semibold text-[#8899aa] mb-1">Claim No</label>
              <input value={claimForm.claimNo} onChange={e => setClaimForm({...claimForm, claimNo: e.target.value})} className="vc-input" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#8899aa] mb-1">Date</label>
              <input type="date" value={claimForm.date} onChange={e => setClaimForm({...claimForm, date: e.target.value})} className="vc-input" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#8899aa] mb-1">Amount Claimed</label>
              <input type="number" value={claimForm.amountClaimed} onChange={e => setClaimForm({...claimForm, amountClaimed: Number(e.target.value)})} className="vc-input" />
            </div>
          </div>
          <DialogFooter>
            <button onClick={() => setClaimFormOpen(false)} className="vc-btn-ghost">Cancel</button>
            <button className="vc-btn-primary">Submit</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent className="bg-[#161c24] border-[#252e3a] text-[#e2e8f0]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[#ff3d3d] flex items-center gap-2">
              <AlertTriangle size={16} /> Delete Contract
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[#8899aa]">
              Delete contract <strong className="text-[#f5a623]">{deleteTarget?.subcontractNo}</strong> — {deleteTarget?.vendor} ({deleteTarget?.project})? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className={STYLE.ghost}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-[#ff3d3d] hover:bg-[#cc2020] text-white rounded-lg">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
