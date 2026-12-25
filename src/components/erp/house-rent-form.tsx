'use client';
import React from 'react';
import { FieldError, fieldBorderError } from '@/components/ui/field-error';

interface HouseRentData {
  roomNo?: string;
  area?: string;
  personName?: string;
  totalPerson?: string;
  actualRent?: string;
  totalRent?: string;
  companyPaid?: string;
  roomOwnerName?: string;
  paymentGivenPersonName?: string;
  ifscCode?: string;
  accountNo?: string;
  mobileNo?: string;
  paidBy?: string;
  roomBookingDate?: string;
}

interface HouseRentFormProps {
  data: HouseRentData;
  onChange: (data: HouseRentData) => void;
  errors?: Record<string, string>;
  touched?: string[];
  onTouch?: (field: string) => void;
  submitted?: boolean;
}

export default function HouseRentForm({ data, onChange, errors = {}, touched = [], onTouch, submitted = false }: HouseRentFormProps) {
  const inp = 'vc-input text-[12px] w-full';
  const lbl = 'block text-[10px] font-semibold text-[#8899aa] uppercase mb-1';

  const showErr = (field: string) => submitted || touched.includes(field) ? errors[field] : undefined;
  const touch = (field: string) => onTouch?.(field);

  const handleChange = (field: keyof HouseRentData, value: any) => {
    onChange({ ...data, [field]: value });
  };

  return (
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label className={lbl}>Room No.</label>
        <input
          data-field="roomNo"
          type="text"
          value={data.roomNo || ''}
          onChange={e => handleChange('roomNo', e.target.value)}
          onBlur={() => touch('roomNo')}
          placeholder="e.g. A-101"
          className={`${inp} ${fieldBorderError(showErr('roomNo'))}`}
        />
        <FieldError message={showErr('roomNo')} />
      </div>

      <div>
        <label className={lbl}>Area (Sq.ft)</label>
        <input
          data-field="area"
          type="text"
          value={data.area || ''}
          onChange={e => handleChange('area', e.target.value)}
          onBlur={() => touch('area')}
          placeholder="e.g. 500"
          className={`${inp} ${fieldBorderError(showErr('area'))}`}
        />
        <FieldError message={showErr('area')} />
      </div>

      <div>
        <label className={lbl}>Person Name</label>
        <input
          data-field="personName"
          type="text"
          value={data.personName || ''}
          onChange={e => handleChange('personName', e.target.value)}
          onBlur={() => touch('personName')}
          placeholder="Name of person"
          className={`${inp} ${fieldBorderError(showErr('personName'))}`}
        />
        <FieldError message={showErr('personName')} />
      </div>

      <div>
        <label className={lbl}>Total Person</label>
        <input
          data-field="totalPerson"
          type="number"
          min="1"
          value={data.totalPerson || ''}
          onChange={e => handleChange('totalPerson', e.target.value)}
          onBlur={() => touch('totalPerson')}
          placeholder="Number of people"
          className={`${inp} ${fieldBorderError(showErr('totalPerson'))}`}
        />
        <FieldError message={showErr('totalPerson')} />
      </div>

      <div>
        <label className={lbl}>Actual Rent (₹)</label>
        <input
          data-field="actualRent"
          type="number"
          min="0"
          step="0.01"
          value={data.actualRent || ''}
          onChange={e => handleChange('actualRent', e.target.value)}
          onBlur={() => touch('actualRent')}
          placeholder="0.00"
          className={`${inp} ${fieldBorderError(showErr('actualRent'))}`}
        />
        <FieldError message={showErr('actualRent')} />
      </div>

      <div>
        <label className={lbl}>Total Rent (₹)</label>
        <input
          data-field="totalRent"
          type="number"
          min="0"
          step="0.01"
          value={data.totalRent || ''}
          onChange={e => handleChange('totalRent', e.target.value)}
          onBlur={() => touch('totalRent')}
          placeholder="0.00"
          className={`${inp} ${fieldBorderError(showErr('totalRent'))}`}
        />
        <FieldError message={showErr('totalRent')} />
      </div>

      <div>
        <label className={lbl}>Company Paid (₹)</label>
        <input
          data-field="companyPaid"
          type="number"
          min="0"
          step="0.01"
          value={data.companyPaid || ''}
          onChange={e => handleChange('companyPaid', e.target.value)}
          onBlur={() => touch('companyPaid')}
          placeholder="0.00"
          className={`${inp} ${fieldBorderError(showErr('companyPaid'))}`}
        />
        <FieldError message={showErr('companyPaid')} />
      </div>

      <div>
        <label className={lbl}>Room Owner Name</label>
        <input
          data-field="roomOwnerName"
          type="text"
          value={data.roomOwnerName || ''}
          onChange={e => handleChange('roomOwnerName', e.target.value)}
          onBlur={() => touch('roomOwnerName')}
          placeholder="Name of room owner"
          className={`${inp} ${fieldBorderError(showErr('roomOwnerName'))}`}
        />
        <FieldError message={showErr('roomOwnerName')} />
      </div>

      <div>
        <label className={lbl}>Payment Given Person Name</label>
        <input
          data-field="paymentGivenPersonName"
          type="text"
          value={data.paymentGivenPersonName || ''}
          onChange={e => handleChange('paymentGivenPersonName', e.target.value)}
          onBlur={() => touch('paymentGivenPersonName')}
          placeholder="Person who received payment"
          className={`${inp} ${fieldBorderError(showErr('paymentGivenPersonName'))}`}
        />
        <FieldError message={showErr('paymentGivenPersonName')} />
      </div>

      <div>
        <label className={lbl}>IFSC Code</label>
        <input
          data-field="ifscCode"
          type="text"
          value={data.ifscCode || ''}
          onChange={e => handleChange('ifscCode', e.target.value)}
          onBlur={() => touch('ifscCode')}
          placeholder="e.g. SBIN0001234"
          className={`${inp} ${fieldBorderError(showErr('ifscCode'))}`}
        />
        <FieldError message={showErr('ifscCode')} />
      </div>

      <div>
        <label className={lbl}>Account No.</label>
        <input
          data-field="accountNo"
          type="text"
          value={data.accountNo || ''}
          onChange={e => handleChange('accountNo', e.target.value)}
          onBlur={() => touch('accountNo')}
          placeholder="Bank account number"
          className={`${inp} ${fieldBorderError(showErr('accountNo'))}`}
        />
        <FieldError message={showErr('accountNo')} />
      </div>

      <div>
        <label className={lbl}>Mobile No.</label>
        <input
          data-field="mobileNo"
          type="tel"
          value={data.mobileNo || ''}
          onChange={e => handleChange('mobileNo', e.target.value)}
          onBlur={() => touch('mobileNo')}
          placeholder="10-digit mobile number"
          className={`${inp} ${fieldBorderError(showErr('mobileNo'))}`}
        />
        <FieldError message={showErr('mobileNo')} />
      </div>

      <div>
        <label className={lbl}>Paid By</label>
        <input
          data-field="paidBy"
          type="text"
          value={data.paidBy || ''}
          onChange={e => handleChange('paidBy', e.target.value)}
          onBlur={() => touch('paidBy')}
          placeholder="Person or entity name"
          className={`${inp} ${fieldBorderError(showErr('paidBy'))}`}
        />
        <FieldError message={showErr('paidBy')} />
      </div>

      <div>
        <label className={lbl}>Room Booking Date</label>
        <input
          data-field="roomBookingDate"
          type="date"
          value={data.roomBookingDate || ''}
          onChange={e => handleChange('roomBookingDate', e.target.value)}
          onBlur={() => touch('roomBookingDate')}
          className={`${inp} ${fieldBorderError(showErr('roomBookingDate'))}`}
        />
        <FieldError message={showErr('roomBookingDate')} />
      </div>
    </div>
  );
}
