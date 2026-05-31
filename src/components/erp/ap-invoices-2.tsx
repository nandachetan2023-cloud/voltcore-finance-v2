'use client';

import React, { useState } from 'react';
import { Download, MoreHorizontal, TrendingUp, TrendingDown, Warning, VerifiedUser, FilterList, CalendarToday, ExpandMore, ChevronLeft, ChevronRight, AddCircle, AccountBalanceWallet, PendingActions, Percent, Payments, DocumentScanner } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { useERPStore } from '@/store/erp-store';

interface APInvoice {
  id: number;
  invoiceNumber: string;
  vendorName: string;
  vendorInitials: string;
  invoiceDate: string;
  dueDate: string;
  totalAmount: number;
  matchingPO: string;
  status: 'draft' | 'pending' | 'paid' | 'overdue' | 'cancelled';
}

const statusConfig = {
  draft: { label: 'Draft', bg: 'bg-gray-600/20', text: 'text-gray-400', border: 'border-gray-500' },
  pending: { label: 'Pending', bg: 'bg-[#f5a623]/20', text: 'text-[#f5a623]', border: 'border-[#f5a623]' },
  paid: { label: 'Paid', bg: 'bg-green-500/20', text: 'text-green-400', border: 'border-green-500' },
  overdue: { label: 'Overdue', bg: 'bg-red-500/20', text: 'text-red-400', border: 'border-red-500' },
  cancelled: { label: 'Cancelled', bg: 'bg-gray-700/20', text: 'text-gray-500', border: 'border-gray-600' },
};

const vendorColors = [
  'bg-[#f5a623]/20 text-[#f5a623]',
  'bg-blue-500/20 text-blue-400',
  'bg-purple-500/20 text-purple-400',
  'bg-green-500/20 text-green-400',
  'bg-red-500/20 text-red-400',
];

