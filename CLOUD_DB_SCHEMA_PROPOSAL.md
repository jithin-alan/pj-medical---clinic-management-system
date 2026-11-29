# Cloud Database Schema Proposal

**Target Stack:** PostgreSQL (recommended: Supabase, Neon, or PlanetScale for managed serverless Postgres)  
**Current Stack:** React 19 + TypeScript + Express + Vite, in-memory `ClinicDataStore` with SSE

---

## Design Principles

1. **Preserve existing TypeScript types** — tables mirror `src/types.ts` interfaces
2. **Add safety-engine tables** — pediatric dosing, brand↔generic master, safety cache, override audit
3. **Support sync job** — pharmacy stock → brand_generic_master (immediate new, nightly edits, catch-up)
4. **Free-tier friendly** — single Postgres instance, no separate Redis/cache layer needed initially

---

## Core Clinical Tables (1:1 from current types)

### `patients`
```sql
CREATE TABLE patients (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mrn          VARCHAR(20) UNIQUE NOT NULL,          -- PJ-000001
  name         VARCHAR(100) NOT NULL,
  age          SMALLINT NOT NULL,
  sex          VARCHAR(10) NOT NULL CHECK (sex IN ('Male','Female','Other')),
  phone        VARCHAR(20) NOT NULL,
  allergies    TEXT[] DEFAULT '{}',                  -- JSON array in current code
  past_history TEXT NOT NULL DEFAULT '',             -- chronic conditions
  registered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  discount_type VARCHAR(20),                        -- 'percentage' | 'fixed'
  discount_value NUMERIC(10,2),
  discount_reason TEXT,
  discount_granted_by VARCHAR(100),
  discount_granted_at TIMESTAMPTZ,
  discount_remaining_uses INT,
  follow_up_until DATE,
  last_consultation_date DATE
);
CREATE INDEX idx_patients_phone ON patients(phone);
CREATE INDEX idx_patients_mrn ON patients(mrn);
```

### `doctors`
```sql
CREATE TABLE doctors (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                  VARCHAR(100) NOT NULL,
  specialty             VARCHAR(100),
  qualification         VARCHAR(200),
  registration_number   VARCHAR(100),
  token_prefix          VARCHAR(10) NOT NULL,
  consultation_fee      NUMERIC(10,2) NOT NULL,
  shift                 VARCHAR(20),
  start_time            TIME,
  end_time              TIME,
  working_days          VARCHAR(10)[],              -- ['Mon','Tue',...]
  room_id               UUID REFERENCES rooms(id)
);
```

### `rooms`
```sql
CREATE TABLE rooms (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                    VARCHAR(50) NOT NULL,
  occupied_by_doctor_id   UUID REFERENCES doctors(id),
  occupied_by_doctor_name VARCHAR(100),
  current_token_number    VARCHAR(20),
  occupied_at             TIMESTAMPTZ
);
```

### `visits` (TokenVisit)
```sql
CREATE TABLE visits (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_number            VARCHAR(20) NOT NULL,
  patient_id              UUID NOT NULL REFERENCES patients(id),
  doctor_id               UUID NOT NULL REFERENCES doctors(id),
  reason                  TEXT,
  fee                     NUMERIC(10,2) NOT NULL,
  payment_method          VARCHAR(10) NOT NULL CHECK (payment_method IN ('cash','upi','card')),
  upi_ref                 VARCHAR(100),
  cashier_name            VARCHAR(100),
  shift                   VARCHAR(20) NOT NULL,
  timestamp               TIMESTAMPTZ NOT NULL DEFAULT now(),
  status                  VARCHAR(30) NOT NULL,       -- PatientStage enum
  assigned_room           VARCHAR(50),
  called_at               TIMESTAMPTZ,
  completed_at            TIMESTAMPTZ,
  consultation_receipt_no VARCHAR(50),
  procedure_bill_id       VARCHAR(50),
  pharmacy_bill_id        VARCHAR(50),
  print_count             INT DEFAULT 0,
  last_printed_at         TIMESTAMPTZ,
  is_follow_up            BOOLEAN DEFAULT false,
  follow_up_free_until    DATE
);
CREATE INDEX idx_visits_patient ON visits(patient_id);
CREATE INDEX idx_visits_doctor_date ON visits(doctor_id, timestamp);
CREATE INDEX idx_visits_status ON visits(status);
```

