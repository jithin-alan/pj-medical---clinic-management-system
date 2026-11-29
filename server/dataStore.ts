import { Response } from 'express';
import {
  Doctor,
  Room,
  DrugItem,
  DrugBatch,
  ProcedureCatalogueItem,
  LabTestCatalogueItem,
  ClinicalTemplate,
  Patient,
  TokenVisit,
  Bill,
  ShiftRecord,
  AuditLog,
  ClinicSettings,
  DoctorId,
  PaymentMethod,
  ShiftType,
  CaseSheet,
  PrescribedMedicine,
  PrescribedProcedure,
  PatientStage,
  PatientLedgerEntry,
  PaymentLedgerEntry,
  StaffAccount,
  PediatricDosingRule,
  BrandGenericMasterEntry,
  SafetyWarning,
  SafetyEvaluationResult,
} from './types';
import {
  INITIAL_PEDIATRIC_DOSE_RULES,
  INITIAL_BRAND_GENERIC_MASTER,
} from './initialData';
import {
  INITIAL_SETTINGS,
  INITIAL_DOCTORS,
  INITIAL_ROOMS,
  INITIAL_DRUGS,
  INITIAL_BATCHES,
  INITIAL_PROCEDURES,
  INITIAL_LAB_TESTS,
  INITIAL_TEMPLATES,
  INITIAL_PATIENTS,
  INITIAL_SHIFTS,
  INITIAL_VISITS,
  INITIAL_BILLS,
  INITIAL_AUDIT_LOGS,
  INITIAL_STAFF_ACCOUNTS,
} from './initialData';

// Simulated current clinic date
export const CURRENT_DATE = '2026-10-25';

class ClinicDataStore {
  public settings: ClinicSettings = { ...INITIAL_SETTINGS };
  public staffAccounts: StaffAccount[] = structuredClone(INITIAL_STAFF_ACCOUNTS);
  public doctors: Doctor[] = structuredClone(INITIAL_DOCTORS);
  public rooms: Room[] = structuredClone(INITIAL_ROOMS);
  public drugs: DrugItem[] = structuredClone(INITIAL_DRUGS);
  public batches: DrugBatch[] = structuredClone(INITIAL_BATCHES).map((batch: DrugBatch) => ({
    ...batch,
    status: batch.status || (batch.quantity > 0 ? 'active' : 'depleted'),
  }));
  public procedures: ProcedureCatalogueItem[] = structuredClone(INITIAL_PROCEDURES);
  public labTests: LabTestCatalogueItem[] = structuredClone(INITIAL_LAB_TESTS);
  public templates: ClinicalTemplate[] = structuredClone(INITIAL_TEMPLATES);
  public patients: Patient[] = structuredClone(INITIAL_PATIENTS);
  public shifts: ShiftRecord[] = structuredClone(INITIAL_SHIFTS);
  public visits: TokenVisit[] = structuredClone(INITIAL_VISITS);
  public bills: Bill[] = structuredClone(INITIAL_BILLS);
  public patientLedger: PatientLedgerEntry[] = [];
  public paymentLedger: PaymentLedgerEntry[] = [];
  public auditLogs: AuditLog[] = structuredClone(INITIAL_AUDIT_LOGS);
  public pediatricDosingRules: PediatricDosingRule[] = structuredClone(INITIAL_PEDIATRIC_DOSE_RULES);
  public brandGenericMaster: BrandGenericMasterEntry[] = structuredClone(INITIAL_BRAND_GENERIC_MASTER);

  constructor() {
    const seen = new Set<string>();
    for (const bill of this.bills) {
      if (seen.has(bill.invoiceNo)) throw new Error(`Duplicate initial invoice number: ${bill.invoiceNo}`);
      seen.add(bill.invoiceNo);
      Object.defineProperty(bill, 'invoiceNo', {
        value: bill.invoiceNo,
        enumerable: true,
        configurable: false,
        writable: false,
      });
    }
    this.rebuildLedgers();
  }

  private readonly documentCounters = new Map<string, number>();

  private getFinancialYear(timestamp = new Date().toISOString()) {
    const date = new Date(timestamp);
    const year = date.getFullYear();
    const startYear = date.getMonth() >= 3 ? year : year - 1;
    return `${startYear}-${String(startYear + 1).slice(-2)}`;
  }

