'use client';

import { useState, useEffect, useCallback } from 'react';
import { Users, CalendarDays, Phone, RefreshCw, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';

interface TeamMember {
  id: number; employeeCode: string; name: string; designation: string | null;
  phone: string; employmentStatus: string;
  attendance: { present: number; late: number; absent: number; halfDay: number; todayStatus: string | null };
}
interface HolidayRow { id: number; name: string; date: string; type: string }

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  present: { label: 'Present', color: '#00e676', bg: 'rgba(0,230,118,0.12)' },
  late: { label: 'Late', color: '#f5a623', bg: 'rgba(245,166,35,0.12)' },
  absent: { label: 'Absent', color: '#ff3d3d', bg: 'rgba(255,61,61,0.12)' },
  half_day: { label: 'Half Day', color: '#00d4ff', bg: 'rgba(0,212,255,0.12)' },
};

export default function SiteTeam() {
  const [employees, setEmployees] = useState<TeamMember[]>([]);
  const [holidays, setHolidays] = useState<HolidayRow[]>([]);
  const [siteName, setSiteName] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/site-team');
      const data = await res.json();
      if (data.success) {
        setEmployees(data.employees ?? []);
        setHolidays(data.holidays ?? []);
        setSiteName(data.site?.name ?? '');
      } else {
        setError(data.error || 'Failed to load site team');
      }
    } catch { toast.error('Failed to load site team'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40">
        <div className="w-7 h-7 border-2 border-[#f5a623]/30 border-t-[#f5a623] rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 text-center">
        <AlertTriangle size={32} className="mx-auto text-[#f5a623] mb-3" />
        <p className="text-[13px] font-semibold text-[#e2e8f0] mb-1">Can't load your site team</p>
        <p className="text-[11px] text-[#5a6878]">{error}</p>
      </div>
    );
  }

  return (
    <div className="p-4 max-w-4xl">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-[#00e676]/10 rounded-xl flex items-center justify-center">
            <Users size={18} className="text-[#00e676]" />
          </div>
          <div>
            <h2 className="text-[16px] font-bold text-[#e2e8f0]">My Site Team{siteName ? ` — ${siteName}` : ''}</h2>
            <p className="text-[11px] text-[#5a6878]">Employees at your site, this month's attendance and upcoming holidays</p>
          </div>
        </div>
        <button onClick={load} className="p-1.5 text-[#5a6878] hover:text-[#e2e8f0]">
          <RefreshCw size={14} />
        </button>
      </div>

      {/* Upcoming holidays */}
      {holidays.length > 0 && (
        <div className="mb-5 bg-[#161c24] border border-[#252e3a] rounded-xl p-3">
          <div className="flex items-center gap-2 mb-2 text-[11px] font-bold text-[#5a6878] uppercase tracking-wider">
            <CalendarDays size={12} /> Upcoming Holidays
          </div>
          <div className="flex flex-wrap gap-2">
            {holidays.map(h => (
              <span key={h.id} className="text-[11px] px-2.5 py-1 rounded-full bg-[#1a2028] text-[#8899aa]">
                {new Date(h.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} — {h.name}
              </span>
            ))}
          </div>
        </div>
      )}

      {employees.length === 0 ? (
        <div className="text-center py-12 bg-[#161c24] border border-[#252e3a] rounded-xl">
          <Users size={28} className="mx-auto text-[#5a6878] mb-2" />
          <p className="text-[12px] text-[#5a6878]">No employees found at your site</p>
        </div>
      ) : (
        <div className="bg-[#161c24] border border-[#252e3a] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-[12px]">
              <thead>
                <tr className="border-b border-[#252e3a] bg-[#141920]">
                  {['Employee', 'Designation', 'Phone', 'Today', 'Present', 'Late', 'Absent', 'Half Day'].map(h => (
                    <th key={h} className="text-left px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-[#5a6878]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {employees.map(e => {
                  const todayCfg = e.attendance.todayStatus ? STATUS_CONFIG[e.attendance.todayStatus] : null;
                  return (
                    <tr key={e.id} className="border-b border-[#1e252e] hover:bg-[#1a2028] transition-colors">
                      <td className="px-4 py-3 font-medium text-[#e2e8f0]">{e.name}
                        <div className="text-[10px] text-[#5a6878]">{e.employeeCode}</div>
                      </td>
                      <td className="px-4 py-3 text-[#8899aa]">{e.designation ?? '—'}</td>
                      <td className="px-4 py-3 text-[#8899aa]">
                        <div className="flex items-center gap-1.5"><Phone size={11} />{e.phone || '—'}</div>
                      </td>
                      <td className="px-4 py-3">
                        {todayCfg ? (
                          <span className="text-[10px] font-semibold px-2 py-[3px] rounded-full" style={{ background: todayCfg.bg, color: todayCfg.color }}>
                            {todayCfg.label}
                          </span>
                        ) : <span className="text-[#5a6878]">—</span>}
                      </td>
                      <td className="px-4 py-3 text-[#00e676] font-semibold">{e.attendance.present}</td>
                      <td className="px-4 py-3 text-[#f5a623] font-semibold">{e.attendance.late}</td>
                      <td className="px-4 py-3 text-[#ff3d3d] font-semibold">{e.attendance.absent}</td>
                      <td className="px-4 py-3 text-[#00d4ff] font-semibold">{e.attendance.halfDay}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
