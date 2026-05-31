'use client';

import React, { useState } from 'react';
import { Search, Download, MoreHorizontal, Print, StarBorder, TrendingUp } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';

interface ARInvoice {
  id: number;
  invoiceNumber: string;
  customerName: string;
  customerCode: string;
  invoiceDate: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  status: 'overdue' | 'partially paid' | 'paid' | 'draft' | 'written off';
  priority: 'high' | 'medium' | 'low';
  itemType: 'Sales Invoice' | 'Credit Note' | 'Debit Note';
}

const statusColors = {
  overdue: 'bg-red-600/90 text-[#e2e8f0] border-red-500',
  'partially paid': 'bg-yellow-600/90 text-[#e2e8f0] border-yellow-500',
  paid: 'bg-green-600/90 text-[#e2e8f0] border-green-500',
  draft: 'bg-gray-600/90 text-[#e2e8f0] border-gray-500',
  'written off': 'bg-gray-800/90 text-[#a0aec0] border-gray-700',
};

const typeColors = {
  'Sales Invoice': 'bg-blue-600/90 text-[#e2e8f0] border-blue-500',
  'Credit Note': 'bg-purple-600/90 text-[#e2e8f0] border-purple-500',
  'Debit Note': 'bg-orange-600/90 text-[#e2e8f0] border-orange-500',
};

const priorityColors = {
  high: 'border-l-4 border-red-500',
  medium: 'border-l-4 border-yellow-500',
  low: 'border-l-4 border-green-500',
};

