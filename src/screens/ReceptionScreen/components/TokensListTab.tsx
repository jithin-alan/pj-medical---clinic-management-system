import React from 'react';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';

interface TokensListTabProps {
  visits: any[];
  patientsMap: Map<string, any>;
  bills: any[];
  voidBill: (billId: string, reason: string) => Promise<boolean>;
  returnPharmacyItems: (billId: string, visitId: string, itemId: number, qty: number, reason?: string) => Promise<boolean>;
  showToast: (type: string, msg: string, title: string) => void;
  activeShift: { shiftType: string };
}

export const TokensListTab: React.FC<TokensListTabProps> = ({
  visits,
  patientsMap,
  bills,
  voidBill,
  returnPharmacyItems,
  showToast,
  activeShift,
}) => {
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h3 className="text-lg font-bold text-slate-900 mb-2">Today's Patient Flow</h3>
        <p className="text-xs text-slate-500">
          Shift: {activeShift.shiftType} • {visits.length} total tokens issued
        </p>
      </div>

      <div className="space-y-4">
        {visits.map((visit) => {
          const patient = patientsMap.get(visit.patientId);
          const visitBills = bills.filter(b => b.visitId === visit.id);
          const totalBilling = visitBills.reduce((sum, b) => sum + (b.total || 0), 0);

          return (
            <div key={visit.id} className="border border-slate-200 rounded-lg p-4">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <div className="font-medium text-slate-900">{patient?.name || 'Unknown'}</div>
                  <VisuallyHidden>
                    <span>{patient?.mrn}</span>
                  </VisuallyHidden>
                  <div className="text-xs text-slate-500">
                    Token: {visit.tokenNumber} • Doctor: {visit.doctorName || 'TBD'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-medium text-slate-900">₹{totalBilling.toLocaleString('en-IN')}</div>
                  <div className="text-xs text-slate-500">{visit.status.replace('_', ' ')}</div>
                </div>
              </div>

              {/* Status chips */}
              <div className="flex flex-wrap gap-2 mb-3">
                {visitBills.map(bill => (
                  <span key={bill.id} className="text-xs px-2 py-0.5 rounded bg-teal-100 text-teal-800">
                    {bill.type} • {bill.status}
                  </span>
                ))}
                {!visitBills.length && (
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                    No bills
                  </span>
                )}
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-2 border-t border-slate-100">
                <button
                  className="text-xs px-3 py-1 border border-slate-300 rounded hover:bg-slate-50"
                  onClick={() => {/* TODO: open visit details modal */}}
                >
                  View Details
                </button>
                {visitBills.some(b => b.status === 'paid') && (
                  <button
                    className="text-xs px-3 py-1 border border-amber-300 rounded hover:bg-amber-50 text-amber-700"
                    onClick={() => {/* TODO: open void dialog */}}
                  >
                    Void Bill
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {visits.length === 0 && (
          <div className="text-center py-12 text-slate-500">
            <p>No tokens issued today</p>
          </div>
        )}
      </div>
    </div>
  );
};