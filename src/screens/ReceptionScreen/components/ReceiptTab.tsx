import React from 'react';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';
import { History, RotateCcw, XCircle, Receipt } from 'lucide-react';
import { TokenVisit, Bill, Doctor, Patient } from '../../../types';

interface ReceiptTabProps {
  visits: TokenVisit[];
  patientsMap: Map<string, Patient>;
  bills: Bill[];
  doctorMap: Map<string, Doctor>;
  activeShift: { shiftType: string };
  historyPatient: Patient | null;
  setHistoryPatient: (p: Patient | null) => void;
  billingAction: { billId: string; invoiceNo: string; type: 'cancel' | 'refund' } | null;
  setBillingAction: (action: { billId: string; invoiceNo: string; type: 'cancel' | 'refund' } | null) => void;
  billingActionReason: string;
  setBillingActionReason: (r: string) => void;
  voidBill: (billId: string, reason: string) => Promise<boolean>;
  returnPharmacyItems: (params: { billId: string; items?: { itemIndex: number; qty: number }[]; amount?: number; fullRefund?: boolean; reason: string; refundMethod: 'cash' | 'upi' | 'card' }) => Promise<boolean>;
  showToast: (type: 'success' | 'error' | 'warning' | 'info', message: string, title: string) => void;
}

