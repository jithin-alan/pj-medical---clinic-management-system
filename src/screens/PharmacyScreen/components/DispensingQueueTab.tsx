import React from 'react';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';
import {
  Pill, CheckCircle2, Package, Printer, Ban, Banknote, QrCode, CreditCard,
  History, ExternalLink
} from 'lucide-react';
import { TokenVisit, PaymentMethod } from '../../../types';

interface DispensingQueueTabProps {
  pharmacyQueue: TokenVisit[];
  patientsMap: Map<string, any>;
  visits: TokenVisit[];
  selectedVisitId: string;
  setSelectedVisitId: (id: string) => void;
  activeVisit: TokenVisit | undefined;
  activePatient: any;
  doctorsMap: Map<string, any>;
  paymentsMap: Map<string, { method: string }>;
  dispenseQtys: Record<number, number>;
  onDispenseQtyChange: (index: number, qty: number) => void;
  handleDispenseItem: (idx: number, med: any) => Promise<void>;
  selectedProcIdsByVisit: Record<string, string[]>;
  onProcToggle: (procId: string) => void;
  paymentMethod: PaymentMethod;
  onPaymentMethodChange: (method: PaymentMethod) => void;
  upiRef: string;
  onUpiRefChange: (ref: string) => void;
  handleGeneratePharmacyBill: (e: React.FormEvent) => Promise<void>;
  cancelPharmacyDispensing: (visitId: string) => Promise<void>;
  showConfirm: (config: {
    title: string;
    message: string;
    confirmLabel: string;
    danger?: boolean;
    isDestructive?: boolean;
    onConfirm: () => Promise<void> | void;
  }) => void;
  setActiveReceiptBill: (bill: any) => void;
  openVisitHistory: (patient: any) => void;
}

const CLINIC_CURRENT_DATE = '2026-10-25';

function getDaysUntilExpiry(expiryDateStr: string): number {
  const exp = new Date(expiryDateStr).getTime();
  const cur = new Date(CLINIC_CURRENT_DATE).getTime();
  return Math.ceil((exp - cur) / (1000 * 60 * 60 * 24));
}

const roundCurrency = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

const computeInclusiveGstBreakdown = (grossAmount: number, gstRate: number) => {
  const rate = Number.isFinite(gstRate) && gstRate >= 0 ? gstRate : 5;
  const gross = roundCurrency(grossAmount);
  if (rate === 0 || gross <= 0) {
    return { taxableAmount: gross, gstAmount: 0, cgstAmount: 0, sgstAmount: 0, gstRate: rate };
  }
  const taxableAmount = roundCurrency(gross / (1 + rate / 100));
  const gstAmount = roundCurrency(gross - taxableAmount);
  const cgstAmount = roundCurrency(gstAmount / 2);
  const sgstAmount = roundCurrency(gstAmount - cgstAmount);
  return { taxableAmount, gstAmount, cgstAmount, sgstAmount, gstRate: rate };
};