  public rebuildLedgers(additionalBill?: Bill) {
    this.patientLedger = [];
    this.paymentLedger = [];
    const runningBalances = new Map<string, number>();
    const sourceBills = additionalBill ? [additionalBill, ...this.bills] : this.bills;
    const orderedBills = [...sourceBills].sort((a, b) => a.timestamp.localeCompare(b.timestamp));

    for (const bill of orderedBills) {
      const balance = runningBalances.get(bill.patientId) || 0;
      const isVoid = bill.status === 'voided' || bill.status === 'cancelled';
      if (!isVoid) {
        const chargeBalance = balance + bill.total;
        this.patientLedger.push({
          id: `pl-${bill.id}-charge`, patientId: bill.patientId, patientMrn: bill.patientMrn,
          visitId: bill.visitId, invoiceId: bill.id, invoiceNo: bill.invoiceNo,
          type: 'charge', description: `${bill.type} invoice`, debit: bill.total, credit: 0,
          runningBalance: chargeBalance, timestamp: bill.timestamp,
        });
        runningBalances.set(bill.patientId, chargeBalance);
      }

      const paid = bill.amountPaid ?? (isVoid ? 0 : bill.total);
      if (paid > 0) {
        const paymentBalance = (runningBalances.get(bill.patientId) || 0) - paid;
        this.patientLedger.push({
          id: `pl-${bill.id}-payment`, patientId: bill.patientId, patientMrn: bill.patientMrn,
          visitId: bill.visitId, invoiceId: bill.id, invoiceNo: bill.invoiceNo,
          type: 'payment', description: `Payment received for ${bill.invoiceNo}`, debit: 0, credit: paid,
          runningBalance: paymentBalance, timestamp: bill.timestamp, reference: bill.upiRef,
        });
        this.paymentLedger.push({
          id: `pay-${bill.id}`, invoiceId: bill.id, invoiceNo: bill.invoiceNo,
          patientId: bill.patientId, patientMrn: bill.patientMrn, visitId: bill.visitId,
          type: 'payment', method: bill.paymentMethod, amount: paid,
          transactionReference: bill.upiRef, status: 'completed', shift: bill.shift,
          cashierName: bill.cashierName, timestamp: bill.timestamp,
        });
        runningBalances.set(bill.patientId, paymentBalance);
      }

      for (const refund of bill.refunds?.filter((r) => r.status === 'completed') || []) {
        const refundTimestamp = refund.approvedAt || refund.createdAt;
        const refundBalance = (runningBalances.get(bill.patientId) || 0) + refund.amount;
        this.patientLedger.push({
          id: `pl-${refund.id}-refund`, patientId: bill.patientId, patientMrn: bill.patientMrn,
          visitId: bill.visitId, invoiceId: bill.id, invoiceNo: bill.invoiceNo,
          type: 'refund', description: `Refund ${refund.refundNo} for ${bill.invoiceNo}`, debit: refund.amount, credit: 0,
          runningBalance: refundBalance, timestamp: refundTimestamp, reference: refund.id,
        });
        this.paymentLedger.push({
          id: `pay-${refund.id}`, invoiceId: bill.id, invoiceNo: bill.invoiceNo,
          patientId: bill.patientId, patientMrn: bill.patientMrn, visitId: bill.visitId,
          type: 'refund', method: refund.method, amount: refund.amount, status: 'completed',
          shift: bill.shift, cashierName: refund.approvedByName || refund.createdByName, timestamp: refundTimestamp,
        });
        runningBalances.set(bill.patientId, refundBalance);
      }

      if (isVoid) {
        const voidBalance = (runningBalances.get(bill.patientId) || 0) - bill.total;
        this.patientLedger.push({
          id: `pl-${bill.id}-void`, patientId: bill.patientId, patientMrn: bill.patientMrn,
          visitId: bill.visitId, invoiceId: bill.id, invoiceNo: bill.invoiceNo,
          type: 'void', description: `Voided ${bill.invoiceNo}`, debit: 0, credit: bill.total,
          runningBalance: voidBalance, timestamp: bill.voidTimestamp || bill.timestamp,
        });
        runningBalances.set(bill.patientId, voidBalance);
      }
    }
  }

