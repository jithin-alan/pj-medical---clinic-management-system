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
  SafetyPatientContext,
  SafetyRecommendedRange,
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

  private readonly ADULT_DOSE_LIMITS: Record<string, { maxSingleMg: number; maxDailyMg: number; label: string }> = {
    'paracetamol': { maxSingleMg: 1000, maxDailyMg: 4000, label: 'Paracetamol' },
    'acetaminophen': { maxSingleMg: 1000, maxDailyMg: 4000, label: 'Paracetamol' },
    'ibuprofen': { maxSingleMg: 800, maxDailyMg: 2400, label: 'Ibuprofen' },
    'amoxicillin': { maxSingleMg: 1000, maxDailyMg: 3000, label: 'Amoxicillin' },
    'amoxicillin clavulanic acid': { maxSingleMg: 875, maxDailyMg: 1750, label: 'Amoxicillin component' },
    'azithromycin': { maxSingleMg: 500, maxDailyMg: 1000, label: 'Azithromycin' },
    'cefixime': { maxSingleMg: 400, maxDailyMg: 400, label: 'Cefixime' },
    'cefpodoxime': { maxSingleMg: 400, maxDailyMg: 800, label: 'Cefpodoxime' },
    'cephalexin': { maxSingleMg: 1000, maxDailyMg: 4000, label: 'Cephalexin' },
    'cefadroxil': { maxSingleMg: 1000, maxDailyMg: 2000, label: 'Cefadroxil' },
    'cefuroxime': { maxSingleMg: 500, maxDailyMg: 1000, label: 'Cefuroxime' },
    'cefotaxime': { maxSingleMg: 2000, maxDailyMg: 12000, label: 'Cefotaxime' },
    'ciprofloxacin': { maxSingleMg: 750, maxDailyMg: 1500, label: 'Ciprofloxacin' },
    'clarithromycin': { maxSingleMg: 500, maxDailyMg: 1000, label: 'Clarithromycin' },
    'metronidazole': { maxSingleMg: 800, maxDailyMg: 2400, label: 'Metronidazole' },
    'pantoprazole': { maxSingleMg: 40, maxDailyMg: 80, label: 'Pantoprazole' },
    'omeprazole': { maxSingleMg: 40, maxDailyMg: 80, label: 'Omeprazole' },
    'esomeprazole': { maxSingleMg: 40, maxDailyMg: 80, label: 'Esomeprazole' },
    'rabeprazole': { maxSingleMg: 20, maxDailyMg: 40, label: 'Rabeprazole' },
    'rabeprazole sodium': { maxSingleMg: 20, maxDailyMg: 40, label: 'Rabeprazole' },
    'ranitidine': { maxSingleMg: 150, maxDailyMg: 300, label: 'Ranitidine' },
    'ranitidine hydrochloride': { maxSingleMg: 150, maxDailyMg: 300, label: 'Ranitidine' },
    'cetirizine': { maxSingleMg: 10, maxDailyMg: 10, label: 'Cetirizine' },
    'cetirizine hydrochloride': { maxSingleMg: 10, maxDailyMg: 10, label: 'Cetirizine' },
    'levocetirizine': { maxSingleMg: 5, maxDailyMg: 5, label: 'Levocetirizine' },
    'chlorpheniramine': { maxSingleMg: 4, maxDailyMg: 24, label: 'Chlorpheniramine' },
    'pheniramine': { maxSingleMg: 25, maxDailyMg: 75, label: 'Pheniramine' },
    'pheniramine maleate': { maxSingleMg: 25, maxDailyMg: 75, label: 'Pheniramine' },
    'ondansetron': { maxSingleMg: 8, maxDailyMg: 24, label: 'Ondansetron' },
    'domperidone': { maxSingleMg: 10, maxDailyMg: 30, label: 'Domperidone' },
    'mefenamic acid': { maxSingleMg: 500, maxDailyMg: 1500, label: 'Mefenamic acid' },
    'diclofenac': { maxSingleMg: 75, maxDailyMg: 150, label: 'Diclofenac' },
    'diclofenac sodium': { maxSingleMg: 75, maxDailyMg: 150, label: 'Diclofenac' },
    'tramadol': { maxSingleMg: 100, maxDailyMg: 400, label: 'Tramadol' },
    'tramadol hydrochloride': { maxSingleMg: 100, maxDailyMg: 400, label: 'Tramadol' },
    'metformin': { maxSingleMg: 1000, maxDailyMg: 2550, label: 'Metformin' },
    'metformin hydrochloride': { maxSingleMg: 1000, maxDailyMg: 2550, label: 'Metformin' },
    'glimepiride': { maxSingleMg: 4, maxDailyMg: 8, label: 'Glimepiride' },
    'amlodipine': { maxSingleMg: 10, maxDailyMg: 10, label: 'Amlodipine' },
    'amlodipine besylate': { maxSingleMg: 10, maxDailyMg: 10, label: 'Amlodipine' },
    'telmisartan': { maxSingleMg: 80, maxDailyMg: 80, label: 'Telmisartan' },
    'atorvastatin': { maxSingleMg: 80, maxDailyMg: 80, label: 'Atorvastatin' },
    'prednisolone': { maxSingleMg: 60, maxDailyMg: 80, label: 'Prednisolone' },
    'albendazole': { maxSingleMg: 400, maxDailyMg: 800, label: 'Albendazole' },
    'acyclovir': { maxSingleMg: 800, maxDailyMg: 4000, label: 'Acyclovir' },
    'montelukast': { maxSingleMg: 10, maxDailyMg: 10, label: 'Montelukast' },
  };

  // Safety Engine: Evaluate prescribed medications for pediatric & adult dosing, age restrictions, and allergies
  public evaluatePediatricSafety(
    prescribedMedicines: PrescribedMedicine[],
    patientContext?: SafetyPatientContext
  ): SafetyEvaluationResult {
    const warnings: SafetyWarning[] = [];
    const ctx = this.resolveSafetyPatientContext(prescribedMedicines, patientContext);

    prescribedMedicines.forEach((prescribed, medIndex) => {
      if (!prescribed || !prescribed.drugName?.trim()) return;

      const { catalogDrug, dosingRule, adultLimit } = this.findDrugAndRule(prescribed);
      const patientAllergies = Array.from(
        new Set([...ctx.allergies, ...(prescribed.allergies || [])].map((a) => a.trim()).filter(Boolean))
      );

      // 1. Check Allergies (covers BOTH clinic drugs & outside medicines)
      if (!prescribed.allergyWarningIgnored && patientAllergies.length > 0) {
        const matchedAllergies = this.findMatchingAllergies(
          prescribed,
          patientAllergies,
          catalogDrug,
          dosingRule
        );
        if (matchedAllergies.length > 0) {
          warnings.push({
            type: 'contraindicated_allergy',
            severity: 'important',
            drugName: prescribed.drugName,
            medIndex,
            message: `Contraindicated allergy for ${prescribed.drugName}: patient is allergic to ${matchedAllergies.join(', ')}.`,
            details: `Recorded patient allergy (${matchedAllergies.join(', ')}) contraindicates ${prescribed.drugName}. Choose an alternative medication or document clinical override.`,
          });
        }
      }

      // 2. Check Age Contraindications (Pediatric minAgeMonths)
      if (ctx.isPediatric && dosingRule && dosingRule.minAgeMonths > 0 && ctx.ageMonths < dosingRule.minAgeMonths) {
        warnings.push({
          type: 'age_contraindication',
          severity: 'important',
          drugName: prescribed.drugName,
          medIndex,
          message: `Age contraindication for ${prescribed.drugName}: patient age (${ctx.ageMonths} mo) is below minimum safe age (${dosingRule.minAgeMonths} mo).`,
          details: `${dosingRule.genericName} should not be used below ${dosingRule.minAgeMonths} months (${dosingRule.notes || 'consult pediatric reference'}).`,
          recommendedRange: {
            guidanceText: `Minimum safe age: ${dosingRule.minAgeMonths} months. Avoid in infants under ${dosingRule.minAgeMonths} months.`,
          },
        });
      }

      // 3. Parse single dose in mg & daily frequency
      const genericKey = (
        dosingRule?.genericName ||
        catalogDrug?.genericName ||
        prescribed.drugName
      ).toLowerCase();
      const prescribedDoseMg = this.extractDoseMg(prescribed.dose, prescribed.strength, genericKey);
      const dosesPerDay = this.parseFrequencyPerDay(prescribed.frequency, dosingRule?.frequencyHours);
      const dailyDoseMg = Number((prescribedDoseMg * dosesPerDay).toFixed(2));

      // Skip mg-based dosing math if dose has no mg/g/mcg/ml/tab numerical value (e.g., creams, sachets, puffs)
      if (prescribedDoseMg <= 0) {
        return;
      }

      // 4A. Pediatric Dosing Evaluation (age <= 14)
      if (ctx.isPediatric) {
        if (dosingRule && dosingRule.dosingType === 'weight_based') {
          const weightKg = Math.max(ctx.weightKg, 1);
          const doseMgPerKg = prescribedDoseMg / weightKg;

          const rawMinSingle = dosingRule.doseMgPerKgMin * weightKg;
          const rawMaxSingle = dosingRule.doseMgPerKgMax * weightKg;
          const effectiveMaxSingle =
            dosingRule.maxSingleDoseMg !== null
              ? Math.min(rawMaxSingle, dosingRule.maxSingleDoseMg)
              : rawMaxSingle;
          const effectiveMinSingle = Math.min(rawMinSingle, effectiveMaxSingle);
          const effectiveMaxDaily =
            dosingRule.maxDosePerDayMg ?? Number((effectiveMaxSingle * dosesPerDay).toFixed(1));

          const unitHint = this.buildUnitConversionHint(
            effectiveMinSingle,
            effectiveMaxSingle,
            prescribed.strength,
            prescribed.form
          );
          const weightNote = ctx.isEstimatedWeight
            ? ` (using age-estimated ${weightKg} kg — enter weight in Vitals for exact calculation)`
            : ` (for ${weightKg} kg)`;

          const recommendedRange: SafetyRecommendedRange = {
            minSingleMg: Number(effectiveMinSingle.toFixed(1)),
            maxSingleMg: Number(effectiveMaxSingle.toFixed(1)),
            maxDailyMg: Number(effectiveMaxDaily.toFixed(1)),
            weightKg,
            isEstimatedWeight: ctx.isEstimatedWeight,
            guidanceText: `Safe pediatric range${weightNote}: ${Number(effectiveMinSingle.toFixed(1))}–${Number(effectiveMaxSingle.toFixed(1))} mg per dose${unitHint}; max ${Number(effectiveMaxDaily.toFixed(1))} mg/day.`,
          };

          const singleMaxExceeded =
            dosingRule.maxSingleDoseMg !== null && prescribedDoseMg > dosingRule.maxSingleDoseMg;
          const weightMaxExceeded = doseMgPerKg > dosingRule.doseMgPerKgMax * 1.02;

          if (singleMaxExceeded) {
            warnings.push({
              type: 'max_single_dose_exceeded',
              severity: 'important',
              drugName: prescribed.drugName,
              medIndex,
              message: `Overdose alert for ${prescribed.drugName}: single dose ${prescribedDoseMg} mg exceeds pediatric max single limit of ${dosingRule.maxSingleDoseMg} mg.`,
              details: `Prescribed ${prescribedDoseMg} mg (${doseMgPerKg.toFixed(1)} mg/kg) for ${weightKg} kg child. Safe single dose is ${recommendedRange.minSingleMg}–${recommendedRange.maxSingleMg} mg.`,
              recommendedRange,
            });
          } else if (weightMaxExceeded) {
            warnings.push({
              type: 'dose_too_high',
              severity: 'important',
              drugName: prescribed.drugName,
              medIndex,
              message: `Overdose alert for ${prescribed.drugName}: ${doseMgPerKg.toFixed(1)} mg/kg (${prescribedDoseMg} mg) exceeds max ${dosingRule.doseMgPerKgMax} mg/kg.`,
              details: `For ${weightKg} kg child${ctx.isEstimatedWeight ? ' (age-estimated)' : ''}, maximum single dose is ${recommendedRange.maxSingleMg} mg. Reduce dose before dispensing.`,
              recommendedRange,
            });
          } else if (doseMgPerKg < dosingRule.doseMgPerKgMin * 0.9) {
            warnings.push({
              type: 'dose_too_low',
              severity: 'important',
              drugName: prescribed.drugName,
              medIndex,
              message: `Sub-therapeutic dose for ${prescribed.drugName}: ${doseMgPerKg.toFixed(1)} mg/kg (${prescribedDoseMg} mg) is below minimum ${dosingRule.doseMgPerKgMin} mg/kg.`,
              details: `Minimum therapeutic single dose for ${weightKg} kg is ${recommendedRange.minSingleMg} mg.`,
              recommendedRange,
            });
          }

          if (dosingRule.maxDosePerDayMg !== null && dailyDoseMg > dosingRule.maxDosePerDayMg) {
            warnings.push({
              type: 'max_daily_dose_exceeded',
              severity: 'important',
              drugName: prescribed.drugName,
              medIndex,
              message: `Daily overdose alert for ${prescribed.drugName}: ${dailyDoseMg.toFixed(1)} mg/day (${dosesPerDay}x/day) exceeds pediatric daily limit of ${dosingRule.maxDosePerDayMg} mg/day.`,
              details: `Prescribed ${prescribedDoseMg} mg × ${dosesPerDay} doses/day = ${dailyDoseMg.toFixed(1)} mg/day. Maximum daily limit is ${dosingRule.maxDosePerDayMg} mg/day.`,
              recommendedRange,
            });
          }
          return;
        }

        // Pediatric fallback when no weight_based rule exists, still enforce adult cap if exceeded
        if (adultLimit) {
          const recommendedRange: SafetyRecommendedRange = {
            maxSingleMg: adultLimit.maxSingleMg,
            maxDailyMg: adultLimit.maxDailyMg,
            guidanceText: `Max single dose: ${adultLimit.maxSingleMg} mg | Max daily dose: ${adultLimit.maxDailyMg} mg.`,
          };
          if (prescribedDoseMg > adultLimit.maxSingleMg) {
            warnings.push({
              type: 'max_single_dose_exceeded',
              severity: 'important',
              drugName: prescribed.drugName,
              medIndex,
              message: `Overdose alert for ${prescribed.drugName}: ${prescribedDoseMg} mg exceeds maximum single dose of ${adultLimit.maxSingleMg} mg.`,
              details: `Prescribed single dose ${prescribedDoseMg} mg exceeds maximum ${adultLimit.maxSingleMg} mg.`,
              recommendedRange,
            });
          }
          if (dailyDoseMg > adultLimit.maxDailyMg) {
            warnings.push({
              type: 'max_daily_dose_exceeded',
              severity: 'important',
              drugName: prescribed.drugName,
              medIndex,
              message: `Daily overdose alert for ${prescribed.drugName}: ${dailyDoseMg.toFixed(1)} mg/day exceeds max ${adultLimit.maxDailyMg} mg/day.`,
              details: `${prescribedDoseMg} mg × ${dosesPerDay}/day = ${dailyDoseMg.toFixed(1)} mg/day (max ${adultLimit.maxDailyMg} mg/day).`,
              recommendedRange,
            });
          }
        }
        return;
      }

      // 4B. Adult Dosing Evaluation (age > 14): Check adult max single & daily limits
      const adultMaxSingle = dosingRule?.adultMaxSingleDoseMg ?? adultLimit?.maxSingleMg ?? null;
      const adultMaxDaily = dosingRule?.adultMaxDailyDoseMg ?? adultLimit?.maxDailyMg ?? null;

      if (adultMaxSingle !== null || adultMaxDaily !== null) {
        const recommendedRange: SafetyRecommendedRange = {
          maxSingleMg: adultMaxSingle ?? undefined,
          maxDailyMg: adultMaxDaily ?? undefined,
          guidanceText: `Adult safe ceiling: ${adultMaxSingle ? `max ${adultMaxSingle} mg/dose` : ''}${adultMaxSingle && adultMaxDaily ? ' · ' : ''}${adultMaxDaily ? `max ${adultMaxDaily} mg/day` : ''}.`,
        };

        if (adultMaxSingle !== null && prescribedDoseMg > adultMaxSingle) {
          warnings.push({
            type: 'max_single_dose_exceeded',
            severity: 'important',
            drugName: prescribed.drugName,
            medIndex,
            message: `Adult overdose alert for ${prescribed.drugName}: single dose ${prescribedDoseMg} mg exceeds max single limit of ${adultMaxSingle} mg.`,
            details: `Prescribed ${prescribedDoseMg} mg per dose for adult patient. Maximum recommended single adult dose is ${adultMaxSingle} mg.`,
            recommendedRange,
          });
        }

        if (adultMaxDaily !== null && dailyDoseMg > adultMaxDaily) {
          warnings.push({
            type: 'max_daily_dose_exceeded',
            severity: 'important',
            drugName: prescribed.drugName,
            medIndex,
            message: `Adult daily overdose alert for ${prescribed.drugName}: ${dailyDoseMg.toFixed(1)} mg/day (${dosesPerDay}x/day) exceeds max daily limit of ${adultMaxDaily} mg/day.`,
            details: `Prescribed ${prescribedDoseMg} mg × ${dosesPerDay} doses/day = ${dailyDoseMg.toFixed(1)} mg/day. Maximum adult daily limit is ${adultMaxDaily} mg/day.`,
            recommendedRange,
          });
        }
      }
    });

    return {
      warnings,
      summary: warnings.length > 0 ? `${warnings.length} safety warning(s) found` : 'No safety warnings',
    };
  }

  private resolveSafetyPatientContext(
    prescribedMedicines: PrescribedMedicine[],
    patientContext?: SafetyPatientContext
  ) {
    const legacyMrn = (prescribedMedicines[0] as any)?.patientMrn as string | undefined;
    const lookupMrn = patientContext?.mrn || legacyMrn;
    const patient =
      (patientContext?.patientId && this.patients.find((p) => p.id === patientContext.patientId)) ||
      (lookupMrn && this.patients.find((p) => p.mrn.toLowerCase() === lookupMrn.toLowerCase())) ||
      undefined;

    const hasExplicitContext = Boolean(
      patientContext &&
        (patientContext.age !== undefined ||
          patientContext.ageMonths !== undefined ||
          patientContext.weightKg !== undefined ||
          patientContext.mrn ||
          patientContext.patientId)
    );

    let ageYears: number;
    if (patientContext?.age !== undefined && !Number.isNaN(Number(patientContext.age))) {
      ageYears = Number(patientContext.age);
    } else if (patientContext?.ageMonths !== undefined && !Number.isNaN(Number(patientContext.ageMonths))) {
      ageYears = Number(patientContext.ageMonths) / 12;
    } else if (patient) {
      ageYears = patient.age;
    } else if (lookupMrn) {
      ageYears = this.getPatientAgeFromMRN(lookupMrn) / 12;
    } else {
      ageYears = 1; // Legacy default for context-free /api/test/safety calls
    }

    const ageMonths =
      patientContext?.ageMonths !== undefined && !Number.isNaN(Number(patientContext.ageMonths))
        ? Number(patientContext.ageMonths)
        : Math.round(ageYears * 12);

    const isPediatric = ageYears <= 14;

    let weightKg: number | null = null;
    if (
      patientContext?.weightKg !== undefined &&
      patientContext.weightKg !== null &&
      !Number.isNaN(Number(patientContext.weightKg)) &&
      Number(patientContext.weightKg) > 0
    ) {
      weightKg = Number(patientContext.weightKg);
    } else if (patient) {
      const latestVisitWithWeight = [...this.visits]
        .filter((v) => v.patientId === patient.id && v.caseSheet?.vitals?.weight)
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0];
      if (latestVisitWithWeight?.caseSheet?.vitals?.weight) {
        const parsed = parseFloat(latestVisitWithWeight.caseSheet.vitals.weight);
        if (!Number.isNaN(parsed) && parsed > 0) {
          weightKg = parsed;
        }
      }
    }

    let isEstimatedWeight = false;
    if (!weightKg) {
      if (!hasExplicitContext) {
        weightKg = lookupMrn ? this.getPatientWeightFromMRN(lookupMrn) : 10;
      } else if (isPediatric) {
        isEstimatedWeight = true;
        if (ageMonths < 12) {
          weightKg = Math.max(3.5, Number(((ageMonths + 9) / 2).toFixed(1)));
        } else if (ageYears <= 5) {
          weightKg = Number(((ageYears + 4) * 2).toFixed(1));
        } else {
          weightKg = Number((ageYears * 3 + 3).toFixed(1));
        }
      } else {
        isEstimatedWeight = true;
        weightKg = 65;
      }
    }

    const allergies = Array.from(
      new Set([...(patient?.allergies || []), ...(patientContext?.allergies || [])].filter(Boolean))
    );

    return {
      ageYears,
      ageMonths,
      isPediatric,
      weightKg,
      isEstimatedWeight,
      allergies,
    };
  }

  private findDrugAndRule(prescribed: PrescribedMedicine) {
    const rawName = (prescribed.drugName || '').trim().toLowerCase();
    const parenMatch = rawName.match(/^(.+?)\s*\(([^)]+)\)$/);
    const brandPart = parenMatch ? parenMatch[1].trim() : rawName;
    const genericPart = parenMatch ? parenMatch[2].trim() : '';
    const strippedBrand = brandPart.replace(/\s+\d+(?:\.\d+)?\s*(?:mg|g|ml|mcg)?$/i, '').trim();

    const candidateTokens = Array.from(
      new Set(
        [genericPart, brandPart, strippedBrand, rawName]
          .flatMap((t) => t.split(/[+/]/).map((p) => p.trim()))
          .concat([genericPart, brandPart, strippedBrand, rawName])
          .filter(Boolean)
      )
    );

    const catalogDrug =
      (prescribed.drugId && this.drugs.find((d) => d.id === prescribed.drugId)) ||
      this.drugs.find((d) => {
        const dName = d.name.toLowerCase();
        const dGen = d.genericName.toLowerCase();
        return candidateTokens.some(
          (tok) =>
            dName === tok ||
            dGen === tok ||
            (tok.length >= 4 && (dName.startsWith(tok) || tok.startsWith(dName)))
        );
      });

    const masterEntry = this.brandGenericMaster.find((m) => {
      const mBrand = m.brandName.toLowerCase();
      return candidateTokens.some(
        (tok) => mBrand === tok || (tok.length >= 4 && (tok.startsWith(mBrand) || mBrand.startsWith(tok)))
      );
    });

    const allSearchNames = Array.from(
      new Set(
        [
          ...candidateTokens,
          catalogDrug?.genericName.toLowerCase(),
          catalogDrug?.name.toLowerCase(),
          masterEntry?.genericName.toLowerCase(),
        ].filter(Boolean) as string[]
      )
    );

    const dosingRule =
      this.pediatricDosingRules.find(
        (rule) =>
          rule.isActive !== false &&
          (allSearchNames.some((n) => rule.genericName.toLowerCase() === n) ||
            rule.brandNames.some((b) => allSearchNames.some((n) => b.toLowerCase() === n)))
      ) ||
      this.pediatricDosingRules.find(
        (rule) =>
          rule.isActive !== false &&
          (allSearchNames.some(
            (n) => n.length >= 4 && (n.includes(rule.genericName.toLowerCase()) || rule.genericName.toLowerCase().includes(n))
          ) ||
            rule.brandNames.some((b) => {
              const bl = b.toLowerCase();
              return allSearchNames.some((n) => n.length >= 4 && bl.length >= 4 && (n.startsWith(bl) || bl.startsWith(n)));
            }))
      );

    let adultLimit: { maxSingleMg: number; maxDailyMg: number; label: string } | undefined;
    const limitLookupOrder = [
      dosingRule?.genericName.toLowerCase(),
      catalogDrug?.genericName.toLowerCase(),
      masterEntry?.genericName.toLowerCase(),
      ...allSearchNames,
    ].filter(Boolean) as string[];

    for (const name of limitLookupOrder) {
      if (this.ADULT_DOSE_LIMITS[name]) {
        adultLimit = this.ADULT_DOSE_LIMITS[name];
        break;
      }
      const key = Object.keys(this.ADULT_DOSE_LIMITS).find(
        (k) => name === k || (name.length >= 5 && name.includes(k))
      );
      if (key) {
        adultLimit = this.ADULT_DOSE_LIMITS[key];
        break;
      }
    }

    return { catalogDrug, masterEntry, dosingRule, adultLimit };
  }

  private findMatchingAllergies(
    prescribed: PrescribedMedicine,
    patientAllergies: string[],
    catalogDrug?: DrugItem,
    dosingRule?: PediatricDosingRule
  ): string[] {
    const classKeywords: Array<{ allergyTerms: string[]; drugTerms: string[] }> = [
      {
        allergyTerms: ['penicillin', 'penicillins', 'amoxicillin', 'beta-lactam'],
        drugTerms: ['amoxicillin', 'ampicillin', 'augmentin', 'clavam', 'moxclav', 'novamox', 'piperacillin', 'penicillin', 'mox'],
      },
      {
        allergyTerms: ['nsaid', 'nsaids', 'aspirin', 'ibuprofen', 'diclofenac', 'mefenamic'],
        drugTerms: ['ibuprofen', 'diclofenac', 'mefenamic', 'aspirin', 'naproxen', 'ketorolac', 'aceclofenac', 'combiflam', 'brufen', 'ibugesic', 'voveran', 'meftal'],
      },
      {
        allergyTerms: ['sulpha', 'sulfa', 'sulphonamide', 'sulfonamide', 'sulphonamides'],
        drugTerms: ['glimepiride', 'amaryl', 'sulfamethoxazole', 'cotrimoxazole', 'septran', 'bactrim'],
      },
      {
        allergyTerms: ['cephalosporin', 'cephalosporins'],
        drugTerms: ['cefixime', 'cefpodoxime', 'cephalexin', 'cefadroxil', 'cefuroxime', 'cefotaxime', 'ceftriaxone', 'taxim', 'cepodem', 'zifi', 'mahacef'],
      },
      {
        allergyTerms: ['macrolide', 'macrolides', 'azithromycin', 'erythromycin'],
        drugTerms: ['azithromycin', 'clarithromycin', 'erythromycin', 'azee', 'azithral', 'claribid'],
      },
      {
        allergyTerms: ['fluoroquinolone', 'fluoroquinolones', 'ciprofloxacin'],
        drugTerms: ['ciprofloxacin', 'levofloxacin', 'ofloxacin', 'moxifloxacin', 'ciplox'],
      },
    ];

    const haystack = `${prescribed.drugName} ${catalogDrug?.genericName || ''} ${dosingRule?.genericName || ''}`.toLowerCase();

    return patientAllergies.filter((al) => {
      const alLower = al.toLowerCase().trim();
      if (!alLower) return false;

      if (catalogDrug?.allergyClass && catalogDrug.allergyClass.toLowerCase().includes(alLower)) {
        return true;
      }
      if (
        catalogDrug?.contraindicatedAllergies?.some(
          (c) => c.toLowerCase().includes(alLower) || alLower.includes(c.toLowerCase())
        )
      ) {
        return true;
      }
      if (
        dosingRule?.contraindicatedAllergies?.some(
          (c) => c.toLowerCase().includes(alLower) || alLower.includes(c.toLowerCase())
        )
      ) {
        return true;
      }
      if (haystack.includes(alLower)) {
        return true;
      }

      return classKeywords.some(
        (group) =>
          group.allergyTerms.some((t) => alLower.includes(t) || t.includes(alLower)) &&
          group.drugTerms.some((dt) => new RegExp(`\\b${dt}`, 'i').test(haystack))
      );
    });
  }

  private parseFrequencyPerDay(frequency?: string, fallbackHours?: number): number {
    const f = (frequency || '').trim().toLowerCase();
    if (!f) {
      return fallbackHours && fallbackHours > 0 ? Math.max(1, Math.round(24 / fallbackHours)) : 1;
    }

    // Numeric schedule like 1-0-1, 1-1-1, 1-1-1-1
    const dashMatch = f.match(/\b(\d+)\s*-\s*(\d+)\s*-\s*(\d+)(?:\s*-\s*(\d+))?\b/);
    if (dashMatch) {
      const slots = [dashMatch[1], dashMatch[2], dashMatch[3], dashMatch[4]]
        .filter((x) => x !== undefined)
        .map((x) => parseInt(x, 10));
      const nonZeroCount = slots.filter((n) => n > 0).length;
      if (nonZeroCount > 0) return nonZeroCount;
    }

    // q6h, q8h, q12h, q24h, every 6 hours
    const qhMatch = f.match(/\bq\s*(\d+)\s*h\b|every\s*(\d+)\s*(?:hr|hrs|hour|hours)/);
    if (qhMatch) {
      const hrs = parseFloat(qhMatch[1] || qhMatch[2]);
      if (hrs > 0 && hrs <= 24) return Math.max(1, Math.round(24 / hrs));
    }

    const timesMatch = f.match(/(\d+)\s*(?:times|x)\s*(?:daily|a\s*day|\/day)/);
    if (timesMatch) {
      const count = parseInt(timesMatch[1], 10);
      if (count > 0) return count;
    }

    if (/\b(qid|qds|four times)\b/.test(f)) return 4;
    if (/\b(tds|tid|thrice|three times)\b/.test(f)) return 3;
    if (/\b(bd|bid|twice)\b/.test(f)) return 2;
    if (/\b(od|once|hs|night|bedtime|qam|qpm|stat|single)\b/.test(f)) return 1;

    return fallbackHours && fallbackHours > 0 ? Math.max(1, Math.round(24 / fallbackHours)) : 1;
  }

  private parseStrengthMg(strength?: string, genericKey?: string): number {
    if (!strength) return 0;
    const s = strength.trim().toLowerCase();

    // Handle Augmentin / co-amoxiclav component ratio (per amoxicillin component)
    if (genericKey && genericKey.includes('amoxicillin') && genericKey.includes('clavulan')) {
      const mgMatch = s.match(/(\d+(?:\.\d+)?)\s*mg/);
      if (mgMatch) {
        const val = parseFloat(mgMatch[1]);
        if (Math.abs(val - 625) < 1) return 500;
        if (Math.abs(val - 1000) < 1) return 875;
        if (Math.abs(val - 375) < 1) return 250;
        if (Math.abs(val - 228.5) < 1) return 200;
        if (Math.abs(val - 457) < 1) return 400;
        return val;
      }
    }

    // Handle multi-component combination tablets like Montelukast + Levocetirizine (10mg/5mg)
    if (genericKey && s.includes('/') && !s.includes('ml')) {
      const parts = s.split('/');
      if (genericKey.includes('levocetirizine') && parts[1]) {
        const secondMatch = parts[1].match(/(\d+(?:\.\d+)?)\s*mg/);
        if (secondMatch) return parseFloat(secondMatch[1]);
      }
    }

    const mgMatch = s.match(/(\d+(?:\.\d+)?)\s*mg/);
    if (mgMatch) return parseFloat(mgMatch[1]);

    const gMatch = s.match(/(\d+(?:\.\d+)?)\s*(?:gm|g)\b/);
    if (gMatch) return parseFloat(gMatch[1]) * 1000;

    const mcgMatch = s.match(/(\d+(?:\.\d+)?)\s*mcg/);
    if (mcgMatch) return parseFloat(mcgMatch[1]) / 1000;

    return 0;
  }

  private buildUnitConversionHint(
    minSingleMg: number,
    maxSingleMg: number,
    strength?: string,
    form?: string
  ): string {
    if (!strength) return '';
    const liquidMatch = strength.toLowerCase().match(/(\d+(?:\.\d+)?)\s*mg\s*\/\s*(\d+(?:\.\d+)?)\s*ml/);
    if (liquidMatch) {
      const mgPerUnit = parseFloat(liquidMatch[1]);
      const mlUnit = parseFloat(liquidMatch[2]);
      if (mgPerUnit > 0 && mlUnit > 0) {
        const minMl = ((minSingleMg / mgPerUnit) * mlUnit).toFixed(1);
        const maxMl = ((maxSingleMg / mgPerUnit) * mlUnit).toFixed(1);
        return minMl === maxMl ? ` (~${minMl} ml)` : ` (~${minMl}–${maxMl} ml)`;
      }
    }
    const mgMatch = strength.toLowerCase().match(/(\d+(?:\.\d+)?)\s*mg/);
    if (mgMatch && form && /tablet|capsule/i.test(form)) {
      const tabMg = parseFloat(mgMatch[1]);
      if (tabMg > 0) {
        const minTabs = (minSingleMg / tabMg).toFixed(2).replace(/\.?0+$/, '');
        const maxTabs = (maxSingleMg / tabMg).toFixed(2).replace(/\.?0+$/, '');
        return minTabs === maxTabs ? ` (~${minTabs} tab)` : ` (~${minTabs}–${maxTabs} tab)`;
      }
    }
    return '';
  }

  // Helper: Extract dose in mg from dose string + strength
  private extractDoseMg(doseString: string, strength?: string, genericKey?: string): number {
    const d = (doseString || '').trim().toLowerCase();
    if (!d) return 0;

    // Direct mg value (e.g., "650 mg", "1000mg")
    const mgMatch = d.match(/(\d+(?:\.\d+)?)\s*mg\b/);
    if (mgMatch) {
      const rawMg = parseFloat(mgMatch[1]);
      if (genericKey && genericKey.includes('amoxicillin') && genericKey.includes('clavulan')) {
        if (Math.abs(rawMg - 625) < 1) return 500;
        if (Math.abs(rawMg - 1000) < 1) return 875;
        if (Math.abs(rawMg - 375) < 1) return 250;
      }
      return rawMg;
    }

    // Direct g / gm value (e.g., "1 g", "1.5 gm")
    const gMatch = d.match(/(\d+(?:\.\d+)?)\s*(?:gm|g)\b/);
    if (gMatch) return parseFloat(gMatch[1]) * 1000;

    // Direct mcg value
    const mcgMatch = d.match(/(\d+(?:\.\d+)?)\s*mcg\b/);
    if (mcgMatch) return parseFloat(mcgMatch[1]) / 1000;

    // Liquid ml dose paired with mg/ml strength (e.g., "5 ml" with "250mg/5ml")
    const mlMatch = d.match(/(\d+(?:\.\d+)?)\s*ml\b/);
    if (mlMatch && strength) {
      const liquidMatch = strength.toLowerCase().match(/(\d+(?:\.\d+)?)\s*mg\s*\/\s*(\d+(?:\.\d+)?)\s*ml/);
      if (liquidMatch) {
        const mlDose = parseFloat(mlMatch[1]);
        const strMg = parseFloat(liquidMatch[1]);
        const strMl = parseFloat(liquidMatch[2]);
        if (strMl > 0) return Number(((mlDose / strMl) * strMg).toFixed(2));
      }
    }

    // Tablet/capsule count or fraction (e.g. "2 tab", "1/2 tab", "1-2 tabs")
    if (strength && !/\b(sachet|puff|drop|apply|local)\b/.test(d)) {
      const strengthMg = this.parseStrengthMg(strength, genericKey);
      if (strengthMg > 0) {
        const rangeMatch = d.match(/(\d+(?:\.\d+)?)\s*(?:-|to)\s*(\d+(?:\.\d+)?)/);
        if (rangeMatch) {
          return Number((strengthMg * parseFloat(rangeMatch[2])).toFixed(2));
        }
        const qtyMatch = d.match(/(\d+(?:\.\d+)?(?:\/\d+)?)/);
        if (qtyMatch) {
          const qtyStr = qtyMatch[1];
          let qty = 0;
          if (qtyStr.includes('/')) {
            const [num, den] = qtyStr.split('/').map(parseFloat);
            qty = den !== 0 ? num / den : 0;
          } else {
            qty = parseFloat(qtyStr);
          }
          if (qty > 0) return Number((strengthMg * qty).toFixed(2));
        }
      }
    }

    return 0;
  }

  // Helper: Get patient weight in kg from patient MRN
  private getPatientWeightFromMRN(patientMrn: string): number {
    const patient = this.patients.find((p) => p.mrn.toLowerCase() === patientMrn.toLowerCase());
    if (patient) {
      const latestVisitWithWeight = [...this.visits]
        .filter((v) => v.patientId === patient.id && v.caseSheet?.vitals?.weight)
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0];
      if (latestVisitWithWeight?.caseSheet?.vitals?.weight) {
        const parsed = parseFloat(latestVisitWithWeight.caseSheet.vitals.weight);
        if (!Number.isNaN(parsed) && parsed > 0) return parsed;
      }
    }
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
    const patient = this.patients.find((p) => p.mrn.toLowerCase() === patientMrn.toLowerCase());
    if (patient) {
      return Math.round(patient.age * 12);
    }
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
