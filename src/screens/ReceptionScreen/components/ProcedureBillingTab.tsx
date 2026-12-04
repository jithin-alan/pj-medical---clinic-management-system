import React from 'react';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';
import {
  DoctorId,
  PaymentMethod,
  Patient,
  TokenVisit,
  Bill,
  Role,
} from '../../../types';
import {
  Receipt,
  Banknote,
  QrCode,
  CreditCard,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

interface ProcedureBillingTabProps {
  visits: TokenVisit[];
  patients: Patient[];
  patientMap: Map<string, Patient>;
  labTests: { id: string; name: string; price: number; category: string; sample?: string }[];
  selectedDoctorId: DoctorId;
  setSelectedDoctorId: (id: DoctorId) => void;
  visitReason: string;
  setVisitReason: (r: string) => void;
  paymentMethod: PaymentMethod;
  setPaymentMethod: (m: PaymentMethod) => void;
  upiRef: string;
  setUpiRef: (r: string) => void;
  doctorMap: Map<DoctorId, { id: DoctorId; name: string; consultationFee: number; tokenPrefix: string; specialty: string }>;
  showToast: (type: 'success' | 'error' | 'warning' | 'info', message: string, title: string) => void;
  selectedProcVisitId: string | null;
  setSelectedProcVisitId: (id: string | null) => void;
  procPaymentMethod: PaymentMethod;
  setProcPaymentMethod: (m: PaymentMethod) => void;
  procDiscountAmount: string;
  setProcDiscountAmount: (a: string) => void;
  procDiscountReason: string;
  setProcDiscountReason: (r: string) => void;
  procUpiRef: string;
  setProcUpiRef: (r: string) => void;
  selectedVisitForProcBilling: TokenVisit | null;
  currentUser: { role: Role };
  bills: Bill[];
  procedurePendingVisits: TokenVisit[];
  procedureBilledOrDoneVisits: TokenVisit[];
  handlePayProcedureBill: (e: React.FormEvent) => void;
  selectedPatient: Patient | null;
  setSelectedPatient: (p: Patient | null) => void;
}

export const ProcedureBillingTab: React.FC<ProcedureBillingTabProps> = ({
  visits,
  patients,
  patientMap,
  labTests,
  selectedDoctorId,
  setSelectedDoctorId,
  visitReason,
  setVisitReason,
  paymentMethod,
  setPaymentMethod,
  upiRef,
  setUpiRef,
  doctorMap,
  showToast,
  selectedProcVisitId,
  setSelectedProcVisitId,
  procPaymentMethod,
  setProcPaymentMethod,
  procDiscountAmount,
  setProcDiscountAmount,
  procDiscountReason,
  setProcDiscountReason,
  procUpiRef,
  setProcUpiRef,
  selectedVisitForProcBilling,
  currentUser,
  bills,
  procedurePendingVisits,
  procedureBilledOrDoneVisits,
  handlePayProcedureBill,
  selectedPatient,
  setSelectedPatient,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: Procedure Visit List (5 cols) */}
      <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-5">
        {/* Pending Unbilled Section */}
        <div>
          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 uppercase flex items-center gap-2">
              <span>Pending Billing</span>
              <span className="px-2 py-0.5 text-xs rounded-full bg-amber-100 text-amber-800 font-mono">
                {procedurePendingVisits.length}
              </span>
            </h3>
            <span className="text-xs text-slate-500">Unbilled orders</span>
          </div>

          {procedurePendingVisits.length === 0 ? (
            <div className="py-6 text-center text-slate-500 text-xs italic">
              No patients awaiting unbilled procedure payments.
            </div>
          ) : (
            <div className="space-y-2 mt-2.5">
              {procedurePendingVisits.map((v) => {
                const pat = patientMap.get(v.patientId);
                const unbilled = v.procedureOrders.filter((p) => p.status === 'UNBILLED' || (!p.billed && p.status !== 'GIVEN')).length;
                const unbilledTotal = v.procedureOrders
                  .filter((p) => p.status === 'UNBILLED' || (!p.billed && p.status !== 'GIVEN'))
                  .reduce((sum, item) => sum + item.totalPrice, 0);

                return (
                  <div
                    key={v.id}
                    onClick={() => setSelectedProcVisitId(v.id)}
                    className={`p-3.5 rounded-lg border cursor-pointer transition-all ${
                      selectedVisitForProcBilling?.id === v.id
                        ? 'border-teal-600 bg-teal-50/50 ring-1 ring-teal-600'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-base text-slate-900">
                        {v.tokenNumber}
                      </span>
                      <span className="font-mono font-bold text-sm text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        Due: ₹{unbilledTotal}
                      </span>
                    </div>
                    <div className="font-semibold text-sm text-slate-800 mt-1">
                      {pat?.name} ({pat?.mrn})
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {unbilled} unbilled item(s) ordered by {doctorMap.get(v.doctorId)?.name}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Billed & In Treatment Live Tracker */}
        <div className="pt-3 border-t border-slate-200">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 uppercase flex items-center gap-2">
              <span>Billed / In Treatment</span>
              <span className="px-2 py-0.5 text-xs rounded-full bg-emerald-100 text-emerald-800 font-mono">
                {procedureBilledOrDoneVisits.length}
              </span>
            </h3>
            <span className="text-[11px] text-teal-700 font-medium">Live Status</span>
          </div>

          {procedureBilledOrDoneVisits.length === 0 ? (
            <div className="py-6 text-center text-slate-400 text-xs italic">
              No active billed procedure orders yet.
            </div>
          ) : (
            <div className="space-y-2 mt-2.5">
              {procedureBilledOrDoneVisits.map((v) => {
                const pat = patientMap.get(v.patientId);
                const allGiven = v.procedureOrders.every((p) => p.status === 'GIVEN' || p.nurseGiven);

                return (
                  <div
                    key={v.id}
                    onClick={() => setSelectedProcVisitId(v.id)}
                    className={`p-3 rounded-lg border cursor-pointer transition-all ${
                      selectedVisitForProcBilling?.id === v.id
                        ? 'border-teal-600 bg-teal-50/50 ring-1 ring-teal-600'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-sm text-slate-900">
                        {v.tokenNumber}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          allGiven
                            ? 'bg-teal-100 text-teal-800 border border-teal-300'
                            : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        }`}
                      >
                        {allGiven ? 'GIVEN (DONE)' : 'BILLED (IN TREATMENT)'}
                      </span>
                    </div>
                    <div className="font-medium text-xs text-slate-800 mt-1">
                      {pat?.name} ({pat?.mrn})
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Invoice: #{v.procedureBillId || 'Paid'} · {v.procedureOrders.length} order item(s)
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Billing Details (7 cols) */}
      <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
        <h3 className="text-sm font-bold text-slate-900 uppercase pb-3 border-b border-slate-200">
          Procedure Invoice & Order Status
        </h3>

        {selectedVisitForProcBilling ? (
          (() => {
            const pat = patientMap.get(selectedVisitForProcBilling.patientId);
            const unbilledItems = [
              ...selectedVisitForProcBilling.procedureOrders.filter(
                (p) => p.status === 'UNBILLED' || (!p.billed && p.status !== 'GIVEN')
              ),
              ...(selectedVisitForProcBilling.labOrders || []).filter(
                (lab) => lab.status === 'UNBILLED' || !lab.billed
              ),
            ];
            const subtotal = unbilledItems.reduce((sum, item) => sum + item.totalPrice, 0);
            const grantedDiscount = pat?.discount?.remainingUses ? pat.discount : undefined;
            const adminDiscount = grantedDiscount
              ? Math.min(subtotal, grantedDiscount.type === 'percentage' ? (subtotal * grantedDiscount.value) / 100 : grantedDiscount.value)
              : currentUser.role === 'admin'
              ? Math.min(subtotal, Math.max(0, Number(procDiscountAmount) || 0))
              : 0;
            const payableTotal = Math.max(0, subtotal - adminDiscount);
            const matchingBill = bills.find(
              (b) =>
                !['voided', 'cancelled'].includes(b.status) &&
                (b.type === 'procedure' || b.type === 'pharmacy') &&
                (b.invoiceNo === selectedVisitForProcBilling.procedureBillId || b.visitId === selectedVisitForProcBilling.id)
            );

            if (unbilledItems.length > 0) {
              return (
                <form onSubmit={handlePayProcedureBill} className="space-y-5 mt-4">
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs text-slate-500 uppercase font-bold">Patient Details</div>
                        <div className="text-base font-bold text-slate-900">{pat?.name}</div>
                        <div className="text-xs text-slate-600">
                          MRN: {pat?.mrn} · Token: {selectedVisitForProcBilling.tokenNumber}
                        </div>
                        {pat?.allergies && pat.allergies.length > 0 && (
                          <div className="text-xs text-rose-600 font-bold mt-1">
                            ⚠️ Allergies: {pat.allergies.join(', ')}
                          </div>
                        )}
                      </div>
                      <div className="text-right">
                        <span className="text-xs text-slate-500 block">{adminDiscount > 0 ? 'Patient pays' : 'Total Due'}</span>
                        <span className="text-2xl font-black font-mono text-teal-700">₹{payableTotal.toFixed(2)}</span>
                      </div>
                    </div>
                    {adminDiscount > 0 && (
                      <div className="mt-3 pt-3 border-t border-slate-200 text-sm space-y-1">
                        <div className="flex justify-between text-slate-600">
                          <span>Bill subtotal</span>
                          <span>₹{subtotal.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between font-semibold text-emerald-700">
                          <span>
                            Admin discount
                            {grantedDiscount
                              ? ` (${grantedDiscount.type === 'percentage' ? `${grantedDiscount.value}%` : 'fixed'})`
                              : ''}{' '}
                            -
                          </span>
                          <span>-₹{adminDiscount.toFixed(2)}</span>
                        </div>
                        {grantedDiscount && <p className="text-[11px] text-slate-500">Discount reason: {grantedDiscount.reason}</p>}
                        <div className="flex justify-between font-bold text-slate-900 pt-1">
                          <span>Net payable before payment</span>
                          <span>₹{payableTotal.toFixed(2)}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="text-xs font-bold text-slate-700 uppercase mb-2">
                      Doctor's Prescribed Procedure Items (Excludes Pharmacy Medicines)
                    </div>
                    <div className="border border-slate-200 rounded-lg overflow-hidden">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
                          <tr>
                            <th className="px-3 py-2">Item Description</th>
                            <th className="px-3 py-2 text-center">Qty</th>
                            <th className="px-3 py-2 text-right">Unit (₹)</th>
                            <th className="px-3 py-2 text-right">Total (₹)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {unbilledItems.map((item, i) => (
                            <tr key={i} className="hover:bg-slate-50">
                              <td className="px-3 py-2.5 font-medium text-slate-900">
                                <div className="flex items-center gap-2">
                                  <span>{item.name}</span>
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
                                    UNBILLED
                                  </span>
                                </div>
                                {item.notes && (
                                  <div className="text-[10px] text-slate-500 italic mt-0.5">
                                    Notes: {item.notes}
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-center font-mono">{item.qty}</td>
                              <td className="px-3 py-2.5 text-right font-mono">₹{item.unitPrice}</td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold">₹{item.totalPrice}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {(currentUser.role === 'admin' || grantedDiscount) && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg space-y-2">
                      <div className="text-xs font-bold text-amber-900 uppercase">Administrator Discount</div>
                      {grantedDiscount ? (
                        <p className="text-xs text-amber-900">
                          Saved patient discount: {grantedDiscount.type === 'percentage' ? `${grantedDiscount.value}%` : `₹${grantedDiscount.value}`}{' '}
                          · {grantedDiscount.reason} · Applied to this eligible invoice only.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="number"
                            min="0"
                            max={subtotal}
                            step="0.01"
                            value={procDiscountAmount}
                            onChange={(e) => setProcDiscountAmount(e.target.value)}
                            placeholder="Ad-hoc discount amount (₹)"
                            className="px-3 py-2 text-xs border border-amber-300 rounded-md"
                          />
                          <input
                            required={Number(procDiscountAmount) > 0}
                            value={procDiscountReason}
                            onChange={(e) => setProcDiscountReason(e.target.value)}
                            placeholder="Reason required for discount"
                            className="px-3 py-2 text-xs border border-amber-300 rounded-md"
                          />
                        </div>
                      )}
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-slate-600">Net payable</span>
                        <span className="text-teal-700">₹{payableTotal.toFixed(2)}</span>
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Procedure Payment Mode *</label>
                    <div className="grid grid-cols-3 gap-3">
                      <label
                        className={`flex items-center justify-center gap-2 p-2.5 border rounded-lg cursor-pointer ${
                          procPaymentMethod === 'cash'
                            ? 'border-teal-600 bg-teal-50/50 font-bold text-teal-900'
                            : 'border-slate-200 text-slate-700'
                        }`}
                      >
                        <input
                          type="radio"
                          name="procPayment"
                          value="cash"
                          checked={procPaymentMethod === 'cash'}
                          onChange={() => setProcPaymentMethod('cash')}
                          className="hidden"
                        />
                        <Banknote className="w-4 h-4 text-emerald-600" />
                        <span className="text-xs">Cash</span>
                      </label>
                      <label
                        className={`flex items-center justify-center gap-2 p-2.5 border rounded-lg cursor-pointer ${
                          procPaymentMethod === 'upi'
                            ? 'border-teal-600 bg-teal-50/50 font-bold text-teal-900'
                            : 'border-slate-200 text-slate-700'
                        }`}
                      >
                        <input
                          type="radio"
                          name="procPayment"
                          value="upi"
                          checked={procPaymentMethod === 'upi'}
                          onChange={() => setProcPaymentMethod('upi')}
                          className="hidden"
                        />
                        <QrCode className="w-4 h-4 text-blue-600" />
                        <span className="text-xs">UPI</span>
                      </label>
                      <label
                        className={`flex items-center justify-center gap-2 p-2.5 border rounded-lg cursor-pointer ${
                          procPaymentMethod === 'card'
                            ? 'border-teal-600 bg-teal-50/50 font-bold text-teal-900'
                            : 'border-slate-200 text-slate-700'
                        }`}
                      >
                        <input
                          type="radio"
                          name="procPayment"
                          value="card"
                          checked={procPaymentMethod === 'card'}
                          onChange={() => setProcPaymentMethod('card')}
                          className="hidden"
                        />
                        <CreditCard className="w-4 h-4 text-purple-600" />
                        <span className="text-xs">Card</span>
                      </label>
                    </div>

                    {procPaymentMethod === 'upi' && (
                      <div className="mt-2">
                        <input
                          type="text"
                          placeholder="UPI Reference No."
                          value={procUpiRef}
                          onChange={(e) => setProcUpiRef(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-mono bg-white border border-blue-300 rounded-md focus:border-blue-500 focus:outline-hidden"
                        />
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3.5 bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Receipt className="w-4 h-4" />
                    <span>Collect and Issue Bill · ₹{payableTotal.toFixed(2)}</span>
                  </button>
                </form>
              );
            }

            const paidTotal = selectedVisitForProcBilling.procedureOrders.reduce((sum, p) => sum + p.totalPrice, 0);

            return (
              <div className="space-y-5 mt-4">
                <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      <span className="font-bold text-emerald-950 text-sm">
                        Procedure & Lab Bill Settled at Reception
                      </span>
                    </div>
                    <p className="text-xs text-emerald-800 mt-1">
                      Invoice:{' '}
                      <strong className="font-mono">
                        {selectedVisitForProcBilling.procedureBillId || matchingBill?.invoiceNo || 'REC-PAID'}
                      </strong>{' '}
                      · Amount: <strong>₹{paidTotal}</strong>
                    </p>
                  </div>

                  {matchingBill && (
                    <button
                      type="button"
                      onClick={() => {}}
                      className="px-3 py-1.5 bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      <span>View Invoice #{matchingBill.invoiceNo}</span>
                    </button>
                  )}
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs">
                  <div>
                    <span className="text-slate-500 uppercase font-bold text-[10px] block">Patient</span>
                    <strong className="text-slate-900 text-sm">
                      {pat?.name}{' '}
                      <span className="text-slate-500 font-mono">({pat?.mrn})</span>
                    </strong>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-500 uppercase font-bold text-[10px] block">Token</span>
                    <span className="font-mono font-bold text-base text-slate-900">{selectedVisitForProcBilling.tokenNumber}</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                      Live Procedure & Lab Orders ({selectedVisitForProcBilling.procedureOrders.length})
                    </span>
                    <span className="text-[11px] font-mono text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200 flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse"></span>
                      <span>Live synced with Nurse Screen</span>
                    </span>
                  </div>

                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
                        <tr>
                          <th className="px-3 py-2.5">Procedure Order</th>
                          <th className="px-3 py-2.5 text-center">Qty</th>
                          <th className="px-3 py-2.5 text-right">Total</th>
                          <th className="px-3 py-2.5 text-center">Live Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedVisitForProcBilling.procedureOrders.map((item, idx) => {
                          const isGiven = item.status === 'GIVEN' || item.nurseGiven;
                          const isBilled = item.status === 'BILLED' || (!isGiven && item.billed);

                          return (
                            <tr key={idx} className="hover:bg-slate-50">
                              <td className="px-3 py-3">
                                <div className="font-bold text-slate-900">{item.name}</div>
                                {item.notes && (
                                  <div className="text-[11px] text-slate-500 italic mt-0.5">
                                    Note: {item.notes}
                                  </div>
                                )}
                                {isGiven && (
                                  <div className="text-[11px] text-teal-700 font-medium mt-1">
                                    ✓ Administered by {item.nurseName || 'Nurse'}
                                    {item.nurseGivenAt
                                      ? ` at ${new Date(item.nurseGivenAt).toLocaleTimeString('en-IN', {
                                          hour: '2-digit',
                                          minute: '2-digit',
                                        })}`
                                      : ''}
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-3 text-center font-mono">{item.qty}</td>
                              <td className="px-3 py-3 text-right font-mono font-bold">₹{item.totalPrice}</td>
                              <td className="px-3 py-3 text-center">
                                {isGiven ? (
                                  <span className="px-2.5 py-1 text-xs font-bold rounded-full bg-teal-100 text-teal-900 border border-teal-300 inline-flex items-center gap-1">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                                    <span>GIVEN</span>
                                  </span>
                                ) : isBilled ? (
                                  <span className="px-2.5 py-1 text-xs font-bold rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 inline-flex items-center gap-1">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>BILLED</span>
                                    {item.billInvoiceNo && (
                                      <span className="font-mono text-[10px]">({item.billInvoiceNo})</span>
                                    )}
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-1 text-xs font-bold rounded-full bg-amber-100 text-amber-900 border border-amber-300 inline-flex items-center gap-1">
                                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                                    <span>UNBILLED</span>
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 flex items-center justify-between">
                  <span>
                    Stage: <strong className="text-slate-800">{selectedVisitForProcBilling.status.replace(/_/g, ' ')}</strong>
                  </span>
                  <span className="text-slate-500">
                    {selectedVisitForProcBilling.procedureOrders.every((p) => p.status === 'GIVEN' || p.nurseGiven)
                      ? 'All procedures administered by nurse.'
                      : 'Patient currently in treatment room with nursing staff.'}
                  </span>
                </div>
              </div>
            );
          })()
        ) : (
          <div className="py-16 text-center text-xs text-slate-400 italic">
            Select a patient from the left column to prepare procedure invoice and collect payment.
          </div>
        )}
      </div>
    </div>
  );
};