  public finalizeInvoiceDocument(bill: Bill) {
    if (this.bills.some((existing) => existing.invoiceNo === bill.invoiceNo)) {
      throw new Error(`Duplicate invoice number: ${bill.invoiceNo}`);
    }
    if (bill.status === 'paid' || bill.status === 'finalized' || bill.status === 'partially_paid') {
      bill.amountPaid = bill.amountPaid ?? bill.total;
      bill.balanceDue = Math.max(0, bill.total - bill.amountPaid);
    }
    Object.defineProperty(bill, 'invoiceNo', {
      value: bill.invoiceNo,
      enumerable: true,
      configurable: false,
      writable: false,
    });
    this.rebuildLedgers(bill);
  }

  public allocateInvoiceNumber(series: 'REC' | 'LAB' | 'PHM' | 'RPM', timestamp = new Date().toISOString()) {
    const year = new Date(timestamp).getFullYear();
    const financialYear = this.getFinancialYear(timestamp);
    const key = `${series}-${year}`;

    if (!this.documentCounters.has(key)) {
      const prefix = `${series}-${year}-`;
      const existingSequences = this.bills
        .filter((bill) => bill.invoiceNo.startsWith(prefix))
        .map((bill) => Number(bill.invoiceNo.slice(prefix.length)))
        .filter(Number.isInteger);
      this.documentCounters.set(key, existingSequences.length ? Math.max(...existingSequences) : 0);
    }

    const sequence = (this.documentCounters.get(key) || 0) + 1;
    if (this.bills.some((bill) => bill.invoiceNo === `${series}-${year}-${String(sequence).padStart(4, '0')}`)) {
      throw new Error(`Invoice sequence ${sequence} is already allocated.`);
    }

    this.documentCounters.set(key, sequence);
    return {
      invoiceNo: `${series}-${year}-${String(sequence).padStart(4, '0')}`,
      documentSeries: series,
      documentNumberSequence: sequence,
      financialYear,
    };
  }

  // SSE connected clients
  private sseClients: Response[] = [];

  // Register an SSE client
  public addSseClient(res: Response) {
    this.sseClients.push(res);
  }

  // Remove an SSE client on disconnect
  public removeSseClient(res: Response) {
    this.sseClients = this.sseClients.filter((client) => client !== res);
  }

  // Broadcast state to all connected screens immediately
  public broadcastUpdate(eventType: string = 'STATE_UPDATE', meta?: any) {
    const fullState = this.getFullState();
    const data = JSON.stringify({
      type: eventType,
      timestamp: new Date().toISOString(),
      payload: fullState,
      meta: meta || {},
    });

    for (const client of this.sseClients) {
      try {
        client.write(`data: ${data}\n\n`);
      } catch (err) {
        // Ignored, client will be cleaned up on close
      }
    }
  }

  // Helper: Append immutable audit entry
  public addAuditLog(
    role: string,
    userName: string,
    action: string,
    targetEntity: string,
    details: string,
    patientMrn?: string,
    beforeValue?: any,
    afterValue?: any
  ): AuditLog {
    const entry: AuditLog = {
      id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      role: role.toUpperCase(),
      userName: userName || 'Anonymous',
      action,
      targetEntity,
      patientMrn,
      beforeValue,
      afterValue,
      details,
    };
    this.auditLogs.unshift(entry);
    return entry;
  }

  // Calculate stock on hand for a drug (sum of unexpired, non-written-off batches)
  public getDrugStock(drugId: string): number {
    return this.batches
      .filter((b) => b.drugId === drugId && !b.isWrittenOff && b.expiryDate >= CURRENT_DATE)
      .reduce((sum, b) => sum + b.quantity, 0);
  }

  // Find next expiring valid batch for a drug (FEFO - First Expiry, First Out)
  public getNextFefoBatch(drugId: string): DrugBatch | null {
    const validBatches = this.batches
      .filter((b) => b.drugId === drugId && !b.isWrittenOff && b.quantity > 0 && b.expiryDate >= CURRENT_DATE)
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

    return validBatches[0] || null;
  }

  // Check if a batch is near-expiry (within 30 days)
  public isNearExpiry(expiryDate: string): boolean {
    const exp = new Date(expiryDate).getTime();
    const curr = new Date(CURRENT_DATE).getTime();
    const diffDays = (exp - curr) / (1000 * 60 * 60 * 24);
    return diffDays >= 0 && diffDays <= 30;
  }

