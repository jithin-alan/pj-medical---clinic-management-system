import React, { useMemo } from 'react';
import { Bill } from '../types';
import { Printer, X, CheckCircle2 } from 'lucide-react';
import { useClinic } from '../context/ClinicContext';

interface ThermalReceiptModalProps {
  bill: Bill;
  onClose: () => void;
}

const roundCurrency = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

export const ThermalReceiptModal: React.FC<ThermalReceiptModalProps> = ({ bill, onClose }) => {
  const { visits, doctors, patients, settings, recordDocumentPrint } = useClinic();

  // Memoized lookup map for efficient O(1) doctor access
  const doctorMap = useMemo(() => new Map(doctors.map((d) => [d.id, d])), [doctors]);

  const relatedVisit = visits.find(
    (v) =>
      v.id === bill.visitId ||
      v.consultationReceiptNo === bill.invoiceNo ||
      v.procedureBillId === bill.invoiceNo ||
      v.pharmacyBillId === bill.invoiceNo
  );
  const relatedDoctor =
    (bill.doctorId ? doctorMap.get(bill.doctorId) : undefined) ||
    (relatedVisit ? doctorMap.get(relatedVisit.doctorId) : undefined);
  const relatedPatient = patients.find((p) => p.id === bill.patientId || p.mrn === bill.patientMrn);

  const isPharmacy = bill.type === 'pharmacy';
  const isRetail = Boolean(bill.isRetailPharmacy || bill.invoiceNo.startsWith('RPM-'));

  const pharmacyTotals = useMemo(() => {
    if (!isPharmacy) {
      return {
        taxableAmount: bill.total,
        exemptAmount: 0,
        cgstAmount: 0,
        sgstAmount: 0,
        totalGst: 0,
      };
    }
    if (
      typeof bill.taxableAmount === 'number' &&
      typeof bill.cgstAmount === 'number' &&
      typeof bill.sgstAmount === 'number'
    ) {
      return {
        taxableAmount: bill.taxableAmount,
        exemptAmount: bill.exemptAmount ?? 0,
        cgstAmount: bill.cgstAmount,
        sgstAmount: bill.sgstAmount,
        totalGst: roundCurrency(bill.cgstAmount + bill.sgstAmount),
      };
    }
    let taxableSum = 0;
    let exemptSum = 0;
    let cgstSum = 0;
    let sgstSum = 0;
    for (const item of bill.items) {
      const isProc =
        item.itemType === 'procedure' ||
        Boolean(item.procedureId) ||
        Boolean(item.isGstExempt) ||
        item.name.startsWith('[Procedure] ');
      const lineGross = roundCurrency(item.total);
      if (isProc || item.gstRate === 0) {
        exemptSum += lineGross;
        continue;
      }
      const rate = item.gstRate ?? 5;
      const lineTaxable =
        typeof item.taxableAmount === 'number'
          ? item.taxableAmount
          : rate > 0
            ? roundCurrency(lineGross / (1 + rate / 100))
            : lineGross;
      const lineGst =
        typeof item.gstAmount === 'number'
          ? item.gstAmount
          : roundCurrency(lineGross - lineTaxable);
      const lineCgst = typeof item.cgstAmount === 'number' ? item.cgstAmount : roundCurrency(lineGst / 2);
      const lineSgst = typeof item.sgstAmount === 'number' ? item.sgstAmount : roundCurrency(lineGst - lineCgst);
      taxableSum += lineTaxable;
      cgstSum += lineCgst;
      sgstSum += lineSgst;
    }
    return {
      taxableAmount: roundCurrency(taxableSum),
      exemptAmount: roundCurrency(exemptSum),
      cgstAmount: roundCurrency(cgstSum),
      sgstAmount: roundCurrency(sgstSum),
      totalGst: roundCurrency(cgstSum + sgstSum),
    };
  }, [bill, isPharmacy]);

  const handlePrint = async () => {
    await recordDocumentPrint('receipt', bill.id);
    window.print();
  };

  const formattedDate = new Date(bill.timestamp).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const formattedTime = new Date(bill.timestamp).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const displayAge = bill.patientAge ?? relatedPatient?.age;
  const displaySex = bill.patientSex ?? relatedPatient?.sex;
  const displayDoctorName = bill.doctorName || relatedDoctor?.name;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Top Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-slate-50">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <span className="font-semibold text-slate-800 text-sm">Payment Recorded & Receipt Ready</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 80mm Receipt Preview Container */}
        <div className="p-6 bg-slate-100 flex flex-col items-center">
          <p className="text-xs font-medium text-slate-500 mb-3 tracking-wide">
            80mm THERMAL RECEIPT PREVIEW
          </p>

          <div
            id="thermal-receipt-print-area"
            className="bg-white border border-slate-300 shadow-sm p-4 text-slate-900 w-[78mm] text-[11px] leading-tight font-mono select-none"
            style={{ minHeight: '110mm' }}
          >
            {/* Clinic logo and details */}
            <div className="text-center pb-2 border-b border-dashed border-slate-400">
              <img src="/clinic-logo.jpg" alt="PJ Medical Center logo" className="w-16 h-16 object-contain mx-auto mb-1" />
              <h2 className="font-bold text-sm tracking-wider uppercase text-slate-950">
                {settings.clinicName}
              </h2>
              <p className="text-[10px] text-slate-600">{settings.address}</p>
              <p className="text-[10px] text-slate-600">Ph: {settings.phone}</p>
              {isPharmacy ? (
                <div className="mt-1 space-y-0.5 text-[9px] text-slate-800">
                  <div><span className="font-semibold">GSTIN:</span> {settings.pharmacyGstin || '32AAACP0000A1Z5 [Placeholder]'}</div>
                  <div><span className="font-semibold">DL No:</span> {settings.drugLicenseNo || 'RLF20KL2026000000 [Placeholder]'}</div>
                  <div className="pt-1 font-bold text-[11px] tracking-wide uppercase text-slate-950">
                    {isRetail ? 'PHARMACY BILL - RETAIL' : 'PHARMACY BILL - OP'}
                  </div>
                </div>
              ) : (
                <p className="text-[10px] text-slate-600">Reg: {settings.regNumber}</p>
              )}
            </div>

            {/* Bill Details */}
            <div className="py-2 border-b border-dashed border-slate-400 space-y-1">
              <div className="flex justify-between font-bold text-xs">
                <span>INVOICE #{bill.invoiceNo}</span>
                <span className="uppercase">{bill.status}</span>
              </div>
              <div className="flex justify-between text-[10px] text-slate-700">
                <span>Date: {formattedDate}</span>
                <span>Time: {formattedTime}</span>
              </div>
              <div className="flex justify-between text-[10px] text-slate-700">
                <span>Shift: {bill.shift}</span>
                <span>Cashier: {bill.cashierName}</span>
              </div>
            </div>

            {/* Token Callout if Reception Token / Consultation */}
            {!isPharmacy && relatedVisit?.tokenNumber && (
              <div className="my-2 py-1.5 px-2 bg-slate-100 border border-slate-300 text-center rounded-sm">
                <div className="text-[10px] font-semibold text-slate-600 uppercase">TOKEN NUMBER</div>
                <div className="text-xl font-bold tracking-widest text-slate-950">
                  {relatedVisit.tokenNumber}
                </div>
                {relatedVisit.assignedRoom && (
                  <div className="text-[10px] text-slate-700 font-medium">
                    Assigned: {relatedVisit.assignedRoom}
                  </div>
                )}
              </div>
            )}

            {/* Patient Info */}
            <div className="py-1.5 border-b border-dashed border-slate-400 space-y-0.5 text-[10px]">
              <div className="flex justify-between gap-2">
                <span><span className="font-semibold">MRN:</span> {bill.patientMrn}</span>
                {(displayAge !== undefined || displaySex) && (
                  <span>
                    <span className="font-semibold">Age/Sex:</span>{' '}
                    {displayAge ? `${displayAge}Y` : '-'}
                    {displaySex ? `, ${displaySex}` : ''}
                  </span>
                )}
              </div>
              <div><span className="font-semibold">Name:</span> {bill.patientName}</div>
              {relatedVisit?.tokenNumber && isPharmacy && (
                <div><span className="font-semibold">Token:</span> {relatedVisit.tokenNumber}</div>
              )}
              {(bill.type === 'consultation' || (isPharmacy && !isRetail)) && displayDoctorName && (
                <div>
                  <span className="font-semibold">Doctor:</span>{' '}
                  {displayDoctorName}
                  {bill.type === 'consultation' && relatedDoctor?.specialty ? ` (${relatedDoctor.specialty})` : ''}
                </div>
              )}
            </div>

            {/* Items Table */}
            {isPharmacy ? (
              <div className="py-2 border-b border-dashed border-slate-400">
                <div className="grid grid-cols-[18px_1fr_26px_42px_48px] gap-1 font-bold pb-1 text-[9.5px] border-b border-slate-300">
                  <span>Sl</span>
                  <span>ITEM</span>
                  <span className="text-center">Qty</span>
                  <span className="text-right">Rate</span>
                  <span className="text-right">Amt</span>
                </div>
                <div className="divide-y divide-slate-100 pt-1 space-y-1.5">
                  {bill.items.map((item, i) => {
                    const isProcItem =
                      item.itemType === 'procedure' ||
                      Boolean(item.procedureId) ||
                      Boolean(item.isGstExempt) ||
                      item.name.startsWith('[Procedure] ');
                    const rate = isProcItem ? 0 : (item.gstRate ?? 5);
                    const lineGross = roundCurrency(item.total);
                    const lineTaxable = isProcItem
                      ? 0
                      : typeof item.taxableAmount === 'number'
                        ? item.taxableAmount
                        : rate > 0
                          ? roundCurrency(lineGross / (1 + rate / 100))
                          : lineGross;
                    const lineGst = isProcItem
                      ? 0
                      : typeof item.gstAmount === 'number'
                        ? item.gstAmount
                        : roundCurrency(lineGross - lineTaxable);
                    const displayName = isProcItem ? item.name.replace(/^\[Procedure\]\s*/, '') : item.name;
                    return (
                      <div key={i} className="pt-1 text-[9.5px]">
                        <div className="grid grid-cols-[18px_1fr_26px_42px_48px] gap-1 items-start">
                          <span className="text-slate-600">{i + 1}</span>
                          <span className="font-sans font-semibold text-[10.5px] leading-tight text-slate-950">
                            {displayName}
                          </span>
                          <span className="text-center">{item.qty}</span>
                          <span className="text-right">{item.unitPrice.toFixed(2)}</span>
                          <span className="text-right font-semibold">{item.total.toFixed(2)}</span>
                        </div>
                        {isProcItem ? (
                          <div className="pl-5 text-[8.5px] text-slate-700 space-y-0.5 mt-0.5">
                            <div>
                              OP Service / Procedure · SAC: <span className="font-semibold">{item.sacCode || '9993'}</span>
                            </div>
                            <div>
                              GST: <span className="font-semibold">0% (Healthcare Exempt)</span>
                            </div>
                          </div>
                        ) : (
                          <div className="pl-5 text-[8.5px] text-slate-700 space-y-0.5 mt-0.5">
                            <div>
                              Batch: <span className="font-semibold">{item.batchNumber || 'FEFO'}</span>
                              {' · '}Exp: <span className="font-semibold">{item.expiryDate || 'Check Strip'}</span>
                            </div>
                            <div>
                              HSN: {item.hsnCode || '30049099'} · Tax: {lineTaxable.toFixed(2)}@{rate}% = {lineGst.toFixed(2)}
                            </div>
                            {(item.dose || item.duration) && (
                              <div className="text-slate-600">
                                {item.dose && <>Dose: {item.dose}</>}
                                {item.dose && item.duration && ' · '}
                                {item.duration && <>Dur: {item.duration}</>}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="py-2 border-b border-dashed border-slate-400">
                <div className="flex justify-between font-bold pb-1 text-[10px] border-b border-slate-300">
                  <span className="w-1/2">ITEM / SERVICE</span>
                  <span className="w-1/6 text-center">QTY</span>
                  <span className="w-1/3 text-right">TOTAL (₹)</span>
                </div>
                <div className="divide-y divide-slate-100 pt-1 space-y-1">
                  {bill.items.map((item, i) => (
                    <div key={i} className="flex justify-between text-[10px] pt-1">
                      <span className="w-1/2 font-sans text-[11px] leading-tight">
                        <span className="block">{item.name}</span>
                        {(item.dose || item.duration) && (
                          <span className="block text-[9px] text-slate-600">
                            {item.dose && <>Dose: {item.dose}</>}
                            {item.dose && item.duration && ' · '}
                            {item.duration && <>Duration: {item.duration}</>}
                          </span>
                        )}
                      </span>
                      <span className="w-1/6 text-center">{item.qty}</span>
                      <span className="w-1/3 text-right font-mono">₹{item.total.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Total Section */}
            <div className="pt-2 pb-2 border-b border-dashed border-slate-400 space-y-1">
              {isPharmacy ? (
                <>
                  <div className="flex justify-between text-[10px]">
                    <span>Gross Amount:</span>
                    <span>₹{bill.subtotal.toFixed(2)}</span>
                  </div>
                  {pharmacyTotals.taxableAmount > 0 && (
                    <div className="flex justify-between text-[10px] text-slate-700">
                      <span>Taxable Value (Meds 5%):</span>
                      <span>₹{pharmacyTotals.taxableAmount.toFixed(2)}</span>
                    </div>
                  )}
                  {pharmacyTotals.exemptAmount > 0 && (
                    <div className="flex justify-between text-[10px] text-slate-700">
                      <span>Exempt Services (SAC 9993, 0%):</span>
                      <span>₹{pharmacyTotals.exemptAmount.toFixed(2)}</span>
                    </div>
                  )}
                  {pharmacyTotals.totalGst > 0 && (
                    <>
                      <div className="flex justify-between text-[10px] text-slate-700">
                        <span>CGST (2.5%):</span>
                        <span>₹{pharmacyTotals.cgstAmount.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-700">
                        <span>SGST (2.5%):</span>
                        <span>₹{pharmacyTotals.sgstAmount.toFixed(2)}</span>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between text-xs font-bold pt-1 border-t border-slate-300">
                    <span>NET AMOUNT PAID:</span>
                    <span>₹{bill.total.toFixed(2)}</span>
                  </div>
                  {pharmacyTotals.totalGst > 0 && (
                    <div className="text-[9px] font-semibold text-slate-800 pt-0.5">
                      (GST SGST+CGST: ₹{pharmacyTotals.sgstAmount.toFixed(2)} + ₹{pharmacyTotals.cgstAmount.toFixed(2)} = ₹{pharmacyTotals.totalGst.toFixed(2)} Incl.)
                    </div>
                  )}
                  <div className="flex justify-between text-[10px] text-slate-700 pt-0.5">
                    <span>Payment Mode:</span>
                    <span className="uppercase font-semibold">
                      {bill.paymentMethod} {bill.upiRef ? `(${bill.upiRef})` : ''}
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex justify-between text-[10px]">
                    <span>Subtotal:</span>
                    <span>₹{bill.subtotal.toFixed(2)}</span>
                  </div>
                  {(bill.discountAmount || 0) > 0 && (
                    <div className="flex justify-between text-[10px] text-slate-700">
                      <span>Discount:</span>
                      <span>-₹{(bill.discountAmount || 0).toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[10px]">
                    <span>GST (Healthcare Exempt):</span>
                    <span>₹0.00</span>
                  </div>
                  <div className="text-[9px] text-slate-500 italic pb-0.5">
                    Clinical outpatient services are GST-exempt.
                  </div>
                  <div className="flex justify-between text-xs font-bold pt-1 border-t border-slate-300">
                    <span>NET TOTAL PAID:</span>
                    <span>₹{bill.total.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-700 pt-0.5">
                    <span>Payment Mode:</span>
                    <span className="uppercase font-semibold">
                      {bill.paymentMethod} {bill.upiRef ? `(${bill.upiRef})` : ''}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Footer */}
            {isPharmacy ? (
              <div className="pt-3 text-[9px] text-slate-700 space-y-1">
                <div className="flex justify-between items-end pt-1">
                  <span>Counter: Pharmacy</span>
                  <span>Sig. Pharmacist ............</span>
                </div>
                <p className="text-center font-semibold pt-1">Thank you for visiting {settings.clinicName}.</p>
                <p className="text-center italic text-[8px]">Demo Prototype System · Placeholder Tax Credentials</p>
              </div>
            ) : (
              <div className="pt-3 text-center text-[9px] text-slate-600 space-y-0.5">
                <p className="font-semibold">Thank you for visiting {settings.clinicName}.</p>
                <p>Please wait for your token to be called on the TV screen.</p>
                <p className="italic text-[8px] pt-1">Demo Prototype System · Not for legal taxation</p>
              </div>
            )}
          </div>
        </div>

        {/* Modal Action Footer */}
        <div className="p-4 bg-white border-t border-slate-100 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500">Press Print or Close</span>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              Close
            </button>
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg shadow-sm transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>{(bill.printCount || 0) > 0 ? 'Reprint 80mm Receipt' : 'Print 80mm Receipt'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
