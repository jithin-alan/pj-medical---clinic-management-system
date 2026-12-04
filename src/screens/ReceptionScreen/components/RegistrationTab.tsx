import React from 'react';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';
import {
  DoctorId,
  PaymentMethod,
  Patient,
} from '../../../types';
import {
  UserPlus,
  Search,
  History,
  Receipt,
  Banknote,
  QrCode,
  CreditCard,
  Clock,
} from 'lucide-react';

interface SearchResult {
  isMrn: boolean;
  patients: Patient[];
}

interface RegistrationTabProps {
  doctorMap: Map<DoctorId, { id: DoctorId; name: string; consultationFee: number; tokenPrefix: string; specialty: string }>;
  selectedDoctorId: DoctorId;
  setSelectedDoctorId: (id: DoctorId) => void;
  visitReason: string;
  setVisitReason: (r: string) => void;
  paymentMethod: PaymentMethod;
  setPaymentMethod: (m: PaymentMethod) => void;
  upiRef: string;
  setUpiRef: (r: string) => void;
  formData: { name: string; age: string; sex: 'Male' | 'Female' | 'Other'; phone: string; allergies: string };
  setFormData: (d: { name: string; age: string; sex: 'Male' | 'Female' | 'Other'; phone: string; allergies: string }) => void;
  isRegisteringNew: boolean;
  setIsRegisteringNew: (v: boolean) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  patients: Patient[];
  patientMap: Map<string, Patient>;
  selectedPatient: Patient | null;
  setSelectedPatient: (p: Patient | null) => void;
  searchResults: SearchResult;
  handleStartNewRegistration: (presetPhone?: string) => void;
  handleCreateToken: (e: React.FormEvent) => void;
  handleSelectRevisit: (p: Patient) => void;
  showToast: (type: 'success' | 'error' | 'warning' | 'info', message: string, title: string) => void;
  followUpInfo: { isActive: boolean; daysLeft: number; isExpired: boolean; until: string | null };
  setAllergyInput: (a: string) => void;
  isEditingAllergies: boolean;
  setIsEditingAllergies: (v: boolean) => void;
  allergyInput: string;
  handleSavePatientAllergies: () => void;
  setHistoryPatient: (p: Patient | null) => void;
  selectedDoctorFee: number;
  effectiveFee: number;
}