### `case_sheets`
```sql
CREATE TABLE case_sheets (
  visit_id              UUID PRIMARY KEY REFERENCES visits(id) ON DELETE CASCADE,
  chief_complaint       TEXT,
  history               TEXT,
  past_history          TEXT,                         -- visit-specific snapshot
  vitals_bp             VARCHAR(20),
  vitals_pulse          VARCHAR(20),
  vitals_temp           VARCHAR(20),
  vitals_spo2           VARCHAR(20),
  vitals_weight         VARCHAR(20),
  vitals_respiratory_rate VARCHAR(20),
  examination           TEXT,
  diagnosis             TEXT,
  plan                  TEXT,
  allergy_reason_override TEXT,
  saved_at              TIMESTAMPTZ
);
```

### `prescriptions`
```sql
CREATE TABLE prescriptions (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id                UUID NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
  drug_id                 UUID REFERENCES drugs(id),
  drug_name               VARCHAR(200) NOT NULL,
  generic_name            VARCHAR(200),
  strength                VARCHAR(50),
  form                    VARCHAR(50),
  dose                    VARCHAR(100),
  frequency               VARCHAR(100),
  duration                VARCHAR(100),
  instructions            TEXT,
  is_outside_medicine     BOOLEAN DEFAULT false,
  unit_price              NUMERIC(10,2),
  qty_to_dispense         INT,
  qty_dispensed           INT DEFAULT 0,
  dispensed               BOOLEAN DEFAULT false,
  dispensed_at            TIMESTAMPTZ,
  dispensed_by            VARCHAR(100),
  dispensed_batch_number  VARCHAR(50),
  dispensed_batch_expiry  DATE,
  allergy_warning_ignored BOOLEAN DEFAULT false,
  allergy_warning_reason  TEXT
);
CREATE INDEX idx_prescriptions_visit ON prescriptions(visit_id);
CREATE INDEX idx_prescriptions_drug ON prescriptions(drug_id);
```

### `procedure_orders`
```sql
CREATE TABLE procedure_orders (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id        UUID NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
  procedure_id    UUID REFERENCES procedures(id),
  name            VARCHAR(200) NOT NULL,
  unit_price      NUMERIC(10,2),
  qty             INT NOT NULL DEFAULT 1,
  total_price     NUMERIC(10,2),
  notes           TEXT,
  status          VARCHAR(20) NOT NULL DEFAULT 'UNBILLED',  -- UNBILLED | BILLED | GIVEN
  bill_invoice_no VARCHAR(50),
  billed          BOOLEAN DEFAULT false,
  nurse_given     BOOLEAN DEFAULT false,
  nurse_given_at  TIMESTAMPTZ,
  nurse_name      VARCHAR(100),
  nurse_note      TEXT
);
CREATE INDEX idx_proc_orders_visit ON procedure_orders(visit_id);
```

### `lab_orders`
```sql
CREATE TABLE lab_orders (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id            UUID NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
  lab_test_id         UUID REFERENCES lab_tests(id),
  name                VARCHAR(200) NOT NULL,
  unit_price          NUMERIC(10,2),
  qty                 INT NOT NULL DEFAULT 1,
  total_price         NUMERIC(10,2),
  notes               TEXT,
  status              VARCHAR(20) NOT NULL DEFAULT 'UNBILLED',  -- UNBILLED | BILLED | COLLECTED | REPORTED
  bill_invoice_no     VARCHAR(50),
  billed              BOOLEAN DEFAULT false,
  collected           BOOLEAN DEFAULT false,
  reported            BOOLEAN DEFAULT false,
  result_summary      TEXT,
  result_attachment   TEXT,
  reported_at         TIMESTAMPTZ,
  reported_by         VARCHAR(100)
);
CREATE INDEX idx_lab_orders_visit ON lab_orders(visit_id);
```

---

## Pharmacy & Inventory Tables

### `drugs` (DrugItem)
```sql
CREATE TABLE drugs (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                    VARCHAR(200) NOT NULL,       -- brand name (e.g., "Dolo 650")
  generic_name            VARCHAR(200) NOT NULL,       -- e.g., "Paracetamol"
  strength                VARCHAR(50),
  form                    VARCHAR(30) NOT NULL,
  unit_price              NUMERIC(10,2) NOT NULL,
  reorder_level           INT NOT NULL,
  allergy_class           VARCHAR(100),
  contraindicated_allergies TEXT[] DEFAULT '{}',
  created_at              TIMESTAMPTZ DEFAULT now(),
  updated_at              TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_drugs_generic ON drugs(generic_name);
CREATE INDEX idx_drugs_name ON drugs(name);
```

