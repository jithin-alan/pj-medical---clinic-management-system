import React, { useState, useMemo } from 'react';
import { useClinic } from '../context/ClinicContext';
import {
  DoctorId,
  PaymentMethod,
  TokenVisit,
  Bill
} from '../types';
import { VisitHistoryModal } from '../components/VisitHistoryModal';
import { RegistrationTab } from './ReceptionScreen/components/RegistrationTab';
import { ProcedureBillingTab } from './ReceptionScreen/components/ProcedureBillingTab';
import { WalkInLabTab } from './ReceptionScreen/components/WalkInLabTab';
import { ReceiptTab } from './ReceptionScreen/components/ReceiptTab';

export const ReceptionScreen: React.FC = () => {
  const {
    doctors,
    patients,
    visits,
    shifts,
    bills,
    labTests,
    userName,
    registerPatient,
    updatePatientAllergies,
    createTokenVisit,
    billProcedures,
    billWalkInLabs,
    setActiveReceiptBill,
    showToast,
    voidBill,
    returnPharmacyItems,
    currentUser,
  } = useClinic();

  const doctorMap = useMemo(() => new Map(doctors.map((d) => [d.id, d])), [doctors]);
  const patientMap = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);
  const billsByPatient = useMemo(() => {
    const map = new Map<string, Bill[]>();
    bills.forEach((bill) => {
      if (!map.has(bill.patientId)) map.set(bill.patientId, []);
      map.get(bill.patientId)!.push(bill);
    });
    return map;
  }, [bills]);
  const billsByVisitMap = useMemo(() => {
    const map = new Map<string, Bill[]>();
    bills.forEach((b) => {
      const list = map.get(b.visitId) || [];
      list.push(b);
      map.set(b.visitId, list);
    });
    return map;
  }, [bills]);

  const activeShift = shifts.find(
    (s) => s.department === 'reception' && s.status === 'open'
  ) || shifts[0] || {
    id: 'temp-shift',
    department: 'reception',
    shiftType: 'Shift A',
    cashierName: userName,
    status: 'open',
    openedAt: new Date().toISOString(),
    openingCash: 2000,
  };

  const [activeTab, setActiveTab] = useState<'registration_token' | 'procedure_billing' | 'walk_in_lab' | 'tokens_list'>('registration_token');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<null | (typeof patients)[0]>(null);
  const [isRegisteringNew, setIsRegisteringNew] = useState(false);

  const [historyPatient, setHistoryPatient] = useState<null | (typeof patients)[0]>(null);
  const [billingAction, setBillingAction] = useState<{ billId: string; invoiceNo: string; type: 'cancel' | 'refund' } | null>(null);
  const [billingActionReason, setBillingActionReason] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    age: '',
    sex: 'Male' as 'Male' | 'Female' | 'Other',
    phone: '',
    allergies: '',
  });

  const [selectedDoctorId, setSelectedDoctorId] = useState<DoctorId>('doc-1');
  const [visitReason, setVisitReason] = useState('General medical checkup');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [upiRef, setUpiRef] = useState('');

  const [selectedProcVisitId, setSelectedProcVisitId] = useState<string | null>(null);
  const [walkInLabIds, setWalkInLabIds] = useState<string[]>([]);
  const [walkInName, setWalkInName] = useState('');
  const [walkInAge, setWalkInAge] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [walkInSex, setWalkInSex] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [walkInPaymentMethod, setWalkInPaymentMethod] = useState<PaymentMethod>('cash');
  const [walkInUpiRef, setWalkInUpiRef] = useState('');

  const [isEditingAllergies, setIsEditingAllergies] = useState(false);
  const [allergyInput, setAllergyInput] = useState('');

  const todayStr = new Date().toISOString().slice(0, 10);
  const followUpInfo = useMemo(() => {
    if (!selectedPatient?.followUpUntil) {
      return { isActive: false, until: null as string | null, daysLeft: 0, isExpired: false };
    }
    const until = new Date(`${selectedPatient.followUpUntil}T00:00:00Z`).getTime();
    const today = new Date(`${todayStr}T00:00:00Z`).getTime();
    const diffDays = Math.ceil((until - today) / (1000 * 60 * 60 * 24));
    return {
      isActive: diffDays >= 0,
      until: selectedPatient.followUpUntil,
      daysLeft: Math.max(0, diffDays),
      isExpired: diffDays < 0,
    };
  }, [selectedPatient?.followUpUntil, todayStr]);

  const selectedDoctorFee = doctorMap.get(selectedDoctorId)?.consultationFee || 300;
  const effectiveFee = followUpInfo.isActive ? 0 : selectedDoctorFee;
  const selectedVisitForProcBilling = useMemo(
    () => visits.find((v) => v.id === selectedProcVisitId) || null,
    [visits, selectedProcVisitId]
  );
  const [procPaymentMethod, setProcPaymentMethod] = useState<PaymentMethod>('cash');
  const [procDiscountAmount, setProcDiscountAmount] = useState('0');
  const [procDiscountReason, setProcDiscountReason] = useState('');
  const [procUpiRef, setProcUpiRef] = useState('');

  const procedurePendingVisits = useMemo(() => {
    return visits.filter(
      (v) => v.procedureOrders.some((p) => p.status === 'UNBILLED' || (!p.billed && p.status !== 'GIVEN')) || (v.labOrders || []).some((lab) => lab.status === 'UNBILLED' || !lab.billed)
    );
  }, [visits]);

  const procedureBilledOrDoneVisits = useMemo(() => {
    return visits.filter(
      (v) =>
        (v.procedureOrders.length > 0 && v.procedureOrders.some((p) => p.status === 'BILLED' || p.status === 'GIVEN')) ||
        ((v.labOrders || []).length > 0 && (v.labOrders || []).some((lab) => lab.status === 'BILLED' || lab.status === 'REPORTED'))
    );
  }, [visits]);

  const handleSelectRevisit = (patient: (typeof patients)[0]) => {
    setSelectedPatient(patient);
    setIsRegisteringNew(false);
    showToast('info', `Selected ${patient.name} (${patient.mrn}) for revisit token.`, 'Patient Selected');
  };

  const handleStartNewRegistration = (presetPhone?: string) => {
    setSelectedPatient(null);
    setIsRegisteringNew(true);
    setFormData((prev) => ({
      ...prev,
      phone: presetPhone || (searchQuery.startsWith('+91') ? searchQuery : searchQuery ? `+91 ${searchQuery}` : '+91 9'),
    }));
  };

  const handleCreateToken = async (e: React.FormEvent) => {
    e.preventDefault();

    let targetPatient = selectedPatient;

    if (isRegisteringNew || !targetPatient) {
      if (!formData.name.trim() || !formData.age || !formData.phone.trim()) {
        showToast('warning', 'Please fill patient full name, age, and phone number.');
        return;
      }

      const allergyList = formData.allergies
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean);

      const registered = await registerPatient({
        name: formData.name,
        age: parseInt(formData.age, 10),
        sex: formData.sex,
        phone: formData.phone.startsWith('+91') ? formData.phone : `+91 ${formData.phone}`,
        allergies: allergyList,
      });

      if (!registered) return;
      targetPatient = registered;
      setSelectedPatient(registered);
      setIsRegisteringNew(false);
    }

    if (!targetPatient) {
      showToast('warning', 'Please select or register a patient.');
      return;
    }

    if (paymentMethod === 'upi' && !upiRef.trim()) {
      showToast('warning', 'Please enter UPI Transaction Reference number.');
      return;
    }

    const result = await createTokenVisit({
      patientId: targetPatient.id,
      doctorId: selectedDoctorId,
      reason: visitReason || 'Consultation',
      paymentMethod,
      upiRef: paymentMethod === 'upi' ? upiRef : undefined,
    });

    if (result) {
      setSelectedPatient(null);
      setSearchQuery('');
      setVisitReason('General medical checkup');
      setUpiRef('');
      setFormData({ name: '', age: '', sex: 'Male', phone: '', allergies: '' });
    }
  };

  const handlePayProcedureBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVisitForProcBilling) return;

    if (procPaymentMethod === 'upi' && !procUpiRef.trim()) {
      showToast('warning', 'Please enter UPI Reference number for procedure bill.');
      return;
    }

    const currentVisitId = selectedVisitForProcBilling.id;
    const billingPatient = patients.find((patient) => patient.id === selectedVisitForProcBilling.patientId);
    const savedDiscount = currentUser.role === 'admin' && billingPatient?.discount?.remainingUses ? billingPatient.discount : undefined;
    const unbilledForDiscount = [
      ...selectedVisitForProcBilling.procedureOrders.filter((item) => item.status === 'UNBILLED' || (!item.billed && item.status !== 'GIVEN')),
      ...(selectedVisitForProcBilling.labOrders || []).filter((item) => item.status === 'UNBILLED' || !item.billed),
    ];
    const eligibleSubtotal = unbilledForDiscount.reduce((sum, item) => sum + item.totalPrice, 0);
    const grantedAmount = savedDiscount ? Math.min(eligibleSubtotal, savedDiscount.type === 'percentage' ? eligibleSubtotal * savedDiscount.value / 100 : savedDiscount.value) : 0;
    const success = await billProcedures(
      currentVisitId,
      procPaymentMethod,
      procPaymentMethod === 'upi' ? procUpiRef : undefined,
      savedDiscount ? grantedAmount : currentUser.role === 'admin' ? Math.max(0, Number(procDiscountAmount) || 0) : undefined,
      savedDiscount ? savedDiscount.reason : currentUser.role === 'admin' ? procDiscountReason.trim() : undefined
    );

    if (success) {
      setSelectedProcVisitId(currentVisitId);
      setProcUpiRef('');
      setProcDiscountAmount('0');
      setProcDiscountReason('');
    }
  };

  const handleWalkInLabBilling = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walkInLabIds.length) {
      showToast('warning', 'Select at least one laboratory test.');
      return;
    }
    if (!selectedPatient && (!walkInName.trim() || !walkInAge || !walkInPhone.trim())) {
      showToast('warning', 'Enter walk-in patient name, age, and phone, or select an existing patient.');
      return;
    }
    if (walkInPaymentMethod === 'upi' && !walkInUpiRef.trim()) {
      showToast('warning', 'Enter the UPI reference for the lab bill.');
      return;
    }
    const success = await billWalkInLabs({
      patientId: selectedPatient?.id,
      name: selectedPatient?.name || walkInName.trim(),
      age: selectedPatient?.age || Number(walkInAge),
      sex: selectedPatient?.sex || walkInSex,
      phone: selectedPatient?.phone || walkInPhone.trim(),
      labTestIds: walkInLabIds,
      paymentMethod: walkInPaymentMethod,
      upiRef: walkInPaymentMethod === 'upi' ? walkInUpiRef.trim() : undefined,
    });
    if (success) {
      setWalkInLabIds([]); setWalkInUpiRef(''); setWalkInName(''); setWalkInAge(''); setWalkInPhone('');
    }
  };

  const handleVoidBill = async (billId: string, reason: string) => {
    const tokenVisit = bills.find(b => b.id === billId)?.visitId;
    const visit = visits.find(v => v.id === tokenVisit);
    if (!visit) return false;
    return await voidBill(billId, reason);
  };

  const handleReturnPharmacyItems = async (params: { billId: string; items?: { itemIndex: number; qty: number }[]; amount?: number; fullRefund?: boolean; reason: string; refundMethod: 'cash' | 'upi' | 'card' }) => {
    return await returnPharmacyItems(params);
  };

  const handleSavePatientAllergies = async () => {
    if (!selectedPatient) return;
    const list = allergyInput
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean);
    const ok = await updatePatientAllergies(selectedPatient.id, list);
    if (ok) {
      setIsEditingAllergies(false);
      setSelectedPatient({ ...selectedPatient, allergies: list });
    }
  };

  // Search logic
  const [searchResults, setSearchResults] = useState({ isMrn: false, patients: [] as typeof patients });

  React.useEffect(() => {
    const q = searchQuery.trim();
    if (!q || q.length < 2) {
      setSearchResults({ isMrn: false, patients: [] });
      return;
    }

    const isMrnQuery = q.toUpperCase().startsWith('PJ-') || /^PJ/i.test(q);
    if (isMrnQuery) {
      const matches = patients.filter((p) => p.mrn.toUpperCase().includes(q.toUpperCase()));
      setSearchResults({ isMrn: true, patients: matches });
    } else {
      const cleanPhone = q.replace(/\D/g, '');
      if (cleanPhone.length < 3) {
        setSearchResults({ isMrn: false, patients: [] });
        return;
      }
      const matches = patients.filter((p) => {
        const pClean = p.phone.replace(/\D/g, '');
        return pClean.includes(cleanPhone) || cleanPhone.includes(pClean);
      });
      setSearchResults({ isMrn: false, patients: matches });
    }
  }, [searchQuery, patients]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <span>Reception & Cashier Counter</span>
            <span className="text-xs px-2.5 py-0.5 rounded-md bg-teal-50 text-teal-700 border border-teal-200 font-medium">
              {activeShift.shiftType}
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Cashier: <strong className="text-slate-700">{userName}</strong> · Shift Opening Float: ₹{activeShift.openingCash.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
          <button
            onClick={() => setActiveTab('registration_token')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              activeTab === 'registration_token'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            New Token & Registration
          </button>
          <button
            onClick={() => setActiveTab('procedure_billing')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors relative cursor-pointer ${
              activeTab === 'procedure_billing'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Procedure & Lab Billing</span>
            {procedurePendingVisits.length > 0 && (
              <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-white">
                {procedurePendingVisits.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('walk_in_lab')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${activeTab === 'walk_in_lab' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
          >Walk-in Lab Bill</button>
          <button
            onClick={() => setActiveTab('tokens_list')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              activeTab === 'tokens_list'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Today's Tokens ({visits.length})
          </button>
        </div>
      </div>

      {activeTab === 'registration_token' && (
        <RegistrationTab
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          searchResults={searchResults}
          selectedPatient={selectedPatient}
          setSelectedPatient={setSelectedPatient}
          isRegisteringNew={isRegisteringNew}
          setIsRegisteringNew={setIsRegisteringNew}
          formData={formData}
          setFormData={setFormData}
          selectedDoctorId={selectedDoctorId}
          setSelectedDoctorId={setSelectedDoctorId}
          visitReason={visitReason}
          setVisitReason={setVisitReason}
          paymentMethod={paymentMethod}
          setPaymentMethod={setPaymentMethod}
          upiRef={upiRef}
          setUpiRef={setUpiRef}
          effectiveFee={effectiveFee}
          selectedDoctorFee={selectedDoctorFee}
          followUpInfo={followUpInfo}
          doctorMap={doctorMap}
          patientMap={patientMap}
          patients={patients}
          handleSelectRevisit={handleSelectRevisit}
          handleStartNewRegistration={handleStartNewRegistration}
          handleCreateToken={handleCreateToken}
          showToast={showToast}
          isEditingAllergies={isEditingAllergies}
          setIsEditingAllergies={setIsEditingAllergies}
          allergyInput={allergyInput}
          setAllergyInput={setAllergyInput}
          handleSavePatientAllergies={handleSavePatientAllergies}
          setHistoryPatient={setHistoryPatient}
        />
      )}

      {activeTab === 'procedure_billing' && (
        <ProcedureBillingTab
          labTests={labTests}
          selectedDoctorId={selectedDoctorId}
          setSelectedDoctorId={setSelectedDoctorId}
          visitReason={visitReason}
          setVisitReason={setVisitReason}
          paymentMethod={paymentMethod}
          setPaymentMethod={setPaymentMethod}
          upiRef={upiRef}
          setUpiRef={setUpiRef}
          selectedProcVisitId={selectedProcVisitId}
          setSelectedProcVisitId={setSelectedProcVisitId}
          patients={patients}
          patientMap={patientMap}
          doctorMap={doctorMap}
          visits={visits}
          bills={bills}
          procedurePendingVisits={procedurePendingVisits}
          procedureBilledOrDoneVisits={procedureBilledOrDoneVisits}
          selectedVisitForProcBilling={selectedVisitForProcBilling}
          selectedPatient={selectedPatient}
          setSelectedPatient={setSelectedPatient}
          procPaymentMethod={procPaymentMethod}
          setProcPaymentMethod={setProcPaymentMethod}
          procDiscountAmount={procDiscountAmount}
          setProcDiscountAmount={setProcDiscountAmount}
          procDiscountReason={procDiscountReason}
          setProcDiscountReason={setProcDiscountReason}
          procUpiRef={procUpiRef}
          setProcUpiRef={setProcUpiRef}
          handlePayProcedureBill={handlePayProcedureBill}
          currentUser={currentUser}
          showToast={showToast}
        />
      )}

      {activeTab === 'walk_in_lab' && (
        <WalkInLabTab
          labTests={labTests}
          selectedPatient={selectedPatient}
          setSelectedPatient={setSelectedPatient}
          walkInName={walkInName}
          setWalkInName={setWalkInName}
          walkInAge={walkInAge}
          setWalkInAge={setWalkInAge}
          walkInPhone={walkInPhone}
          setWalkInPhone={setWalkInPhone}
          walkInSex={walkInSex}
          setWalkInSex={setWalkInSex}
          walkInLabIds={walkInLabIds}
          setWalkInLabIds={setWalkInLabIds}
          walkInPaymentMethod={walkInPaymentMethod}
          setWalkInPaymentMethod={setWalkInPaymentMethod}
          walkInUpiRef={walkInUpiRef}
          setWalkInUpiRef={setWalkInUpiRef}
          handleWalkInLabBilling={handleWalkInLabBilling}
          showToast={showToast}
        />
      )}

      {activeTab === 'tokens_list' && (
        <ReceiptTab
          visits={visits as TokenVisit[]}
          patientsMap={patientMap}
          bills={bills}
          doctorMap={doctorMap}
          activeShift={activeShift}
          historyPatient={historyPatient}
          setHistoryPatient={setHistoryPatient}
          billingAction={billingAction}
          setBillingAction={setBillingAction}
          billingActionReason={billingActionReason}
          setBillingActionReason={setBillingActionReason}
          voidBill={handleVoidBill}
          returnPharmacyItems={handleReturnPharmacyItems}
          showToast={showToast}
        />
      )}

      {historyPatient && (
        <VisitHistoryModal
          patient={historyPatient}
          visits={visits}
          doctors={doctors}
          bills={bills}
          onClose={() => setHistoryPatient(null)}
        />
      )}
    </div>
  );
};