  // Check if a batch is expired
  public isExpired(expiryDate: string): boolean {
    return expiryDate < CURRENT_DATE;
  }

  // Sync Job: Immediate trigger when new brand added → insert into brand_generic_master
  public syncBrandToMaster(brandName: string, genericName: string) {
    // Check if entry already exists
    const exists = this.brandGenericMaster.some(
      (entry) => entry.brandName === brandName && entry.genericName === genericName
    );
    if (exists) return;

    const entry: BrandGenericMasterEntry = {
      brandName,
      genericName,
      source: 'pharmacy',
      lastSyncedAt: new Date().toISOString(),
    };
    this.brandGenericMaster = [...this.brandGenericMaster, entry];
    this.addAuditLog(
      'PHARMACIST',
      'Pharmacist',
      'SYNC_BRAND_TO_MASTER',
      'BrandGenericMaster',
      `Added brand "${brandName}" → generic "${genericName}" to master table`,
      undefined,
      undefined,
      entry
    );
    this.broadcastUpdate('SYNC_BRAND_TO_MASTER', entry);
    return entry;
  }

  // Sync Job: Nightly reconciliation at ~8PM - reconcile stock edits → master
  public async nightlySync() {
    // Reconcile: for each drug in pharmacy stock, ensure brand↔generic entry exists
    const drugBrandMap: Map<string, string[]> = new Map();

    // Build brand names from drugs table
    for (const drug of this.drugs) {
      const brands = drugBrandMap.get(drug.genericName) || [];
      if (!brands.includes(drug.name)) {
        brands.push(drug.name);
      }
      drugBrandMap.set(drug.genericName, brands);
    }

    // For each generic, ensure all known brand names are in master
    for (const [genericName, brands] of drugBrandMap) {
      for (const brandName of brands) {
        const exists = this.brandGenericMaster.some(
          (entry) => entry.brandName === brandName && entry.genericName === genericName
        );
        if (!exists) {
          await this.syncBrandToMaster(brandName, genericName);
        }
      }
    }

    // Broadcast completion
    this.broadcastUpdate('NIGHTLY_SYNC_COMPLETE', { syncedCount: this.brandGenericMaster.length });
    return this.brandGenericMaster.length;
  }

  // Sync Job: Startup catch-up - run if 8PM run was missed
  public startupCatchUp() {
    // If lastSync is older than today or never ran, trigger immediate sync
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const lastSyncStr = this.brandGenericMaster[this.brandGenericMaster.length - 1]?.lastSyncedAt;

    // Check if we need to catch up - if no entries or last sync was not today
    const needsCatchUp = lastSyncStr === undefined ||
      new Date(lastSyncStr).toDateString() !== todayStart.toDateString();

    if (needsCatchUp) {
      console.log('Sync Job: Startup catch-up triggered (8PM run missed)');
      return this.nightlySync();
    }

    console.log('Sync Job: Startup catch-up not needed (8PM run already completed today)');
    return this.brandGenericMaster.length;
  }