### `drug_batches`
```sql
CREATE TABLE drug_batches (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  drug_id         UUID NOT NULL REFERENCES drugs(id) ON DELETE CASCADE,
  batch_number    VARCHAR(50) NOT NULL,
  expiry_date     DATE NOT NULL,
  quantity        INT NOT NULL DEFAULT 0,
  purchase_price  NUMERIC(10,2),
  supplier        VARCHAR(200),
  date_received   DATE,
  status          VARCHAR(20) DEFAULT 'active',       -- active | depleted | expired | written_off
  is_written_off  BOOLEAN DEFAULT false,
  write_off_reason TEXT,
  write_off_date   TIMESTAMPTZ,
  write_off_quantity INT,
  write_off_value  NUMERIC(10,2)
);
CREATE INDEX idx_batches_drug_expiry ON drug_batches(drug_id, expiry_date);
CREATE INDEX idx_batches_fefo ON drug_batches(drug_id, expiry_date) WHERE quantity > 0 AND NOT is_written_off AND expiry_date >= CURRENT_DATE;
```

---

## NEW: Safety Engine Tables

### `pediatric_dosing_rules` (your 20-40 curated drugs + fallback)
```sql
CREATE TABLE pediatric_dosing_rules (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  generic_name          VARCHAR(200) NOT NULL,       -- normalized key for lookup
  brand_names           TEXT[] DEFAULT '{}',         -- known brands for this generic
  dose_mg_per_kg_min    NUMERIC(8,3),
  dose_mg_per_kg_max    NUMERIC(8,3),
  frequency_hours       INT,                         -- q6h = 6, q8h = 8, q12h = 12, q24h = 24
  max_dose_per_day_mg   NUMERIC(10,2),
  max_single_dose_mg    NUMERIC(10,2),
  min_age_months        INT,                         -- e.g., 3 for ibuprofen
  max_age_years         INT DEFAULT 14,              -- pediatric cutoff <15
  weight_band_kg_min    NUMERIC(5,2),
  weight_band_kg_max    NUMERIC(5,2),
  age_band_notes        TEXT,                        -- for banded drugs: "2-5y: 4mg | 6-14y: 5mg"
  dosing_type           VARCHAR(30) NOT NULL,        -- 'weight_based' | 'age_banded' | 'weight_banded' | 'event_based'
  route                 VARCHAR(30) DEFAULT 'oral',  -- oral, IV, neb, PR, topical
  notes                 TEXT,
  source                VARCHAR(50) DEFAULT 'curated', -- 'curated' | 'openfda' | 'who'
  is_active             BOOLEAN DEFAULT true,
  created_at            TIMESTAMPTZ DEFAULT now(),
  updated_at            TIMESTAMPTZ DEFAULT now(),
  UNIQUE (generic_name, dosing_type, route)
);
CREATE INDEX idx_pediatric_generic ON pediatric_dosing_rules(generic_name);
```

### `brand_generic_master` (seeded at pharmacy setup, synced nightly — brand+generic only)
```sql
CREATE TABLE brand_generic_master (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_name      VARCHAR(200) NOT NULL,             -- exact name from pharmacy stock
  generic_name    VARCHAR(200) NOT NULL,
  source          VARCHAR(20) DEFAULT 'pharmacy',    -- 'pharmacy' | 'manual' | 'openfda'
  last_synced_at  TIMESTAMPTZ DEFAULT now(),
  created_at      TIMESTAMPTZ DEFAULT now(),
  UNIQUE (brand_name, generic_name)
);
CREATE INDEX idx_bgm_generic ON brand_generic_master(generic_name);
CREATE INDEX idx_bgm_brand ON brand_generic_master(brand_name);
```

### `drug_safety_cache` (openFDA/RxNav responses cached to avoid re-fetching)
```sql
CREATE TABLE drug_safety_cache (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  generic_name            VARCHAR(200) NOT NULL,
  rxnorm_cui              VARCHAR(20),               -- RxNav concept unique identifier
  openfda_data            JSONB,                     -- full FDA label sections
  contraindications       TEXT[],                    -- parsed conditions
  boxed_warnings          TEXT[],
  warnings_precautions    TEXT[],
  drug_interactions       TEXT[],                    -- RxNav interaction pairs
  pediatric_dosing_text   TEXT,                      -- raw FDA dosing text
  renal_adjustment_text   TEXT,
  hepatic_adjustment_text TEXT,
  fetched_at              TIMESTAMPTZ DEFAULT now(),
  expires_at              TIMESTAMPTZ,               -- cache TTL (e.g., 30 days)
  UNIQUE (generic_name)
);
CREATE INDEX idx_safety_generic ON drug_safety_cache(generic_name);
CREATE INDEX idx_safety_expiry ON drug_safety_cache(expires_at) WHERE expires_at IS NOT NULL;
```