export const DispensingQueueTab: React.FC<DispensingQueueTabProps> = ({
  pharmacyQueue,
  patientsMap,
  visits,
  selectedVisitId,
  setSelectedVisitId,
  activeVisit,
  activePatient,
  doctorsMap,
  paymentsMap,
  dispenseQtys,
  onDispenseQtyChange,
  handleDispenseItem,
  selectedProcIdsByVisit,
  onProcToggle,
  paymentMethod,
  onPaymentMethodChange,
  upiRef,
  onUpiRefChange,
  handleGeneratePharmacyBill,
  cancelPharmacyDispensing,
  showConfirm,
  setActiveReceiptBill,
  openVisitHistory,
}) => {
  const [cancelReason, setCancelReason] = React.useState('');
  const [cancelBill, setCancelBill] = React.useState<any>(null);

  const handleOpenCancel = (visit: TokenVisit) => {
    setCancelReason('');
    setCancelBill({ visitId: visit.id });
  };

  const handleConfirmCancel = async () => {
    if (!cancelBill || !cancelReason.trim()) return;
    await cancelPharmacyDispensing(cancelBill.visitId);
    setCancelBill(null);
  };

  const allPrescriptions = activeVisit?.prescriptions || [];
  const clinicMeds = allPrescriptions.filter((medicine: any) => !medicine.isOutsideMedicine);
  const dispensedMeds = clinicMeds.filter((medicine: any) => medicine.dispensed);
  const allProcedureOrders = activeVisit?.procedureOrders || [];
  const unbilledProcedures = allProcedureOrders.filter(
    (proc: any) => proc.status === 'UNBILLED' || (!proc.billed && proc.status !== 'GIVEN')
  );
  const activeSelectedProcIds =
    selectedProcIdsByVisit[activeVisit?.id || ''] !== undefined
      ? unbilledProcedures.map((p) => p.procedureId).filter((id) => selectedProcIdsByVisit[activeVisit?.id || ''].includes(id))
      : unbilledProcedures.map((p) => p.procedureId);
  const selectedProcedures = unbilledProcedures.filter((p: any) =>
    activeSelectedProcIds.includes(p.procedureId)
  );
  const billableTotal = roundCurrency(
    dispensedMeds.reduce((sum: number, medicine: any) =>
      sum + (medicine.qtyDispensed || medicine.qtyToDispense || 1) * (medicine.unitPrice || 0), 0
    ) + selectedProcedures.reduce((sum: number, proc: any) => sum + proc.totalPrice, 0)
  );

  const medsTotal = dispensedMeds.reduce(
    (sum: number, medicine: any) => sum + (medicine.qtyDispensed || medicine.qtyToDispense || 1) * (medicine.unitPrice || 0),
    0
  );
  const proceduresTotal = selectedProcedures.reduce((sum: number, proc: any) => sum + proc.totalPrice, 0);

  const dispenseGstSummary = dispensedMeds.reduce(
    (acc: any, medicine: any) => {
      const catalogDrug = null;
      const lineTotal = (medicine.qtyDispensed || medicine.qtyToDispense || 1) * (medicine.unitPrice || 0);
      const gst = computeInclusiveGstBreakdown(lineTotal, 5);
      return {
        taxableAmount: roundCurrency(acc.taxableAmount + gst.taxableAmount),
        cgstAmount: roundCurrency(acc.cgstAmount + gst.cgstAmount),
        sgstAmount: roundCurrency(acc.sgstAmount + gst.sgstAmount),
        gstAmount: roundCurrency(acc.gstAmount + gst.gstAmount),
      };
    },
    { taxableAmount: 0, cgstAmount: 0, sgstAmount: 0, gstAmount: 0 }
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(220px,.9fr)_minmax(0,3.1fr)] gap-3 flex-1 min-h-0 overflow-hidden">
      {/* Patient queue */}
      <aside className="min-h-0 overflow-hidden bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col">
        <div className="shrink-0 px-3 py-2.5 border-b border-slate-200 bg-slate-50/70">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
            Patients for Dispensing ({pharmacyQueue.length})
          </h3>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2 space-y-2">
          {pharmacyQueue.length === 0 ? (
            <div className="h-full min-h-28 flex items-center justify-center text-center text-xs text-slate-400 italic px-4">
              No patients awaiting pharmacy dispensing.
            </div>
          ) : pharmacyQueue.map((visit) => {
            const patient = patientsMap.get(visit.patientId);
            const medicines = visit.prescriptions || [];
            const procs = visit.procedureOrders || [];
            const clinicUndispensed = medicines.filter((m: any) => !m.isOutsideMedicine && !m.dispensed).length;
            const unbilledProcCount = procs.filter((p: any) => p.status === 'UNBILLED' || (!p.billed && p.status !== 'GIVEN')).length;
            const totalPending = clinicUndispensed + unbilledProcCount;
            return (
              <button
                key={visit.id}
                type="button"
                onClick={() => setSelectedVisitId(visit.id)}
                className={`w-full text-left p-3 rounded-lg border transition-all cursor-pointer ${
                  activeVisit?.id === visit.id
                    ? 'border-teal-600 bg-teal-50 ring-1 ring-teal-600'
                    : 'border-slate-200 bg-white hover:border-teal-300 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-black text-sm text-slate-900">{visit.tokenNumber}</span>
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${totalPending ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
                    {clinicUndispensed ? `${clinicUndispensed} med${clinicUndispensed === 1 ? '' : 's'} pending` : unbilledProcCount ? `${unbilledProcCount} proc pending` : 'Ready to bill'}
                  </span>
                </div>
                <div className="mt-1 font-bold text-sm text-slate-900 truncate">{patient?.name}</div>
                <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-mono">{patient?.mrn}</span>
                  <span>
                    {medicines.length} med{medicines.length === 1 ? '' : 's'}
                    {unbilledProcCount > 0 ? ` · ${unbilledProcCount} inj/proc` : ''}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main dispensing POS */}
      <div className="min-h-0 overflow-hidden bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col">
        {!activeVisit || !activePatient ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-400">
            Select a patient from the dispensing queue.
          </div>
        ) : (
          <form onSubmit={handleGeneratePharmacyBill} className="flex flex-col h-full">
            {/* Patient header */}
            <div className="shrink-0 px-3 py-2 bg-slate-900 text-white grid grid-cols-[auto_minmax(0,1fr)_auto] gap-3 items-center">
              <div className="h-12 px-2.5 bg-teal-500/20 border border-teal-500/40 rounded-lg text-center flex flex-col justify-center">
                <span className="text-[9px] uppercase font-bold text-teal-300">Token</span>
                <span className="text-lg font-black font-mono">{activeVisit.tokenNumber}</span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <h3 className="font-bold text-sm truncate">{activePatient.name}</h3>
                  <VisuallyHidden><span>{activePatient.mrn}</span></VisuallyHidden>
                  <span className="text-[11px] font-mono text-slate-400 shrink-0">{activePatient.mrn}</span>
                </div>
                <p className="text-[11px] text-slate-300 truncate">
                  Age {activePatient.age} · {activePatient.sex} · {activePatient.phone}
                </p>
              </div>
              {activePatient.allergies?.length > 0 ? (
                <div className="max-w-52 text-right">
                  <span className="text-[9px] uppercase text-rose-300 font-bold block">Allergies</span>
                  <span className="text-[11px] font-bold text-white bg-rose-600 px-2 py-0.5 rounded inline-block truncate max-w-full">
                    {activePatient.allergies.join(', ')}
                  </span>
                </div>
              ) : (
                <span className="text-[10px] text-slate-400">No known allergies</span>
              )}
            </div>

            <div className="min-h-0 flex-1 overflow-hidden flex flex-col">
              {/* Prescription transaction grid */}
              <div className="shrink-0 px-3 py-2 border-b border-slate-200 bg-slate-50/70">
                <h4 className="text-xs font-bold uppercase text-slate-800">Doctor's Prescription ({allPrescriptions.length} items)</h4>
                <span className="text-[10px] font-mono text-slate-500">{clinicMeds.length} clinic · {allPrescriptions.length - clinicMeds.length} outside</span>
              </div>

              <div className="min-h-0 flex-1 overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Medicine / Prescription</th>
                      <th className="px-3 py-2 text-center">Dose</th>
                      <th className="px-3 py-2 text-center">Qty</th>
                      <th className="px-3 py-2">FEFO Batch / Stock</th>
                      <th className="px-3 py-2 text-right">Rate</th>
                      <th className="px-3 py-2 text-right">Amount</th>
                      <th className="w-28 px-3 py-2 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {allPrescriptions.map((medicine: any, index: number) => {
                      const isOutside = Boolean(medicine.isOutsideMedicine);
                      const isDispensed = Boolean(medicine.dispensed);
                      const activeBatches = isOutside ? [] : [];
                      const totalAvailableStock = 0;
                      const daysLeft = 0;
                      const isExpired = false;
                      const hasAllergyConflict = false;
                      const qty = isDispensed ? medicine.qtyDispensed || 0 : dispenseQtys[index] || medicine.qtyToDispense || 10;
                      return (
                        <tr key={index} className={isOutside ? 'bg-indigo-50/25' : isDispensed ? 'bg-emerald-50/30' : 'bg-white hover:bg-slate-50'}>
                          <td className="px-3 py-2.5 align-top">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-sm text-slate-900">{medicine.drugName}</span>
                              {isOutside && <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700">Outside</span>}
                              {hasAllergyConflict && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">Allergy conflict</span>}
                            </div>
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              {medicine.form} · {medicine.strength} · {medicine.frequency}
                            </div>
                            {medicine.instructions && <div className="text-[10px] text-slate-500 italic mt-0.5">{medicine.instructions}</div>}
                          </td>
                          <td className="px-3 py-2.5 text-center align-top">
                            <div className="font-mono font-bold text-slate-900">{medicine.dose}</div>
                            {medicine.duration && <div className="text-[10px] text-slate-500">{medicine.duration}</div>}
                          </td>
                          <td className="px-3 py-2.5 text-center align-top">
                            {!isOutside && !isDispensed ? (
                              <input
                                aria-label={`Quantity for ${medicine.drugName}`}
                                type="number"
                                min="1"
                                max={totalAvailableStock || 100}
                                value={qty}
                                onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                                  onDispenseQtyChange(index, Math.max(1, parseInt(event.target.value, 10) || 1))
                                }
                                className="w-16 px-2 py-1.5 border border-slate-300 rounded-md text-center font-bold font-mono"
                              />
                            ) : <span className="font-bold font-mono">{qty}</span>}
                          </td>
                          <td className="px-3 py-2.5 align-top">
                            {isOutside ? (
                              <span className="text-indigo-700 text-[11px]">Not stocked by clinic</span>
                            ) : isDispensed && medicine.dispensedBatchNumber ? (
                              <>
                                <div className="font-mono font-bold text-emerald-800">{medicine.dispensedBatchNumber}</div>
                                <div className="text-[10px] text-slate-600">
                                  Exp {medicine.dispensedBatchExpiry || '---'}
                                </div>
                              </>
                            ) : (
                              <span className="text-[11px] font-bold text-rose-700">Out of stock</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right align-top font-mono">
                            {isOutside ? '-' : `₹${medicine.unitPrice || 0}`}
                          </td>
                          <td className="px-3 py-2.5 text-right align-top font-bold font-mono">
                            {isOutside ? '-' : `₹${((medicine.unitPrice || 0) * qty).toFixed(2)}`}
                          </td>
                          <td className="px-3 py-2.5 text-center align-top">
                            {isOutside ? (
                              <span className="text-[10px] text-indigo-600">Purchased outside</span>
                            ) : isDispensed ? (
                              <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-[10px]">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Dispensed
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={!medicine.batch}
                                onClick={() => handleDispenseItem(index, medicine)}
                                className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold rounded-md inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Package className="w-3.5 h-3.5" /> Dispense
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {allPrescriptions.length === 0 && (
                      <tr><td colSpan={7} className="h-28 text-center text-slate-400 italic">No medicines prescribed for this visit.</td></tr>
                    )}
                  </tbody>
                </table>

                {/* OP Doctor-Ordered Injections & Procedures */}
                {allProcedureOrders.length > 0 && (
                  <div className="border-t border-slate-200 bg-slate-50/40">
                    <div className="px-3 py-2 border-b border-slate-200 flex items-center justify-between bg-slate-100/80">
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-bold uppercase text-slate-800">
                          OP Injections & Procedures ({allProcedureOrders.length})
                        </h4>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                          0% GST Exempt · SAC 9993
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-500">
                        {unbilledProcedures.length} unbilled · billed on same PHM receipt
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {allProcedureOrders.map((proc: any) => {
                        const isGiven = proc.status === 'GIVEN' || proc.nurseGiven;
                        const isAlreadyBilled = !isGiven && (proc.status === 'BILLED' || proc.billed);
                        const isChecked = activeSelectedProcIds.includes(proc.procedureId);

                        return (
                          <label
                            key={proc.procedureId}
                            className={`px-3 py-2.5 flex items-center justify-between gap-3 text-xs ${
                              isGiven || isAlreadyBilled
                                ? 'bg-slate-50/70 text-slate-500 cursor-default'
                                : isChecked
                                  ? 'bg-teal-50/40 hover:bg-teal-50/70 cursor-pointer'
                                  : 'bg-white hover:bg-slate-50 cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {!isGiven && !isAlreadyBilled ? (
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => onProcToggle(proc.procedureId)}
                                  className="w-4 h-4 accent-teal-600 cursor-pointer shrink-0"
                                />
                              ) : (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              )}
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 truncate">{proc.name}</div>
                                <div className="text-[10px] text-slate-500">
                                  Qty {proc.qty} × ₹{proc.unitPrice.toFixed(2)} · SAC 9993 · GST 0% (Exempt)
                                  {proc.notes ? ` · ${proc.notes}` : ''}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="font-mono font-bold text-slate-900">
                                ₹{proc.totalPrice.toFixed(2)}
                              </span>
                              {isGiven ? (
                                <span className="px-2 py-0.5 rounded bg-teal-100 text-teal-800 border border-teal-300 font-bold text-[10px]">
                                  GIVEN
                                </span>
                              ) : isAlreadyBilled ? (
                                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-[10px]">
                                  BILLED {proc.billInvoiceNo ? `(${proc.billInvoiceNo})` : ''}
                                </span>
                              ) : (
                                <span className={`px-2 py-0.5 rounded font-bold text-[10px] border ${
                                  isChecked
                                    ? 'bg-teal-50 text-teal-800 border-teal-300'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}>
                                  {isChecked ? 'INCLUDE ON BILL' : 'UNBILLED'}
                                </span>
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Billing footer */}
              <div className="shrink-0 border-t border-slate-200 bg-slate-50 px-3 py-2.5">
                {dispensedMeds.length === 0 && selectedProcedures.length === 0 ? (
                  <div className="h-14 flex items-center justify-center text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg">
                    Dispense at least one clinic medicine or select an unbilled injection/procedure to enable billing.
                  </div>
                ) : (
                  <div className="grid grid-cols-[auto_minmax(210px,1fr)_auto_auto] gap-3 items-end">
                    <div>
                      <div className="text-[9px] uppercase font-bold text-slate-500 mb-1">Items</div>
                      <div className="h-9 px-3 flex items-center rounded-lg border border-slate-200 bg-white font-bold text-slate-700">
                        {dispensedMeds.length + selectedProcedures.length}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase font-bold text-slate-500 mb-1">Payment</div>
                      <div className="grid grid-cols-[repeat(3,minmax(58px,1fr))_minmax(110px,1fr)] gap-2">
                        <button type="button" onClick={() => onPaymentMethodChange('cash')} className={`h-9 px-2 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${paymentMethod === 'cash' ? 'border-teal-600 bg-teal-50 text-teal-900' : 'border-slate-300 bg-white text-slate-700'}`}>
                          <Banknote className="w-4 h-4" /> Cash
                        </button>
                        <button type="button" onClick={() => onPaymentMethodChange('upi')} className={`h-9 px-2 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${paymentMethod === 'upi' ? 'border-teal-600 bg-teal-50 text-teal-900' : 'border-slate-300 bg-white text-slate-700'}`}>
                          <QrCode className="w-4 h-4" /> UPI
                        </button>
                        <button type="button" onClick={() => onPaymentMethodChange('card')} className={`h-9 px-2 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${paymentMethod === 'card' ? 'border-teal-600 bg-teal-50 text-teal-900' : 'border-slate-300 bg-white text-slate-700'}`}>
                          <CreditCard className="w-4 h-4" /> Card
                        </button>
                        {paymentMethod === 'upi' ? (
                          <input
                            value={upiRef}
                            onChange={(event: React.ChangeEvent<HTMLInputElement>) => onUpiRefChange(event.target.value)}
                            placeholder="UPI ref *"
                            className="h-9 px-2 border border-blue-300 rounded-lg text-xs bg-white"
                          />
                        ) : <div className="h-9" />}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] font-mono text-slate-500">
                        {dispensedMeds.length > 0 && (
                          <>Taxable ₹{dispenseGstSummary.taxableAmount.toFixed(2)} · GST (5% Inc.) ₹{dispenseGstSummary.gstAmount.toFixed(2)}</>
                        )}
                        {dispensedMeds.length > 0 && proceduresTotal > 0 && ' · '}
                        {proceduresTotal > 0 && (
                          <>0% Exempt Proc ₹{proceduresTotal.toFixed(2)}</>
                        )}
                      </div>
                      <div className="text-[9px] uppercase font-bold text-slate-500">Net Payable</div>
                      <div className="text-xl font-black font-mono text-teal-800">₹{billableTotal.toFixed(2)}</div>
                    </div>
                    <div className="flex items-end gap-2">
                      {dispensedMeds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const visitName = activeVisit?.tokenNumber || '';
                            showConfirm({
                              title: 'Cancel Pharmacy Bill?',
                              message: `Cancel dispensing for ${dispensedMeds.length} medicines and return the dispensed quantity to stock?`,
                              confirmLabel: 'Cancel Bill & Restore Stock',
                              isDestructive: true,
                              onConfirm: async () => {
                                await cancelPharmacyDispensing(activeVisit?.id || '');
                              },
                            });
                          }}
                          className="h-10 px-3 border border-rose-300 text-rose-700 bg-white hover:bg-rose-50 rounded-lg text-xs font-bold cursor-pointer"
                        >
                          Cancel Bill
                        </button>
                      )}
                      <button type="submit" className="h-10 px-4 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs">
                        <Printer className="w-4 h-4" /> Collect & Bill
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};