export const ReceiptTab: React.FC<ReceiptTabProps> = ({
  visits,
  patientsMap,
  bills,
  doctorMap,
  activeShift,
  historyPatient,
  setHistoryPatient,
  billingAction,
  setBillingAction,
  billingActionReason,
  setBillingActionReason,
  voidBill,
  returnPharmacyItems,
  showToast,
}) => {
  const billsByPatient = React.useMemo(() => {
    const map = new Map<string, Bill[]>();
    bills.forEach((bill) => {
      if (!map.has(bill.patientId)) map.set(bill.patientId, []);
      map.get(bill.patientId)!.push(bill);
    });
    return map;
  }, [bills]);

  const handleVoidOrCancel = async () => {
    if (!billingAction) return;
    const bill = bills.find((item) => item.id === billingAction.billId);
    if (!bill) return;

    let success = false;
    if (billingAction.type === 'cancel') {
      success = await voidBill(bill.id, billingActionReason.trim());
    } else {
      const refundMethod: 'cash' | 'upi' | 'card' = bill.paymentMethod === 'upi' ? 'upi' : bill.paymentMethod === 'card' ? 'card' : 'cash';
      const refundParams = {
        billId: bill.id,
        amount: bill.total - (bill.returnedAmount || 0),
        fullRefund: true,
        reason: billingActionReason.trim(),
        refundMethod,
      };
      success = await returnPharmacyItems(refundParams);
    }

    if (success) setBillingAction(null);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-slate-200">
        <div>
          <h3 className="text-sm font-bold text-slate-900 uppercase">Today's Tokens ({visits.length})</h3>
          <p className="text-xs text-slate-500">Live outpatient visits across all doctors</p>
        </div>
      </div>

      <div className="space-y-3">
        {visits.map((v) => {
          const pat = patientsMap.get(v.patientId);
          const doc = doctorMap.get(v.doctorId);
          const linkedBills = billsByPatient.get(v.patientId)?.filter((b) => b.visitId === v.id) || [];
          const activeLinkedBills = linkedBills.filter(
            (bill) => !['voided', 'cancelled'].includes(bill.status) && bill.cancellationRequest?.status !== 'pending'
          );

          return (
            <div
              key={v.id}
              className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-colors space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="text-xl font-black font-mono text-teal-800 bg-white px-3 py-1 rounded-lg border border-teal-200">
                    {v.tokenNumber}
                  </span>
                  <div>
                    <div className="font-bold text-slate-900 text-sm">
                      {pat?.name}{' '}
                      <VisuallyHidden>
                        <span>{pat?.mrn}</span>
                      </VisuallyHidden>
                      <span className="text-xs text-slate-500 font-mono">({pat?.mrn})</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {doc?.name} · {v.reason} · Reg: {new Date(v.timestamp).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                    {pat?.allergies && pat.allergies.length > 0 && (
                      <div className="text-[10px] text-rose-600 font-bold mt-0.5">
                        ⚠️ Allergies: {pat.allergies.join(', ')}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {pat && (
                    <button
                      type="button"
                      onClick={() => setHistoryPatient(pat)}
                      className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100 flex items-center gap-1 cursor-pointer"
                    >
                      <History className="w-3.5 h-3.5 text-slate-400" />
                      <span>Visit History</span>
                    </button>
                  )}
                  <span className="text-xs font-mono font-bold text-slate-700 bg-white px-2.5 py-1 rounded border border-slate-200">
                    Fee: ₹{v.fee} ({v.paymentMethod.toUpperCase()})
                  </span>
                  {activeLinkedBills.length > 0 && (
                    <div className="flex items-center gap-1">
                      {activeLinkedBills.map((bill) => {
                        const pendingRefund = bill.refunds?.some((refund) => refund.status === 'pending');
                        const completedRefund = bill.refunds?.some((refund) => refund.status === 'completed');
                        const billingStatus = pendingRefund
                          ? 'REFUND PENDING'
                          : bill.cancellationRequest?.status === 'pending'
                          ? 'CANCELLATION PENDING'
                          : completedRefund
                          ? 'REFUND COMPLETED'
                          : bill.status === 'voided' || bill.status === 'cancelled'
                          ? 'CANCELLED'
                          : bill.status.toUpperCase();
                        return (
                          <span
                            key={bill.id}
                            className="px-2 py-1 text-xs font-bold rounded bg-white border border-slate-200 font-mono text-slate-600"
                          >
                            {bill.invoiceNo} · {billingStatus}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Procedure & Lab Orders Live Status Badges */}
              {v.procedureOrders.length > 0 && (
                <div className="p-2.5 bg-white border border-slate-200 rounded-lg flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-slate-600 uppercase text-[10px]">Procedure & Lab Orders:</span>
                  {v.procedureOrders.map((p, idx) => {
                    const isGiven = p.status === 'GIVEN' || p.nurseGiven;
                    const isBilled = p.status === 'BILLED' || (!isGiven && p.billed);

                    return (
                      <span
                        key={idx}
                        className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold inline-flex items-center gap-1 ${
                          isGiven
                            ? 'bg-teal-100 text-teal-800 border border-teal-300'
                            : isBilled
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-amber-100 text-amber-800 border border-amber-300'
                        }`}
                      >
                        <span>{p.name}:</span>
                        <span className="uppercase">{isGiven ? 'GIVEN' : isBilled ? 'BILLED' : 'UNBILLED'}</span>
                        {p.billInvoiceNo && <span className="text-[10px] opacity-75">({p.billInvoiceNo})</span>}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {visits.length === 0 && (
          <div className="text-center py-12 text-slate-500">
            <p>No tokens issued today</p>
          </div>
        )}
      </div>

      {/* Billing Action Modal */}
      {billingAction && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onMouseDown={(e) => e.target === e.currentTarget && setBillingAction(null)}
        >
          <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-xl p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 uppercase">
                {billingAction.type === 'cancel' ? 'Request invoice cancellation' : 'Request full refund'}
              </h3>
              <p className="text-xs text-slate-500 mt-1 font-mono">{billingAction.invoiceNo}</p>
            </div>
            <label className="block text-xs font-bold text-slate-700">
              Reason <span className="text-rose-600">*</span>
              <textarea
                autoFocus
                value={billingActionReason}
                onChange={(e) => setBillingActionReason(e.target.value)}
                rows={3}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal resize-none"
                placeholder="Enter the reason for this action"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBillingAction(null)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                disabled={!billingActionReason.trim()}
                onClick={handleVoidOrCancel}
                className="px-3 py-2 rounded-lg bg-teal-600 text-white text-xs font-bold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                Submit {billingAction.type === 'cancel' ? 'Cancellation' : 'Refund'} Request
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};