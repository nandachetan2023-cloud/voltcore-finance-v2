'use client';

import React, { useState } from 'react';
import { MoreHorizontal, Download, Edit, Delete, Star, StarBorder } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface AllAPInvoices {
  id: number;
  invoiceNumber: string;
  vendorName: string;
  vendorCode: string;
  invoiceDate: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  paidDate?: string;
  status: 'draft' | 'partial' | 'paid' | 'overdue' | 'cancelled';
  priority: 'low' | 'medium' | 'high';
  notes?: string;
}

const statusColors = {
  draft: 'bg-gray-600/90 text-[#e2e8f0] border-gray-500',
  partial: 'bg-yellow-600/90 text-[#e2e8f0] border-yellow-500',
  paid: 'bg-green-600/90 text-[#e2e8f0] border-green-500',
  overdue: 'bg-red-600/90 text-[#e2e8f0] border-red-500',
  cancelled: 'bg-gray-800/90 text-[#a0aec0] border-gray-700',
};

const priorityColors = {
  low: 'border-l-4 border-green-500',
  medium: 'border-l-4 border-yellow-500',
  high: 'border-l-4 border-red-500',
};

export default function AllAPInvoices() {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const allInvoices: AllAPInvoices[] = [
    { id: 1, invoiceNumber: 'INV-2024-001', vendorName: 'IT Services Inc.', vendorCode: 'VND001', invoiceDate: '2024-02-01', dueDate: '2024-02-15', totalAmount: 15000, paidAmount: 5000, paidDate: '2024-02-10', status: 'partial', priority: 'high', notes: 'Partial payment received' },
    { id: 2, invoiceNumber: 'INV-2024-002', vendorName: 'Office Supplies Co.', vendorCode: 'VND002', invoiceDate: '2024-02-05', dueDate: '2024-02-20', totalAmount: 3500, paidAmount: 3500, paidDate: '2024-02-15', status: 'paid', priority: 'low', notes: 'Fully paid' },
    { id: 3, invoiceNumber: 'INV-2024-003', vendorName: 'Logistics Partners', vendorCode: 'VND003', invoiceDate: '2024-01-15', dueDate: '2024-01-30', totalAmount: 22500, paidAmount: 0, status: 'overdue', priority: 'high', notes: 'Urgent payment needed' },
    { id: 4, invoiceNumber: 'INV-2024-004', vendorName: 'Security Services Ltd.', vendorCode: 'VND004', invoiceDate: '2024-01-10', dueDate: '2024-01-25', totalAmount: 8000, paidAmount: 8000, paidDate: '2024-01-20', status: 'paid', priority: 'medium', notes: 'Regular payment' },
    { id: 5, invoiceNumber: 'INV-2024-005', vendorName: 'IT Services Inc.', vendorCode: 'VND001', invoiceDate: '2024-02-10', dueDate: '2024-02-28', totalAmount: 12000, paidAmount: 0, status: 'overdue', priority: 'high', notes: 'Additional work item' },
    { id: 6, invoiceNumber: 'INV-2024-006', vendorName: 'Consulting Pro', vendorCode: 'VND005', invoiceDate: '2024-02-12', dueDate: '2024-03-12', totalAmount: 5000, paidAmount: 2500, status: 'partial', priority: 'medium', notes: 'Training sessions' },
    { id: 7, invoiceNumber: 'INV-2024-007', vendorName: 'Waste Management', vendorCode: 'VND006', invoiceDate: '2024-02-08', dueDate: '2024-02-22', totalAmount: 800, paidAmount: 800, paidDate: '2024-02-18', status: 'paid', priority: 'low', notes: 'Monthly garbage collection' },
    { id: 8, invoiceNumber: 'INV-2024-008', vendorName: 'Staffing Agency', vendorCode: 'VND007', invoiceDate: '2024-02-15', dueDate: '2024-03-15', totalAmount: 45000, paidAmount: 45000, paidDate: '2024-02-25', status: 'paid', priority: 'high', notes: 'Contractor wages' },
  ];

  const filteredInvoices = allInvoices.filter((invoice) => {
    const matchesSearch =
      invoice.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      invoice.vendorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      invoice.vendorCode.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'all' || invoice.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const sortedInvoices = [...filteredInvoices].sort((a, b) => {
    const amountA = a.totalAmount;
    const amountB = b.totalAmount;
    return sortOrder === 'asc' ? amountA - amountB : amountB - amountA;
  });

  const filterOptions = [
    { value: 'all', label: 'All Status' },
    { value: 'draft', label: 'Draft' },
    { value: 'partial', label: 'Partial' },
    { value: 'paid', label: 'Paid' },
    { value: 'overdue', label: 'Overdue' },
    { value: 'cancelled', label: 'Cancelled' },
    { value: 'low', label: 'Low Priority' },
    { value: 'medium', label: 'Medium Priority' },
    { value: 'high', label: 'High Priority' },
  ];

  const statusOptions = filterOptions.filter(f => ['draft', 'partial', 'paid', 'overdue', 'cancelled', 'all'].includes(f.label.toLowerCase()));

  const sortOptions = [
    { value: 'desc', label: 'Highest Amount' },
    { value: 'asc', label: 'Lowest Amount' },
  ];

  const downloadCSV = () => {
    const headers = ['Invoice Number', 'Vendor Name', 'Vendor Code', 'Invoice Date', 'Due Date', 'Total Amount', 'Paid Amount', 'Status', 'Priority', 'Notes'];
    const data = sortedInvoices.map(inv => [
      inv.invoiceNumber,
      inv.vendorName,
      inv.vendorCode,
      inv.invoiceDate,
      inv.dueDate,
      inv.totalAmount.toString(),
      inv.paidAmount.toString(),
      inv.status,
      inv.priority,
      inv.notes || ''
    ]);
    const csvContent = [headers, ...data].map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ap-invoices.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-xl font-bold text-[#e2e8f0]">All AP Invoices</h2>
        <div className="flex gap-2">
          <Button variant="outline" className="bg-[#1e2630] text-[#e2e8f0] border-[#32404d]">
            <StarBorder className="w-4 h-4 mr-2" />
            Starred: 2
          </Button>
          <Button variant="outline" className="bg-[#1e2630] text-[#e2e8f0] border-[#32404d]" onClick={downloadCSV}>
            <Download className="w-4 h-4 mr-2" />
            Export CSV
          </Button>
          <Button className="bg-[#f5a623] hover:bg-[#e8891a] text-[#161c24]">
            Make Payment
          </Button>
        </div>
      </div>

      <div className="flex gap-4">
        <div className="flex-1">
          <div className="relative">
            <input
              type="text"
              placeholder="Search invoices by #, vendor, or code..."
              className="w-full bg-[#1e2630] text-[#e2e8f0] border border-[#32404d] rounded-md px-4 py-2 pl-10 outline-none focus:border-[#f5a623]"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5a6878]">
              <MoreHorizontal className="w-4 h-4" />
            </span>
          </div>
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[180px] bg-[#1e2630] text-[#e2e8f0] border-[#32404d]">
            <span className="text-[#f5a623] mr-2">
              <StarBorder className="w-4 h-4" />
            </span>
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent className="bg-[#1e2630] border-[#32404d]">
            {statusOptions.map(opt => (
              <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sortOrder} onValueChange={(v) => setSortOrder(v as 'asc' | 'desc')}>
          <SelectTrigger className="w-[180px] bg-[#1e2630] text-[#e2e8f0] border-[#32404d]">
            <div className="flex items-center gap-2">
              <span className="text-[#f5a623] mr-2">
                <MoreHorizontal className="w-4 h-4" />
              </span>
              <SelectValue placeholder="Sort by" />
            </div>
          </SelectTrigger>
          <SelectContent className="bg-[#1e2630] border-[#32404d]">
            {sortOptions.map(opt => (
              <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="border border-[#32404d] rounded-md overflow-hidden">
        <div className="bg-[#1e2630] text-[#e2e8f0] text-sm font-medium p-3">
          <div className="grid grid-cols-12 gap-4 items-center">
            <div className="col-span-2">Invoice #</div>
            <div className="col-span-3">Vendor</div>
            <div className="col-span-2">Invoice Date</div>
            <div className="col-span-2">Amount</div>
            <div className="col-span-2">Status</div>
            <div className="col-span-1 text-right">Actions</div>
          </div>
        </div>
        <div className="max-h-[600px] overflow-y-auto">
          {sortedInvoices.map((invoice) => (
            <div
              key={invoice.id}
              className={`grid grid-cols-12 gap-4 items-center p-3 border-b border-[#32404d] hover:bg-[#1e2630]/50 ${priorityColors[invoice.priority]}`}
            >
              <div className="col-span-2 text-[#e2e8f0] font-medium flex items-center gap-2">
                <span>{invoice.invoiceNumber}</span>
                <span className="text-[#f5a623]">
                  <Star className="w-3 h-3" />
                </span>
              </div>
              <div className="col-span-3 text-[#e2e8f0]">
                <div className="font-medium">{invoice.vendorName}</div>
                <div className="text-[#a0aec0] text-xs">{invoice.vendorCode}</div>
              </div>
              <div className="col-span-2 text-[#e2e8f0]">{invoice.invoiceDate}</div>
              <div className="col-span-2 text-[#e2e8f0] font-medium">
                ${invoice.totalAmount.toLocaleString()}
              </div>
              <div className="col-span-2">
                <Badge className={statusColors[invoice.status]}>
                  {invoice.status.toUpperCase()}
                </Badge>
              </div>
              <div className="col-span-1 flex justify-end">
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" className="text-[#e2e8f0]" title="View">
                    <MoreHorizontal className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="sm" className="text-[#f5a623]" title="Edit">
                    <Edit className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="sm" className="text-red-400" title="Delete">
                    <Delete className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="text-sm text-[#a0aec0]">
        Showing {sortedInvoices.length} of {allInvoices.length} invoices
      </div>
    </div>
  );
}