  // Safety Engine: Evaluate prescribed medications against pediatric dosing rules
  public evaluatePediatricSafety(prescribedMedicines: PrescribedMedicine[]): SafetyEvaluationResult {
    const warnings: SafetyWarning[] = [];

    for (const prescribed of prescribedMedicines) {
      // Find matching pediatric dosing rule by generic name OR brand name
      // Extract generic name from "Brand (generic)" format if present
      const fullName = prescribed.drugName.toLowerCase();
      const genericMatch = fullName.match(/\(([^)]+)\)$/);
      const searchNames = [fullName];
      if (genericMatch) {
        searchNames.push(genericMatch[1].toLowerCase());
      }

      const dosingRule = this.pediatricDosingRules.find(
        (rule) => searchNames.some(name => rule.genericName === name) || rule.brandNames.some(b => searchNames.some(name => b.toLowerCase() === name))
      );

      if (!dosingRule) {
        // No dosing rule found - this is an unknown drug for pediatrics
        warnings.push({
          type: 'no_dosing_rule',
          severity: 'important',
          message: `No pediatric dosing rule found for "${prescribed.drugName}". Doctor should verify appropriateness.`,
          details: `Generic name "${prescribed.drugName}" not in pediatric dosing rules database.`,
        });
        continue;
      }

      // Check dosing type and evaluate accordingly
      switch (dosingRule.dosingType) {
        case 'weight_based': {
          // Parse dose from prescription - extract mg value from dose string
          const prescribedDoseMg = this.extractDoseMg(prescribed.dose, prescribed.strength);
          // Use a default weight of 10kg if not available; in production this would come from patient context
          const patientWeightKg = (prescribed as any).patientMrn ? this.getPatientWeightFromMRN((prescribed as any).patientMrn) : 10;
          const doseMgPerKg = prescribedDoseMg / Math.max(patientWeightKg, 1);

          // Check dose range
          if (doseMgPerKg < dosingRule.doseMgPerKgMin) {
            warnings.push({
              type: 'dose_too_low',
              severity: 'important',
              message: `Dose too low for ${prescribed.drugName}: ${doseMgPerKg.toFixed(1)} mg/kg is below minimum ${dosingRule.doseMgPerKgMin} mg/kg`,
              details: `Minimum therapeutic dose is ${dosingRule.doseMgPerKgMin} mg/kg. Consider increasing dose.`,
            });
          }
          if (doseMgPerKg > dosingRule.doseMgPerKgMax) {
            warnings.push({
              type: 'dose_too_high',
              severity: 'important',
              message: `Dose too high for ${prescribed.drugName}: ${doseMgPerKg.toFixed(1)} mg/kg exceeds maximum ${dosingRule.doseMgPerKgMax} mg/kg`,
              details: `Maximum safe dose is ${dosingRule.doseMgPerKgMax} mg/kg. Reduce dose immediately.`,
            });
          }

          // Check max single dose
          if (dosingRule.maxSingleDoseMg !== null && prescribedDoseMg > dosingRule.maxSingleDoseMg) {
            warnings.push({
              type: 'max_single_dose_exceeded',
              severity: 'important',
              message: `Max single dose exceeded for ${prescribed.drugName}: ${prescribedDoseMg}mg exceeds ${dosingRule.maxSingleDoseMg}mg`,
              details: `Maximum single dose is ${dosingRule.maxSingleDoseMg}mg.`,
            });
          }

          // Check max daily dose
          if (dosingRule.maxDosePerDayMg !== null) {
            const dailyDoseMg = prescribedDoseMg * (24 / dosingRule.frequencyHours);
            if (dailyDoseMg > dosingRule.maxDosePerDayMg) {
              warnings.push({
                type: 'max_daily_dose_exceeded',
                severity: 'important',
                message: `Max daily dose exceeded for ${prescribed.drugName}: ${dailyDoseMg.toFixed(1)}mg exceeds ${dosingRule.maxDosePerDayMg}mg`,
                details: `Maximum daily dose is ${dosingRule.maxDosePerDayMg}mg.`,
              });
            }
          }
          break;
        }

        case 'age_banded': {
          // Use a default age of 12 months if not available; in production this would come from patient context
          const patientAgeMonths = ((prescribed as any).patientMrn) ? this.getPatientAgeFromMRN(((prescribed as any).patientMrn)) : 12;
          const ageBandNote = dosingRule.ageBandNotes || '';

          // Parse age band from note (e.g., "2-5y: 4 mg | 6-14y: 5 mg | >=15y: 10 mg")
          const ageBandMatches = ageBandNote.match(/(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)y:\s*([\d.]+)\s*mg/gi);
          if (ageBandMatches) {
            for (const match of ageBandMatches) {
              const [, ageMinStr, ageMaxStr, doseMgStr] = match.match(/(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)y:\s*([\d.]+)\s*mg/) || [];
              if (ageMinStr && ageMaxStr && doseMgStr) {
                const ageMin = parseFloat(ageMinStr);
                const ageMax = parseFloat(ageMaxStr);
                const doseMg = parseFloat(doseMgStr);

                if (patientAgeMonths >= ageMin * 12 && patientAgeMonths <= ageMax * 12) {
                  warnings.push({
                    type: 'age_band_dose_info',
                    severity: 'nit',
                    message: ` ${prescribed.drugName}: Age-appropriate dose of ${doseMg}mg for ${ageMin}-${ageMax} years`,
                    details: `Patient age ${Math.round(patientAgeMonths / 12)} years falls within ${ageMin}-${ageMax} year band.`,
                  });
                  break; // Only report first matching band
                }
              }
            }
          }
          break;
        }

        case 'weight_banded': {
          // Use a default weight of 10kg if not available; in production this would come from patient context
          const patientWeightKg = ((prescribed as any).patientMrn) ? this.getPatientWeightFromMRN(((prescribed as any).patientMrn)) : 10;

          // Parse weight band from note (e.g., "<=15kg: 30 | >15-23: 45 | >23-40: 60 | >40: 75 mg (q12h)")
          const weightBandNote = dosingRule.ageBandNotes || '';
          const weightBandMatches = weightBandNote.match(/(\S+kg):\s*([\d.]+)\s*mg/gi);
          if (weightBandMatches) {
            for (const match of weightBandMatches) {
              const weightRangeMatch = match.match(/(\S+kg):/);
              const doseMgMatch = match.match(/([\d.]+)\s*mg/);
              if (!weightRangeMatch || !doseMgMatch) continue;
              const weightRange = weightRangeMatch[1];
              const doseMg = parseFloat(doseMgMatch[1]);

              const weightKg = parseFloat(weightRange);
              if ((weightRange.startsWith('<') && patientWeightKg <= weightKg) ||
                  (weightRange.startsWith('>') && patientWeightKg > weightKg) ||
                  (!weightRange.startsWith('<') && !weightRange.startsWith('>') && patientWeightKg === weightKg)) {
                warnings.push({
                  type: 'weight_band_dose_info',
                  severity: 'nit',
                  message: ` ${prescribed.drugName}: ${doseMg}mg for ${weightRange}`,
                  details: `Patient weight ${patientWeightKg}kg falls within ${weightRange} band.`,
                });
                break;
              }
            }
          }
          break;
        }

        case 'event_based': {
          // ORS and similar event-based dosing
          warnings.push({
            type: 'event_based_dose_info',
            severity: 'nit',
            message: ` ${prescribed.drugName}: Event-based dosing (not mg/kg)`,
            details: `Dosing is based on clinical events (e.g., per loose stool, per vomit) rather than weight-based calculation.`,
          });
          break;
        }
      }

      // Check contraindications - if patient has allergies that contraindicate this drug
      if (prescribed.allergyWarningIgnored === true && prescribed.allergyWarningReason) {
        warnings.push({
          type: 'allergy_warning_ignored',
          severity: 'important',
          message: `Allergy warning for ${prescribed.drugName} was ignored: ${prescribed.allergyWarningReason}`,
          details: 'Doctor acknowledged allergy warning but proceeded with prescription.',
        });
      }

      // Check for contraindicated allergies from the dosing rule
      if (dosingRule.contraindicatedAllergies && prescribed.allergies?.length) {
        const contraindicated = dosingRule.contraindicatedAllergies.filter((allergy) =>
          prescribed.allergies!.includes(allergy)
        );
        if (contraindicated.length > 0) {
          warnings.push({
            type: 'contraindicated_allergy',
            severity: 'important',
            message: `Contraindicated allergy for ${prescribed.drugName}: ${contraindicated.join(', ')}`,
            details: `Patient has ${contraindicated.join(' and ')} which contraindicates ${prescribed.drugName}.`,
          });
        }
      }
    }