### `safety_override_audit` (soft-rule overrides: drug + timestamp + user only)
```sql
CREATE TABLE safety_override_audit (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id            UUID NOT NULL REFERENCES visits(id),
  prescription_id     UUID REFERENCES prescriptions(id),
  generic_name        VARCHAR(200) NOT NULL,
  brand_name          VARCHAR(200),
  rule_type           VARCHAR(50) NOT NULL,          -- 'contraindication' | 'interaction' | 'pediatric_dose' | 'lab_range' | 'allergy' | 'renal'
  rule_detail         TEXT NOT NULL,                 -- human-readable description
  patient_age         INT,
  patient_weight_kg   NUMERIC(5,2),
  overridden_by       VARCHAR(100) NOT NULL,         -- doctor name
  overridden_at       TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_override_visit ON safety_override_audit(visit_id);
CREATE INDEX idx_override_generic ON safety_override_audit(generic_name);
CREATE INDEX idx_override_date ON safety_override_audit(overridden_at);
```

---

## Billing & Audit Tables (existing, lightly adapted)

### `bills`
```sql
CREATE TABLE bills (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_no              VARCHAR(50) UNIQUE NOT NULL,
  type                    VARCHAR(20) NOT NULL,      -- consultation | procedure | pharmacy | lab
  visit_id                UUID REFERENCES visits(id),
  patient_id              UUID NOT NULL REFERENCES patients(id),
  patient_name            VARCHAR(100) NOT NULL,
  patient_mrn             VARCHAR(20) NOT NULL,
  doctor_id               UUID REFERENCES doctors(id),
  items_json              JSONB NOT NULL,            -- BillItem[]
  subtotal                NUMERIC(12,2) NOT NULL,
  discount_amount         NUMERIC(12,2) DEFAULT 0,
  discount_reason         TEXT,
  tax                     NUMERIC(12,2) DEFAULT 0,
  total                   NUMERIC(12,2) NOT NULL,
  amount_paid             NUMERIC(12,2) DEFAULT 0,
  balance_due             NUMERIC(12,2) DEFAULT 0,
  payment_method          VARCHAR(10) NOT NULL,
  payment_allocations     JSONB DEFAULT '[]',
  upi_ref                 VARCHAR(100),
  cashier_name            VARCHAR(100),
  shift                   VARCHAR(20) NOT NULL,
  timestamp               TIMESTAMPTZ NOT NULL DEFAULT now(),
  finalized_at            TIMESTAMPTZ,
  status                  VARCHAR(30) NOT NULL,      -- draft | finalized | paid | partially_paid | refunded | voided | cancelled
  amendments              JSONB DEFAULT '[]',
  refunds                 JSONB DEFAULT '[]',
  void_reason             TEXT,
  void_approved_by        VARCHAR(100),
  void_timestamp          TIMESTAMPTZ,
  stock_deductions        JSONB DEFAULT '[]',
  print_count             INT DEFAULT 0,
  last_printed_at         TIMESTAMPTZ
);
CREATE INDEX idx_bills_patient ON bills(patient_id);
CREATE INDEX idx_bills_visit ON bills(visit_id);
CREATE INDEX idx_bills_invoice ON bills(invoice_no);
```

### `audit_logs`
```sql
CREATE TABLE audit_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  timestamp       TIMESTAMPTZ NOT NULL DEFAULT now(),
  role            VARCHAR(30) NOT NULL,
  user_name       VARCHAR(100) NOT NULL,
  user_role       VARCHAR(30),
  user_id         UUID,
  action          VARCHAR(50) NOT NULL,
  target_entity   VARCHAR(200) NOT NULL,
  patient_mrn     VARCHAR(20),
  before_value    JSONB,
  after_value     JSONB,
  details         TEXT NOT NULL
);
CREATE INDEX idx_audit_timestamp ON audit_logs(timestamp);
CREATE INDEX idx_audit_patient ON audit_logs(patient_mrn);
CREATE INDEX idx_audit_action ON audit_logs(action);
```