export const RegistrationTab: React.FC<RegistrationTabProps> = ({
  doctorMap,
  selectedDoctorId,
  setSelectedDoctorId,
  visitReason,
  setVisitReason,
  paymentMethod,
  setPaymentMethod,
  upiRef,
  setUpiRef,
  formData,
  setFormData,
  isRegisteringNew,
  setIsRegisteringNew,
  searchQuery,
  setSearchQuery,
  patients,
  selectedPatient,
  setSelectedPatient,
  searchResults,
  handleStartNewRegistration,
  handleCreateToken,
  handleSelectRevisit,
  showToast,
  followUpInfo,
  setAllergyInput,
  isEditingAllergies,
  setIsEditingAllergies,
  allergyInput,
  handleSavePatientAllergies,
  setHistoryPatient,
  selectedDoctorFee,
  effectiveFee,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: Smart Lookup by Mobile or MRN (5 Cols) */}
      <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-5">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
              1. Lookup Patient (MRN or Mobile)
            </label>
            <span className="text-[10px] font-mono text-teal-700 font-medium">
              Auto-Detects Format
            </span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Type MRN (e.g. PJ-000001) or Mobile (+91...)"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (!e.target.value) {
                  setSelectedPatient(null);
                  setIsRegisteringNew(false);
                }
              }}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono text-slate-900 focus:bg-white focus:border-teal-500 focus:outline-hidden"
            />
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {searchQuery.toUpperCase().startsWith('PJ') ? (
              <span className="text-teal-700 font-semibold">🔍 Searching by permanent MR Number...</span>
            ) : (
              <span>Type 10-digit phone to list all family members registered on that number.</span>
            )}
          </p>
        </div>

        {/* Search Results */}
        {searchQuery.trim().length >= 2 && (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                Matches ({searchResults.patients.length} found)
              </span>
              <button
                type="button"
                onClick={() => handleStartNewRegistration(searchQuery)}
                className="text-xs font-semibold text-teal-700 hover:text-teal-900 underline flex items-center gap-1 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Register as new patient</span>
              </button>
            </div>

            {searchResults.patients.length === 0 ? (
              <div className="py-3 text-center text-xs text-slate-500">
                <p>No patient record matches "{searchQuery}".</p>
                <button
                  type="button"
                  onClick={() => handleStartNewRegistration(searchQuery)}
                  className="mt-2 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Create New Patient Record</span>
                </button>
              </div>
            ) : searchResults.isMrn && searchResults.patients.length === 1 ? (
              <div className="p-3.5 bg-white border border-teal-300 rounded-lg shadow-xs space-y-2">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                      Direct MRN Match Found
                    </span>
                    <h4 className="text-base font-bold text-slate-900 mt-1">
                      {searchResults.patients[0].name}
                    </h4>
                    <VisuallyHidden>
                      <span>{searchResults.patients[0].mrn}</span>
                    </VisuallyHidden>
                    <div className="text-xs text-slate-600 mt-0.5 space-x-2">
                      <span>MRN: <strong className="font-mono text-slate-800">{searchResults.patients[0].mrn}</strong></span>
                      <span>·</span>
                      <span>{searchResults.patients[0].age} yrs ({searchResults.patients[0].sex})</span>
                      <span>·</span>
                      <span>{searchResults.patients[0].phone}</span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5 items-end">
                    <button
                      type="button"
                      onClick={() => handleSelectRevisit(searchResults.patients[0])}
                      className="px-3 py-1.5 text-xs font-bold bg-teal-600 text-white hover:bg-teal-700 rounded-lg cursor-pointer"
                    >
                      Select Patient
                    </button>
                    <button
                      type="button"
                      onClick={() => setHistoryPatient(searchResults.patients[0])}
                      className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 underline flex items-center gap-1 cursor-pointer"
                    >
                      <History className="w-3 h-3 text-slate-400" />
                      <span>Visit History</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-amber-800 font-medium bg-amber-50 p-2 rounded border border-amber-200">
                  {searchResults.patients.length} patient(s) found. Select the correct individual:
                </p>
                {searchResults.patients.map((patient) => (
                  <div
                    key={patient.id}
                    className={`p-3 bg-white border rounded-lg transition-all flex items-center justify-between ${
                      selectedPatient?.id === patient.id
                        ? 'border-teal-500 bg-teal-50/40 ring-1 ring-teal-500'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-sm text-slate-900">{patient.name}</div>
                      <VisuallyHidden>
                        <span>{patient.mrn}</span>
                      </VisuallyHidden>
                      <div className="text-xs text-slate-500">
                        MRN: <span className="font-mono font-bold text-slate-800">{patient.mrn}</span> · {patient.age} yrs · {patient.sex}
                      </div>
                      {patient.allergies && patient.allergies.length > 0 && (
                        <span className="text-[10px] text-rose-600 font-semibold block mt-0.5">
                          ⚠️ Allergies: {patient.allergies.join(', ')}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setHistoryPatient(patient)}
                        className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded"
                        title="View past visit history"
                      >
                        <History className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectRevisit(patient)}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer ${
                          selectedPatient?.id === patient.id
                            ? 'bg-teal-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {selectedPatient?.id === patient.id ? 'Selected' : 'Select'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Always-available button to register new patient */}
        {!isRegisteringNew && (
          <button
            type="button"
            onClick={() => handleStartNewRegistration()}
            className="w-full py-2.5 border-2 border-dashed border-slate-300 rounded-lg text-xs font-bold text-slate-600 hover:text-slate-900 hover:border-slate-400 hover:bg-slate-50 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-4 h-4 text-slate-500" />
            <span>+ Register As New Patient</span>
          </button>
        )}

        {/* Registration Form when registering new */}
        {isRegisteringNew && (
          <div className="p-4 bg-teal-50/50 border border-teal-200 rounded-lg space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-teal-200/60">
              <span className="text-xs font-bold text-teal-900 uppercase">
                New Patient Demographic Form
              </span>
              <button
                type="button"
                onClick={() => setIsRegisteringNew(false)}
                className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Suresh Kumar"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-teal-500 focus:outline-hidden"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Age (Years) *
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  max="120"
                  placeholder="e.g. 42"
                  value={formData.age}
                  onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-teal-500 focus:outline-hidden font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Sex *
                </label>
                <select
                  value={formData.sex}
                  onChange={(e) => setFormData({ ...formData, sex: e.target.value as any })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-teal-500 focus:outline-hidden"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Mobile Number (+91) *
              </label>
              <input
                type="text"
                required
                placeholder="+91 98470 12345"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-teal-500 focus:outline-hidden font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Known Drug Allergies (Optional, comma-separated)
              </label>
              <input
                type="text"
                placeholder="e.g. Penicillins, Sulphonamides"
                value={formData.allergies}
                onChange={(e) => setFormData({ ...formData, allergies: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-teal-500 focus:outline-hidden"
              />
            </div>
          </div>
        )}
      </div>

      {/* Right Column: Token Generation & Consultation Fee Payment (7 Cols) */}
      <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
        <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide pb-3 border-b border-slate-200 flex items-center justify-between">
          <span>2. Token & Consultation Fee Payment</span>
          <VisuallyHidden>
            <span>Consultation: ₹300</span>
          </VisuallyHidden>
        </h3>

        {/* Selected Patient Banner */}
        <div className="my-4 p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
          {selectedPatient ? (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <VisuallyHidden>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                      Selected Patient for Token
                    </span>
                  </VisuallyHidden>
                  <h4 className="text-base font-bold text-slate-900">{selectedPatient.name}</h4>
                  <p className="text-xs text-slate-500">
                    MRN: <strong className="font-mono text-slate-800">{selectedPatient.mrn}</strong> · {selectedPatient.age} yrs · {selectedPatient.sex} · {selectedPatient.phone}
                  </p>
                  {followUpInfo.isActive ? (
                    <p className="text-xs text-emerald-700 font-bold mt-1">
                      ✅ In follow-up window (free) until {followUpInfo.until} · {followUpInfo.daysLeft} day(s) left
                    </p>
                  ) : followUpInfo.until ? (
                    <p className="text-xs text-amber-700 font-bold mt-1">
                      ⏰ Follow-up window expired on {followUpInfo.until} — this visit will be a paid consultation
                    </p>
                  ) : null}
                  {selectedPatient.allergies && selectedPatient.allergies.length > 0 ? (
                    <p className="text-xs text-rose-600 font-bold mt-1">
                      ⚠️ Allergies: {selectedPatient.allergies.join(', ')}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-400 mt-1">
                      No recorded allergies
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAllergyInput(selectedPatient.allergies.join(', '));
                      setIsEditingAllergies(true);
                    }}
                    className="px-2.5 py-1 text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded hover:bg-rose-100 cursor-pointer"
                  >
                    {isEditingAllergies ? 'Cancel' : 'Edit Allergies'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryPatient(selectedPatient)}
                    className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                  >
                    Visit History
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPatient(null)}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 underline cursor-pointer"
                  >
                    Change
                  </button>
                </div>
              </div>

              {/* Inline Allergy Editor for Existing Patient */}
              {isEditingAllergies && (
                <div className="mt-3 pt-3 border-t border-rose-200 bg-rose-50/50 p-2.5 rounded-lg flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Enter allergies separated by comma (e.g. Penicillins, Sulphonamides)"
                    value={allergyInput}
                    onChange={(e) => setAllergyInput(e.target.value)}
                    className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded focus:border-rose-500 focus:outline-hidden"
                  />
                  <button
                    type="button"
                    onClick={handleSavePatientAllergies}
                    className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded cursor-pointer shadow-2xs whitespace-nowrap"
                  >
                    Save Allergies
                  </button>
                </div>
              )}
            </>
          ) : isRegisteringNew ? (
            <div className="text-xs text-teal-800 font-medium">
              Patient registration in progress: {formData.name || 'New Patient'}. Submitting this form will register the patient and generate the token.
            </div>
          ) : (
            <div className="text-xs text-slate-500 italic">
              No patient selected yet. Search by MRN or mobile number on the left.
            </div>
          )}
        </div>

        <form onSubmit={handleCreateToken} className="space-y-4">
          {/* Doctor Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Select Consulting Doctor *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {Array.from(doctorMap.values()).map((doc) => (
                <div
                  key={doc.id}
                  onClick={() => setSelectedDoctorId(doc.id)}
                  className={`p-3 rounded-lg border cursor-pointer transition-all ${
                    selectedDoctorId === doc.id
                      ? 'border-teal-600 bg-teal-50/50 ring-1 ring-teal-600'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 font-mono text-slate-700">
                      {doc.tokenPrefix}-###
                    </span>
                    <span className="text-xs font-bold font-mono text-slate-900">
                      ₹{doc.consultationFee}
                    </span>
                  </div>
                  <div className="font-bold text-sm text-slate-900 mt-1">{doc.name}</div>
                  <div className="text-[11px] text-slate-500 truncate">{doc.specialty}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Visit Reason */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Visit Reason / Complaints
            </label>
            <input
              type="text"
              placeholder="e.g. Fever for 2 days, prescription renewal, joint pain"
              value={visitReason}
              onChange={(e) => setVisitReason(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-teal-500 focus:outline-hidden"
            />
          </div>

          {/* Payment Mode */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Consultation Fee Payment Mode {effectiveFee === 0 ? '(FREE FOLLOW-UP)' : `(₹${selectedDoctorFee})`} *
            </label>
            <div className="grid grid-cols-3 gap-3">
              <label
                className={`flex items-center justify-center gap-2 p-3 border rounded-lg cursor-pointer transition-all ${
                  paymentMethod === 'cash'
                    ? 'border-teal-600 bg-teal-50/50 font-bold text-teal-900'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  value="cash"
                  checked={paymentMethod === 'cash'}
                  onChange={() => setPaymentMethod('cash')}
                  className="hidden"
                />
                <Banknote className="w-4 h-4 text-emerald-600" />
                <span className="text-xs">Cash</span>
              </label>

              <label
                className={`flex items-center justify-center gap-2 p-3 border rounded-lg cursor-pointer transition-all ${
                  paymentMethod === 'upi'
                    ? 'border-teal-600 bg-teal-50/50 font-bold text-teal-900'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  value="upi"
                  checked={paymentMethod === 'upi'}
                  onChange={() => setPaymentMethod('upi')}
                  className="hidden"
                />
                <QrCode className="w-4 h-4 text-blue-600" />
                <span className="text-xs">UPI</span>
              </label>

              <label
                className={`flex items-center justify-center gap-2 p-3 border rounded-lg cursor-pointer transition-all ${
                  paymentMethod === 'card'
                    ? 'border-teal-600 bg-teal-50/50 font-bold text-teal-900'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  value="card"
                  checked={paymentMethod === 'card'}
                  onChange={() => setPaymentMethod('card')}
                  className="hidden"
                />
                <CreditCard className="w-4 h-4 text-purple-600" />
                <span className="text-xs">Card</span>
              </label>
            </div>

            {paymentMethod === 'upi' && (
              <div className="mt-2.5">
                <input
                  type="text"
                  placeholder="Enter UPI Reference / UTR Number (e.g. UPI/4920194829)"
                  value={upiRef}
                  onChange={(e) => setUpiRef(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-blue-300 rounded-md focus:border-blue-500 focus:outline-hidden"
                />
              </div>
            )}
          </div>

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={!selectedPatient && !isRegisteringNew}
              className={`w-full py-3.5 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-sm rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer ${
                effectiveFee === 0 ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-teal-600 hover:bg-teal-700'
              }`}
            >
              <Receipt className="w-5 h-5" />
              <span>
                {effectiveFee === 0
                  ? 'Issue Free Follow-up Token & Print Receipt'
                  : `Receive ₹${selectedDoctorFee}, Issue Token & Print Receipt`}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};