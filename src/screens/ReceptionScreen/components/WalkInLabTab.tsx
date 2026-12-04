import React from 'react';
import { Patient, PaymentMethod } from '../../../types';

interface LabTest {
  id: string;
  name: string;
  price: number;
  category: string;
  sample?: string;
}

interface WalkInLabTabProps {
  labTests: LabTest[];
  selectedPatient: Patient | null;
  setSelectedPatient: (p: Patient | null) => void;
  walkInName: string;
  setWalkInName: (n: string) => void;
  walkInAge: string;
  setWalkInAge: (a: string) => void;
  walkInPhone: string;
  setWalkInPhone: (p: string) => void;
  walkInSex: 'Male' | 'Female' | 'Other';
  setWalkInSex: (s: 'Male' | 'Female' | 'Other') => void;
  walkInLabIds: string[];
  setWalkInLabIds: (ids: string[]) => void;
  walkInPaymentMethod: PaymentMethod;
  setWalkInPaymentMethod: (m: PaymentMethod) => void;
  walkInUpiRef: string;
  setWalkInUpiRef: (r: string) => void;
  handleWalkInLabBilling: (e: React.FormEvent) => void;
  showToast: (type: 'success' | 'error' | 'warning' | 'info', message: string, title: string) => void;
}

export const WalkInLabTab: React.FC<WalkInLabTabProps> = ({
  labTests,
  selectedPatient,
  setSelectedPatient,
  walkInName,
  setWalkInName,
  walkInAge,
  setWalkInAge,
  walkInPhone,
  setWalkInPhone,
  walkInSex,
  setWalkInSex,
  walkInLabIds,
  setWalkInLabIds,
  walkInPaymentMethod,
  setWalkInPaymentMethod,
  walkInUpiRef,
  setWalkInUpiRef,
  handleWalkInLabBilling,
  showToast,
}) => {
  return (
    <div className="space-y-6">
      {/* Patient Details */}
      <div>
        <h3 className="text-sm font-bold text-slate-700 mb-4">Patient Information</h3>

        {selectedPatient ? (
          <div className="bg-slate-50 rounded-lg p-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="text-slate-500">Name</span>
                <span className="font-medium text-slate-900">{selectedPatient.name}</span>
              </div>
              <div>
                <span className="text-slate-500">MRN</span>
                <span className="font-medium text-teal-700">{selectedPatient.mrn}</span>
              </div>
              <div>
                <span className="text-slate-500">Age</span>
                <span className="font-medium text-slate-900">{selectedPatient.age} yrs</span>
              </div>
              <div>
                <span className="text-slate-500">Sex</span>
                <span className="font-medium text-slate-900">{selectedPatient.sex}</span>
              </div>
            </div>
          </div>
        ) : (
          <form className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input
              type="text"
              placeholder="Patient Name"
              value={walkInName}
              onChange={(e) => setWalkInName(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg"
              required
            />
            <input
              type="number"
              placeholder="Age"
              value={walkInAge}
              onChange={(e) => setWalkInAge(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg"
              min="0"
              required
            />
            <select
              value={walkInSex}
              onChange={(e) => setWalkInSex(e.target.value as any)}
              className="px-3 py-2 border border-slate-300 rounded-lg"
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </form>
        )}
      </div>

      {/* Lab Test Selection */}
      <div>
        <label className="block text-sm font-bold text-slate-700 mb-2">
          Select Laboratory Tests ({walkInLabIds.length} selected)
        </label>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-60 overflow-y-auto p-4 border border-slate-200 rounded-lg">
          {[...labTests].slice(0, 12).map((test) => (
            <label key={test.id} className="flex items-start gap-2 p-2 border border-slate-200 rounded hover:bg-slate-50">
              <input
                type="checkbox"
                checked={walkInLabIds.includes(test.id)}
                onChange={(e) => {
                  const newIds = e.target.checked
                    ? [...walkInLabIds, test.id]
                    : walkInLabIds.filter(id => id !== test.id);
                  setWalkInLabIds(newIds);
                }}
                className="mt-0.5"
              />
              <div>
                <div className="font-medium text-slate-900">{test.name}</div>
                <div className="text-xs text-slate-500">
                  ₹{test.price.toLocaleString('en-IN')} • {test.category}
                  {test.sample && ` • Sample: ${test.sample}`}
                </div>
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* Payment */}
      <form onSubmit={handleWalkInLabBilling} className="border-t pt-6">
        <h3 className="text-sm font-bold text-slate-700 mb-4">Payment</h3>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Payment Method</label>
            <div className="flex gap-3">
              {[
                ['cash', 'Cash'] as const,
                ['upi', 'UPI'] as const,
                ['card', 'Card'] as const,
              ].map(([method, label]) => (
                <label key={method} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="walkin-payment"
                    checked={walkInPaymentMethod === method}
                    onChange={() => setWalkInPaymentMethod(method)}
                    className="text-teal-600"
                  />
                  <span className="text-sm">{label}</span>
                </label>
              ))}
            </div>

            {walkInPaymentMethod === 'upi' && (
              <input
                type="text"
                placeholder="UPI Transaction ID"
                value={walkInUpiRef}
                onChange={(e) => setWalkInUpiRef(e.target.value)}
                className="mt-2 w-full px-3 py-2 border border-slate-300 rounded-lg"
                required
              />
            )}
          </div>

          <button
            type="submit"
            disabled={walkInLabIds.length === 0}
            className="w-full bg-teal-600 hover:bg-teal-700 text-white py-2 rounded-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {selectedPatient ? 'Bill Walk-in Lab Tests' : 'Bill for New Patient'}
          </button>
        </div>
      </form>
    </div>
  );
};