export default function ARInvoicesList() {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');

  const dummyInvoices: ARInvoice[] = [
    { id: 1, invoiceNumber: 'INV-2024-001', customerName: 'ABC Manufacturing', customerCode: 'CUST001', invoiceDate: '2024-02-01', dueDate: '2024-02-15', totalAmount: 28500, paidAmount: 15000, outstandingAmount: 13500, status: 'overdue', priority: 'high', itemType: 'Sales Invoice' },
    { id: 2, invoiceNumber: 'INV-2024-002', customerName: 'XYZ Logistics', customerCode: 'CUST002', invoiceDate: '2024-02-05', dueDate: '2024-02-20', totalAmount: 8600, paidAmount: 8600, outstandingAmount: 0, status: 'paid', priority: 'low', itemType: 'Sales Invoice' },
    { id: 3, invoiceNumber: 'CN-2024-001', customerName: 'ABC Manufacturing', customerCode: 'CUST001', invoiceDate: '2024-02-10', dueDate: '2024-02-25', totalAmount: 5000, paidAmount: 0, outstandingAmount: 5000, status: 'overdue', priority: 'medium', itemType: 'Credit Note' },
    { id: 4, invoiceNumber: 'DN-2024-001', customerName: 'DEF Corporation', customerCode: 'CUST003', invoiceDate: '2024-01-30', dueDate: '2024-02-14', totalAmount: 12500, paidAmount: 12500, outstandingAmount: 0, status: 'paid', priority: 'medium', itemType: 'Debit Note' },
    { id: 5, invoiceNumber: 'INV-2024-003', customerName: 'GHI Construction', customerCode: 'CUST004', invoiceDate: '2024-01-15', dueDate: '2024-01-30', totalAmount: 34200, paidAmount: 0, outstandingAmount: 34200, status: 'overdue', priority: 'high', itemType: 'Sales Invoice' },
    { id: 6, invoiceNumber: 'CN-2024-002', customerName: 'GHI Construction', customerCode: 'CUST004', invoiceDate: '2024-01-20', dueDate: '2024-01-35', totalAmount: 2000, paidAmount: 2000, outstandingAmount: 0, status: 'paid', priority: 'low', itemType: 'Credit Note' },
    { id: 7, invoiceNumber: 'DN-2024-002', customerName: 'JKL Traders', customerCode: 'CUST005', invoiceDate: '2024-02-01', dueDate: '2024-02-20', totalAmount: 7500, paidAmount: 3750, outstandingAmount: 3750, status: 'partially paid', priority: 'medium', itemType: 'Debit Note' },
    { id: 8, invoiceNumber: 'INV-2024-004', customerName: 'MNO Supplies', customerCode: 'CUST006', invoiceDate: '2024-02-08', dueDate: '2024-02-22', totalAmount: 18400, paidAmount: 18400, outstandingAmount: 0, status: 'paid', priority: 'low', itemType: 'Sales Invoice' },
  ];

  const filteredInvoices = dummyInvoices.filter((invoice) => {
    const matchesSearch =
      invoice.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      invoice.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      invoice.customerCode.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = selectedStatus === 'all' || invoice.status === selectedStatus;
    const matchesType = selectedType === 'all' || invoice.itemType === selectedType;
    return matchesSearch && matchesStatus && matchesType;
  });

  const statusOptions = [
    { value: 'all', label: 'All Status' },
    { value: 'overdue', label: 'Overdue' },
    { value: 'partially paid', label: 'Partially Paid' },
    { value: 'paid', label: 'Paid' },
    { value: 'draft', label: 'Draft' },
    { value: 'written off', label: 'Written Off' },
  ];

  const typeOptions = [
    { value: 'all', label: 'All Types' },
    { value: 'Sales Invoice', label: 'Sales Invoice' },
    { value: 'Credit Note', label: 'Credit Note' },
    { value: 'Debit Note', label: 'Debit Note' },
  ];

  const statusBadgeOptions = statusOptions.map((opt) => (
    <SelectItem key={opt.value} value={opt.value}>
      {opt.label}
    </SelectItem>
  ));

  const typeBadgeOptions = typeOptions.map((opt) => (
    <SelectItem key={opt.value} value={opt.value}>
      {opt.label}
    </SelectItem>
  ));

  const calculateTotals = () => {
    const totalOutstanding = filteredInvoices.reduce((acc, inv) => acc + inv.outstandingAmount, 0);
    const totalAmount = filteredInvoices.reduce((acc, inv) => acc + inv.totalAmount, 0);
    return { totalOutstanding, totalAmount };
  };

  const totals = calculateTotals();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#e2e8f0]">AR Invoices</h2>
          <p className="text-sm text-[#a0aec0] mt-1">
            Outstanding: <span className="text-[#f5a623] font-semibold">${totals.totalOutstanding.toLocaleString()}</span>
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => toast.info('Aging report coming soon')} className="bg-[#1e2630] text-[#e2e8f0] border-[#32404d]">
            <TrendingUp className="w-4 h-4 mr-2" />
            Aging Report
          </Button>
          <Button variant="outline" onClick={() => toast.info('Print report coming soon')} className="bg-[#1e2630] text-[#e2e8f0] border-[#32404d]">
            <Print className="w-4 h-4 mr-2" />
            Print Report
          </Button>
          <Button onClick={() => toast.success('Report exported')} className="bg-[#f5a623] hover:bg-[#e8891a] text-[#161c24]">
            <Download className="w-4 h-4 mr-2" />
            Export All
          </Button>
          <Button onClick={() => toast.info('Starred invoices: 2')} className="bg-[#1e2630] text-[#e2e8f0] border-[#32404d]">
            <StarBorder className="w-4 h-4 mr-2" />
            Starred: 2
          </Button>
        </div>
      </div>

      <div className="flex gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5a6878]" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="bg-[#1e2630] text-[#e2e8f0] border-[#32404d] pl-10"
            placeholder="Search invoices, customers..."
          />
        </div>
        <Select value={selectedStatus} onValueChange={setSelectedStatus}>
          <SelectTrigger className="w-[180px] bg-[#1e2630] text-[#e2e8f0] border-[#32404d]">
            <span className="text-[#f5a623] mr-2">
              <MoreHorizontal className="w-4 h-4" />
            </span>
            <SelectValue placeholder="Filter by Status" />
          </SelectTrigger>
          <SelectContent className="bg-[#1e2630] border-[#32404d]">
            {statusBadgeOptions}
          </SelectContent>
        </Select>
        <Select value={selectedType} onValueChange={setSelectedType}>
          <SelectTrigger className="w-[180px] bg-[#1e2630] text-[#e2e8f0] border-[#32404d]">
            <span className="text-[#f5a623] mr-2">
              <MoreHorizontal className="w-4 h-4" />
            </span>
            <SelectValue placeholder="Filter by Type" />
          </SelectTrigger>
          <SelectContent className="bg-[#1e2630] border-[#32404d]">
            {typeBadgeOptions}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="bg-[#1e2630] border border-[#32404d] rounded-md p-4">
          <div className="text-sm text-[#a0aec0] mb-1">Total Outstanding</div>
          <div className="text-2xl font-bold text-[#e2e8f0]">${totals.totalOutstanding.toLocaleString()}</div>
        </div>
        <div className="bg-[#1e2630] border border-[#32404d] rounded-md p-4">
          <div className="text-sm text-[#a0aec0] mb-1">Total Invoices</div>
          <div className="text-2xl font-bold text-[#e2e8f0]">{filteredInvoices.length}</div>
        </div>
        <div className="bg-[#1e2630] border border-[#32404d] rounded-md p-4">
          <div className="text-sm text-[#a0aec0] mb-1">Paid Amount</div>
          <div className="text-2xl font-bold text-[#22c55e]">${(totals.totalAmount - totals.totalOutstanding).toLocaleString()}</div>
        </div>
      </div>

      <div className="border border-[#32404d] rounded-md overflow-hidden">
        <div className="bg-[#1e2630] text-[#e2e8f0] text-sm font-medium p-3">
          <div className="grid grid-cols-12 gap-4 items-center">
            <div className="col-span-2">Invoice #</div>
            <div className="col-span-3">Customer</div>
            <div className="col-span-2">Type</div>
            <div className="col-span-1">Date</div>
            <div className="col-span-1">Due</div>
            <div className="col-span-1">Outstanding</div>
            <div className="col-span-2">Status</div>
            <div className="col-span-1 text-right">Actions</div>
          </div>
        </div>
        <div className="max-h-[600px] overflow-y-auto">
          {filteredInvoices.map((invoice) => (
            <div
              key={invoice.id}
              className={`grid grid-cols-12 gap-4 items-center p-3 border-b border-[#32404d] hover:bg-[#1e2630]/50 ${priorityColors[invoice.priority]}`}
            >
              <div className="col-span-2 text-[#e2e8f0] font-medium flex items-center gap-2">
                <span>{invoice.invoiceNumber}</span>
                {invoice.priority === 'high' && (
                  <span className="text-[#f5a623] text-xs font-semibold">H</span>
                )}
              </div>
              <div className="col-span-3 text-[#e2e8f0]">
                <div className="font-medium">{invoice.customerName}</div>
                <div className="text-[#a0aec0] text-xs">{invoice.customerCode}</div>
              </div>
              <div className="col-span-2">
                <Badge className={typeColors[invoice.itemType as keyof typeof typeColors]}>
                  {invoice.itemType}
                </Badge>
              </div>
              <div className="col-span-1 text-[#e2e8f0]">{invoice.invoiceDate}</div>
              <div className="col-span-1 text-[#e2e8f0]">{invoice.dueDate}</div>
              <div className="col-span-1 text-[#e2e8f0] font-medium">
                ${invoice.outstandingAmount.toLocaleString()}
              </div>
              <div className="col-span-2">
                <Badge className={statusColors[invoice.status]}>
                  {invoice.status}
                </Badge>
              </div>
              <div className="col-span-1 flex justify-end">
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => toast.info(`Viewing ${invoice.invoiceNumber}`)} className="text-[#e2e8f0]" title="View">
                    <MoreHorizontal className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => toast.success(`Reminder sent for ${invoice.invoiceNumber}`)} className="text-[#f5a623]" title="Send Reminder">
                    <MoreHorizontal className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-between text-sm text-[#a0aec0]">
        <span>Showing {filteredInvoices.length} of {dummyInvoices.length} invoices</span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => toast.info('Pagination coming soon')} className="bg-[#1e2630] text-[#e2e8f0] border-[#32404d]">
            Previous
          </Button>
          <Button variant="outline" size="sm" onClick={() => toast.info('Pagination coming soon')} className="bg-[#1e2630] text-[#e2e8f0] border-[#32404d]">
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}