export default function APInvoices2() {
  const { setActiveModule } = useERPStore();
  const [selectedInvoice, setSelectedInvoice] = useState<APInvoice | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [dateRange, setDateRange] = useState<string>('last30');

  const dummyInvoices: APInvoice[] = [
    { id: 1, invoiceNumber: 'INV-2024-001', vendorName: 'Turbo Industrial Ltd', vendorInitials: 'TI', invoiceDate: '2024-10-12', dueDate: '2024-11-12', totalAmount: 12450, matchingPO: 'PO-88219', status: 'pending' },
    { id: 2, invoiceNumber: 'INV-2024-002', vendorName: 'Power Systems Corp', vendorInitials: 'PS', invoiceDate: '2024-10-10', dueDate: '2024-10-24', totalAmount: 8900, matchingPO: 'PO-88110', status: 'overdue' },
    { id: 3, invoiceNumber: 'INV-2023-998', vendorName: 'Global Energy Inc', vendorInitials: 'GE', invoiceDate: '2024-09-28', dueDate: '2024-10-28', totalAmount: 54200, matchingPO: 'PO-87994', status: 'paid' },
    { id: 4, invoiceNumber: 'INV-2024-005', vendorName: 'Apex Maintenance', vendorInitials: 'AM', invoiceDate: '2024-10-14', dueDate: '2024-11-14', totalAmount: 3150, matchingPO: 'PO-88301', status: 'pending' },
    { id: 5, invoiceNumber: 'INV-2024-006', vendorName: 'Steel Fabricators Inc', vendorInitials: 'SF', invoiceDate: '2024-10-01', dueDate: '2024-10-31', totalAmount: 28750, matchingPO: 'PO-88402', status: 'overdue' },
    { id: 6, invoiceNumber: 'INV-2024-007', vendorName: 'Chemical Solutions', vendorInitials: 'CS', invoiceDate: '2024-09-15', dueDate: '2024-10-15', totalAmount: 15600, matchingPO: 'PO-87850', status: 'paid' },
    { id: 7, invoiceNumber: 'INV-2024-008', vendorName: 'Precision Tools Ltd', vendorInitials: 'PT', invoiceDate: '2024-10-05', dueDate: '2024-11-05', totalAmount: 9800, matchingPO: 'PO-88445', status: 'pending' },
    { id: 8, invoiceNumber: 'INV-2024-009', vendorName: 'Electrical Components Co', vendorInitials: 'EC', invoiceDate: '2024-10-08', dueDate: '2024-11-08', totalAmount: 21300, matchingPO: 'PO-88501', status: 'pending' },
  ];

  const filteredInvoices = dummyInvoices.filter(inv => {
    if (statusFilter === 'all') return true;
    return inv.status === statusFilter;
  });

  const totalPayable = dummyInvoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
  const pendingCount = dummyInvoices.filter(inv => inv.status === 'pending').length;
  const overdueAmount = dummyInvoices.filter(inv => inv.status === 'overdue').reduce((sum, inv) => sum + inv.totalAmount, 0);
  const overdueCount = dummyInvoices.filter(inv => inv.status === 'overdue').length;
  const taxLiability = totalPayable * 0.18;

  return (
    <div className="min-h-screen bg-[#0a0d12]">
      <div className="max-w-[1440px] mx-auto p-6 space-y-6">
        {/* Page Header & Action */}
        <div className="flex justify-between items-end">
          <div>
            <h2 className="text-2xl font-bold text-[#e2e8f0]" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>
              Invoice Overview
            </h2>
            <p className="text-sm text-[#5a6878] mt-1">Manage plant vendor payments and fiscal liabilities.</p>
          </div>
          <Button 
            onClick={() => setActiveModule('accounts-payable')}
            className="bg-[#f5a623] hover:bg-[#e8891a] text-[#0a0d12] px-6 py-2.5 rounded-lg font-semibold flex items-center gap-2 shadow-lg shadow-[#f5a623]/20"
          >
            <AddCircle size={18} />
            New Invoice
          </Button>
        </div>

        {/* KPI Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* KPI Card 1 - Total Payable */}
          <div className="bg-[#161c24] border border-[#252e3a] p-6 rounded-xl relative overflow-hidden group hover:border-[#f5a623]/30 transition-colors">
            <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:scale-110 transition-transform duration-500">
              <AccountBalanceWallet className="text-[120px] text-[#f5a623]" />
            </div>
            <p className="text-xs uppercase tracking-wider text-[#5a6878] font-medium">Total Payable</p>
            <h3 className="text-3xl font-bold text-[#e2e8f0] mt-2" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>
              ₹{(totalPayable / 100000).toFixed(2)}L
            </h3>
            <div className="flex items-center gap-1 mt-4 text-red-400 text-sm">
              <TrendingUp size={16} />
              <span>+4.2% from last month</span>
            </div>
          </div>

          {/* KPI Card 2 - Pending Approval */}
          <div className="bg-[#161c24] border border-[#252e3a] p-6 rounded-xl relative overflow-hidden group hover:border-[#f5a623]/30 transition-colors">
            <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:scale-110 transition-transform duration-500">
              <PendingActions className="text-[120px] text-[#f5a623]" />
            </div>
            <p className="text-xs uppercase tracking-wider text-[#5a6878] font-medium">Pending Approval</p>
            <h3 className="text-3xl font-bold text-[#e2e8f0] mt-2" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>
              {pendingCount} Invoices
            </h3>
            <div className="flex items-center gap-1 mt-4 text-[#f5a623] text-sm">
              <span className="material-symbols-outlined text-[16px]">schedule</span>
              <span>Avg. processing: 1.2 days</span>
            </div>
          </div>

          {/* KPI Card 3 - Overdue */}
          <div className="bg-[#161c24] border border-[#252e3a] border-l-4 border-l-red-500 p-6 rounded-xl relative overflow-hidden group">
            <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:scale-110 transition-transform duration-500">
              <Warning className="text-[120px] text-red-400" />
            </div>
            <p className="text-xs uppercase tracking-wider text-[#5a6878] font-medium">Overdue</p>
            <h3 className="text-3xl font-bold text-red-400 mt-2" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>
              ₹{(overdueAmount / 1000).toFixed(1)}K
            </h3>
            <div className="flex items-center gap-1 mt-4 text-sm">
              <span className="text-[#5a6878]">{overdueCount} critical vendors affected</span>
            </div>
          </div>

          {/* KPI Card 4 - Tax Liability */}
          <div className="bg-[#161c24] border border-[#252e3a] p-6 rounded-xl relative overflow-hidden group hover:border-[#f5a623]/30 transition-colors">
            <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:scale-110 transition-transform duration-500">
              <Percent className="text-[120px] text-[#f5a623]" />
            </div>
            <p className="text-xs uppercase tracking-wider text-[#5a6878] font-medium">Tax Liability</p>
            <h3 className="text-3xl font-bold text-[#e2e8f0] mt-2" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>
              ₹{(taxLiability / 100000).toFixed(2)}L
            </h3>
            <div className="flex items-center gap-1 mt-4 text-blue-400 text-sm">
              <VerifiedUser size={16} />
              <span>Projected Q4 Provision</span>
            </div>
          </div>
        </div>

        {/* Table Section */}
        <div className="bg-[#161c24] border border-[#252e3a] rounded-xl overflow-hidden">
          {/* Table Controls */}
          <div className="p-6 border-b border-[#252e3a] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 px-4 py-2 bg-[#0a0d12] rounded-lg border border-[#252e3a]">
                <FilterList size={18} className="text-[#5a6878]" />
                <select 
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="bg-transparent border-none text-sm text-[#e2e8f0] focus:ring-0 cursor-pointer"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="overdue">Overdue</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
              <div className="flex items-center gap-2 px-4 py-2 bg-[#0a0d12] rounded-lg border border-[#252e3a]">
                <CalendarToday size={18} className="text-[#5a6878]" />
                <span className="text-sm text-[#e2e8f0]">Last 30 Days</span>
                <ExpandMore size={16} className="text-[#5a6878]" />
              </div>
            </div>
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                size="icon"
                onClick={() => toast.success('Downloading invoice report...')}
                className="border-[#252e3a] hover:bg-[#0a0d12]"
              >
                <Download size={18} className="text-[#5a6878]" />
              </Button>
              <Button 
                variant="outline" 
                size="icon"
                onClick={() => toast.info('Print functionality coming soon')}
                className="border-[#252e3a] hover:bg-[#0a0d12]"
              >
                <span className="material-symbols-outlined text-[18px] text-[#5a6878]">print</span>
              </Button>
            </div>
          </div>

          {/* Invoice Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#0a0d12]">
                  <th className="px-6 py-4 text-xs uppercase tracking-wider text-[#5a6878] font-semibold border-b border-[#252e3a]">Invoice #</th>
                  <th className="px-6 py-4 text-xs uppercase tracking-wider text-[#5a6878] font-semibold border-b border-[#252e3a]">Vendor</th>
                  <th className="px-6 py-4 text-xs uppercase tracking-wider text-[#5a6878] font-semibold border-b border-[#252e3a]">Date</th>
                  <th className="px-6 py-4 text-xs uppercase tracking-wider text-[#5a6878] font-semibold border-b border-[#252e3a]">Due Date</th>
                  <th className="px-6 py-4 text-xs uppercase tracking-wider text-[#5a6878] font-semibold border-b border-[#252e3a]">Amount</th>
                  <th className="px-6 py-4 text-xs uppercase tracking-wider text-[#5a6878] font-semibold border-b border-[#252e3a]">Matching PO</th>
                  <th className="px-6 py-4 text-xs uppercase tracking-wider text-[#5a6878] font-semibold border-b border-[#252e3a]">Status</th>
                  <th className="px-6 py-4 border-b border-[#252e3a]"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#252e3a]">
                {filteredInvoices.map((invoice, idx) => {
                  const config = statusConfig[invoice.status];
                  const colorIdx = idx % vendorColors.length;
                  const isOverdue = invoice.status === 'overdue';
                  
                  return (
                    <tr 
                      key={invoice.id} 
                      className={`hover:bg-[#0a0d12]/50 transition-colors group cursor-pointer ${idx % 2 === 1 ? 'bg-[#0a0d12]/30' : ''}`}
                      onClick={() => setSelectedInvoice(invoice)}
                    >
                      <td className="px-6 py-4 text-sm font-bold text-[#e2e8f0]">{invoice.invoiceNumber}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded flex items-center justify-center font-bold text-xs ${vendorColors[colorIdx]}`}>
                            {invoice.vendorInitials}
                          </div>
                          <span className="text-sm text-[#e2e8f0]">{invoice.vendorName}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-[#5a6878]">{invoice.invoiceDate}</td>
                      <td className={`px-6 py-4 text-sm font-semibold ${isOverdue ? 'text-red-400' : 'text-[#5a6878]'}`}>
                        {invoice.dueDate}
                      </td>
                      <td className="px-6 py-4 text-sm text-[#e2e8f0] font-semibold">
                        ₹{invoice.totalAmount.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 text-sm text-[#f5a623] underline decoration-[#f5a623]/30 underline-offset-4 cursor-pointer">
                        {invoice.matchingPO}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
                          {config.label}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedInvoice(invoice);
                          }}
                          className="opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <MoreHorizontal size={20} className="text-[#5a6878]" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="p-6 bg-[#0a0d12]/50 flex items-center justify-between">
            <p className="text-sm text-[#5a6878]">Showing 1 to {filteredInvoices.length} of {dummyInvoices.length} invoices</p>
            <div className="flex items-center gap-2">
              <button className="p-2 rounded hover:bg-[#161c24] transition-all disabled:opacity-30" disabled>
                <ChevronLeft size={18} className="text-[#5a6878]" />
              </button>
              <button className="w-8 h-8 rounded bg-[#f5a623] text-[#0a0d12] text-sm font-semibold flex items-center justify-center">1</button>
              <button className="w-8 h-8 rounded hover:bg-[#161c24] text-sm text-[#5a6878] flex items-center justify-center">2</button>
              <button className="w-8 h-8 rounded hover:bg-[#161c24] text-sm text-[#5a6878] flex items-center justify-center">3</button>
              <button className="p-2 rounded hover:bg-[#161c24] transition-all">
                <ChevronRight size={18} className="text-[#5a6878]" />
              </button>
            </div>
          </div>
        </div>

        {/* Footer Summary Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Cash Flow Outlook */}
          <div className="lg:col-span-2 bg-[#161c24] border border-[#252e3a] p-8 rounded-xl bg-gradient-to-br from-[#f5a623]/5 to-transparent">
            <h4 className="text-lg font-semibold text-[#e2e8f0] mb-4" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>
              Cash Flow Outlook
            </h4>
            <div className="h-32 flex items-end gap-2 px-4 border-b border-[#252e3a]">
              <div className="flex-1 bg-[#f5a623]/20 h-1/2 rounded-t-sm" title="Last Month"></div>
              <div className="flex-1 bg-[#f5a623]/40 h-3/4 rounded-t-sm" title="This Month"></div>
              <div className="flex-1 bg-[#f5a623] h-full rounded-t-sm" title="Projected Next Month"></div>
              <div className="flex-1 bg-[#f5a623]/30 h-2/3 rounded-t-sm" title="Year End"></div>
            </div>
            <p className="text-sm text-[#5a6878] mt-4">
              Automated forecast suggests an 8% increase in payables due to Q4 seasonal equipment maintenance cycles.
            </p>
          </div>

          {/* Compliance Score */}
          <div className="bg-[#161c24] border border-[#252e3a] p-6 rounded-xl flex flex-col justify-between">
            <div>
              <h4 className="text-xs uppercase tracking-wider text-[#5a6878] font-semibold mb-4">Compliance Score</h4>
              <div className="relative pt-1">
                <div className="overflow-hidden h-2 mb-4 text-xs flex rounded bg-[#0a0d12]">
                  <div className="shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center bg-[#f5a623]" style={{width: '94%'}}></div>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-[#e2e8f0] font-bold">94% Compliant</span>
                  <span className="text-[#5a6878]">Goal: 98%</span>
                </div>
              </div>
            </div>
            <Button 
              variant="outline" 
              onClick={() => toast.info('Audit history coming soon')}
              className="mt-6 w-full border-[#f5a623] text-[#f5a623] hover:bg-[#f5a623]/5"
            >
              View Audit History
            </Button>
          </div>
        </div>

        {/* Invoice Detail Drawer */}
        {selectedInvoice && (
          <div className="fixed inset-0 bg-black/50 z-50 flex justify-end" onClick={() => setSelectedInvoice(null)}>
            <div 
              className="w-full max-w-md bg-[#161c24] border-l border-[#252e3a] p-6 overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-[#e2e8f0]" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>
                  Invoice Details
                </h3>
                <button onClick={() => setSelectedInvoice(null)} className="text-[#5a6878] hover:text-[#e2e8f0]">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>

              <div className="space-y-4">
                <div className="flex items-center gap-3 mb-6">
                  <div className={`w-12 h-12 rounded-lg flex items-center justify-center font-bold text-lg ${vendorColors[0]}`}>
                    {selectedInvoice.vendorInitials}
                  </div>
                  <div>
                    <h4 className="text-[#e2e8f0] font-semibold">{selectedInvoice.vendorName}</h4>
                    <p className="text-sm text-[#5a6878]">{selectedInvoice.invoiceNumber}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-[#0a0d12] p-3 rounded-lg">
                    <p className="text-xs text-[#5a6878] mb-1">Invoice Date</p>
                    <p className="text-sm text-[#e2e8f0]">{selectedInvoice.invoiceDate}</p>
                  </div>
                  <div className="bg-[#0a0d12] p-3 rounded-lg">
                    <p className="text-xs text-[#5a6878] mb-1">Due Date</p>
                    <p className="text-sm text-[#e2e8f0]">{selectedInvoice.dueDate}</p>
                  </div>
                  <div className="bg-[#0a0d12] p-3 rounded-lg">
                    <p className="text-xs text-[#5a6878] mb-1">Amount</p>
                    <p className="text-sm text-[#e2e8f0] font-semibold">₹{selectedInvoice.totalAmount.toLocaleString()}</p>
                  </div>
                  <div className="bg-[#0a0d12] p-3 rounded-lg">
                    <p className="text-xs text-[#5a6878] mb-1">Status</p>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusConfig[selectedInvoice.status].bg} ${statusConfig[selectedInvoice.status].text}`}>
                      {statusConfig[selectedInvoice.status].label}
                    </span>
                  </div>
                  <div className="bg-[#0a0d12] p-3 rounded-lg col-span-2">
                    <p className="text-xs text-[#5a6878] mb-1">Matching PO</p>
                    <p className="text-sm text-[#f5a623] underline decoration-[#f5a623]/30 underline-offset-4 cursor-pointer">
                      {selectedInvoice.matchingPO}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2 mt-6">
                  <Button 
                    variant="outline" 
                    onClick={() => toast.info('PDF download coming soon')}
                    className="flex-1 border-[#252e3a] text-[#e2e8f0] hover:bg-[#0a0d12]"
                  >
                    <Download size={16} className="mr-2" />
                    Download
                  </Button>
                  <Button 
                    onClick={() => {
                      toast.success('Payment initiated');
                      setSelectedInvoice(null);
                    }}
                    className="flex-1 bg-[#f5a623] hover:bg-[#e8891a] text-[#0a0d12]"
                  >
                    Make Payment
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Floating Action Button */}
        <div className="fixed bottom-8 right-8 z-40">
          <Button
            onClick={() => toast.info('OCR Scan feature coming soon')}
            className="w-14 h-14 rounded-full bg-[#f5a623] hover:bg-[#e8891a] text-[#0a0d12] shadow-2xl flex items-center justify-center hover:scale-110 active:scale-95 transition-all"
            title="Scan Invoice"
          >
            <DocumentScanner size={28} />
          </Button>
        </div>
      </div>
    </div>
  );
}