---

## Sync Job: Pharmacy Stock → Brand Generic Master

**Schedule:** Nightly at 20:00 (configurable) + immediate on new brand insert

```sql
-- Upsert new brands immediately when added to drugs table
CREATE OR REPLACE FUNCTION sync_brand_to_master()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO brand_generic_master (brand_name, generic_name, source)
  VALUES (NEW.name, NEW.generic_name, 'pharmacy')
  ON CONFLICT (brand_name, generic_name) DO UPDATE SET
    generic_name = EXCLUDED.generic_name,
    last_synced_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_drugs_sync_master
AFTER INSERT OR UPDATE ON drugs
FOR EACH ROW EXECUTE FUNCTION sync_brand_to_master();

-- Nightly catch-up: reconcile any drift (edits to existing drugs)
-- Run via pg_cron or external scheduler at 20:00
INSERT INTO brand_generic_master (brand_name, generic_name, source)
SELECT name, generic_name, 'pharmacy'
FROM drugs
ON CONFLICT (brand_name, generic_name) DO UPDATE SET
  generic_name = EXCLUDED.generic_name,
  last_synced_at = now();
```

---

## Integration Points in Current `dataStore.ts`

| Current Method | Cloud DB Replacement |
|----------------|---------------------|
| `clinicStore.drugs` array | `SELECT * FROM drugs` + `brand_generic_master` join on (brand_name=name, generic_name) |
| `clinicStore.getDrugStock()` | `SELECT SUM(quantity) FROM drug_batches WHERE drug_id = $1 AND ...` |
| `clinicStore.getNextFefoBatch()` | `SELECT * FROM drug_batches WHERE drug_id = $1 AND quantity > 0 AND expiry_date >= CURRENT_DATE ORDER BY expiry_date LIMIT 1` |
| `clinicStore.addAuditLog()` | `INSERT INTO audit_logs ...` |
| `clinicStore.broadcastUpdate()` | Keep SSE; DB is source of truth, SSE pushes deltas |
| **NEW: Safety check on prescription save** | Call `safetyEngine.check(visit, patient, prescriptions)` → returns warnings array → if non-empty, return to frontend for modal; on "Save Anyway", insert into `safety_override_audit` |

---

## Recommended Hosting (Free Tier Friendly)

| Provider | Free Tier | Notes |
|----------|-----------|-------|
| **Supabase** | 500 MB DB, 2 GB bandwidth, 50 MAU | Postgres + Auth + Realtime (can replace SSE) |
| **Neon** | 512 MB storage, 100 GB transfer | Serverless, auto-suspend, branchable |
| **PlanetScale** | 1 DB, 5 GB storage, 1 billion reads | MySQL-compatible; would need dialect adjust |
| **Railway** | $5 credit/mo (≈ small Postgres) | Simple, but not perpetually free |

**Recommendation:** **Supabase** — Postgres-native, built-in Realtime can replace your SSE layer, generous free tier, TypeScript client (`@supabase/supabase-js`) fits your stack.

---

## Migration Path

1. **Provision Supabase project** → get connection string
2. **Run schema** (above) via Supabase SQL editor or migration tool
3. **Seed** `drugs`, `brand_generic_master` from your `INITIAL_DRUGS` + your pharmacy setup CSV
4. **Seed** `pediatric_dosing_rules` from your 43-drug Python data (convert to INSERTs)
5. **Adapt `dataStore.ts`** → replace array operations with Supabase client calls, keep same public API
6. **Move SSE → Supabase Realtime** (optional, or keep SSE reading from DB)
7. **Deploy** — frontend unchanged, backend points to cloud DB

---

## Next Steps (awaiting your input)

1. **Brand↔Generic seed data** — you'll provide during pharmacy setup (CSV or manual entry)
2. **Confirm pediatric 43-drug list** — I have the DOSING_DATA + BANDED_DATA; need your sign-off to seed
3. **Choose cloud provider** — Supabase recommended; confirm or suggest alternative
4. **Safety engine implementation** — once DB is live, I'll build the `safetyEngine.ts` module that:
   - Maps prescribed `generic_name` → `pediatric_dosing_rules`
   - Calls openFDA (cached in `drug_safety_cache`) for contraindications/interactions
   - Calls RxNav for drug-drug interactions
   - Checks labs only if `labOrders` exist + results reported + out of range
   - Returns unified warning list for the modal