    return {
      warnings,
      summary: warnings.length > 0 ? `${warnings.length} safety warning(s) found` : 'No safety warnings',
    };
  }

  // Helper: Extract dose in mg from dose string
  private extractDoseMg(doseString: string, strength?: string, quantity?: number): number {
    // Try to extract mg directly from dose string
    const match = doseString.match(/(\d+(?:\.\d+)?)\s*mg/);
    if (match) return parseFloat(match[1]);

    // If dose is like "2 tab" or "1/4 tab" and strength is "500mg", calculate total
    if (strength) {
      const strengthMatch = strength.match(/(\d+(?:\.\d+)?)\s*mg/);
      // Handle fractions like "1/4", "1/3", "1/2" as well as decimals/integers
      const qtyMatch = doseString.match(/(\d+(?:\.\d+)?(?:\/\d+)?)/);
      if (strengthMatch && qtyMatch) {
        const strengthMg = parseFloat(strengthMatch[1]);
        const qtyStr = qtyMatch[1];
        let qty: number;
        if (qtyStr.includes('/')) {
          const [num, den] = qtyStr.split('/').map(parseFloat);
          qty = den !== 0 ? num / den : 0;
        } else {
          qty = parseFloat(qtyStr);
        }
        return strengthMg * qty;
      }
    }
    return 0;
  }

  // Helper: Get patient weight in kg from patient MRN
  private getPatientWeightFromMRN(patientMrn: string): number {
    // In a real implementation, this would look up the patient's weight from the patient record
    // For now, return a reasonable default based on typical pediatric ages
    const weightMap: Record<string, number> = {
      'PJ-000001': 12,
      'PJ-000002': 15,
      'PJ-000003': 8,
      'PJ-000004': 18,
      'PJ-000005': 5,
      'PJ-000006': 20,
    };
    return weightMap[patientMrn] || 10;
  }

  // Helper: Get patient age in months from patient MRN
  private getPatientAgeFromMRN(patientMrn: string): number {
    // In a real implementation, this would look up the patient's age from the patient record
    // For now, return a reasonable default based on typical pediatric ages
    const ageMap: Record<string, number> = {
      'PJ-000001': 24,
      'PJ-000002': 30,
      'PJ-000003': 18,
      'PJ-000004': 36,
      'PJ-000005': 12,
      'PJ-000006': 42,
    };
    return ageMap[patientMrn] || 12;
  }

  // Full state snapshot for clients
  public getFullState() {
    // Enrich drugs with calculated live stock and FEFO earliest batch
    const enrichedDrugs = this.drugs.map((d) => {
      const stockQty = this.getDrugStock(d.id);
      const nextBatch = this.getNextFefoBatch(d.id);
      return {
        ...d,
        stockQty,
        earliestBatchNumber: nextBatch?.batchNumber || null,
        earliestExpiryDate: nextBatch?.expiryDate || null,
        isNearExpiry: nextBatch ? this.isNearExpiry(nextBatch.expiryDate) : false,
      };
    });

    return {
      settings: this.settings,
      staffAccounts: this.staffAccounts,
      doctors: this.doctors,
      rooms: this.rooms,
      drugs: enrichedDrugs,
      batches: this.batches,
      procedures: this.procedures,
      labTests: this.labTests,
      templates: this.templates,
      patients: this.patients,
      shifts: this.shifts,
      visits: this.visits,
      bills: this.bills,
      patientLedger: this.patientLedger,
      paymentLedger: this.paymentLedger,
      auditLogs: this.auditLogs,
      pediatricDosingRules: this.pediatricDosingRules,
      brandGenericMaster: this.brandGenericMaster,
      currentDate: CURRENT_DATE,
    };
  }

  // Reset Demo Data (Stage 1 Requirement: Must NOT delete audit log!)
  public resetDemoData(userName: string, role: string) {
    const oldVisitsCount = this.visits.length;
    const oldBillsCount = this.bills.length;

    // Reset clinical and billing entities
    this.doctors = structuredClone(INITIAL_DOCTORS);
    this.rooms = structuredClone(INITIAL_ROOMS);
    this.drugs = structuredClone(INITIAL_DRUGS);
    this.batches = structuredClone(INITIAL_BATCHES);
    this.procedures = structuredClone(INITIAL_PROCEDURES);
    this.templates = structuredClone(INITIAL_TEMPLATES);
    this.patients = structuredClone(INITIAL_PATIENTS);
    this.shifts = structuredClone(INITIAL_SHIFTS);
    this.visits = structuredClone(INITIAL_VISITS);
    this.bills = structuredClone(INITIAL_BILLS);
    this.pediatricDosingRules = structuredClone(INITIAL_PEDIATRIC_DOSE_RULES);
    this.brandGenericMaster = structuredClone(INITIAL_BRAND_GENERIC_MASTER);
    this.rebuildLedgers();
    this.documentCounters.clear();
    this.settings = structuredClone(INITIAL_SETTINGS);

    // Audit log is explicitly PRESERVED and an entry for the reset is appended!
    this.addAuditLog(
      role,
      userName,
      'RESET_DEMO_DATA',
      'System: Clinical & Billing Data',
      `Administrator ${userName} performed prototype demo data reset. Audit log preserved with ${this.auditLogs.length} historical entries.`,
      undefined,
      { visitsCount: oldVisitsCount, billsCount: oldBillsCount },
      { visitsCount: this.visits.length, billsCount: this.bills.length }
    );

    this.broadcastUpdate('DEMO_DATA_RESET');
  }
}

export const clinicStore = new ClinicDataStore();
