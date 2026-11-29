-- Pediatric Dosing Rules Seed Data
-- Generated from pediatric_dosing_data.py (37 weight-based) + pediatric_dosing_banded.py (6 age/weight-banded)
-- Total: 43 drugs
-- Run this after creating the pediatric_dosing_rules table

-- ============================================
-- WEIGHT-BASED DRUGS (mg/kg)
-- ============================================

INSERT INTO pediatric_dosing_rules (generic_name, brand_names, dose_mg_per_kg_min, dose_mg_per_kg_max, frequency_hours, max_dose_per_day_mg, max_single_dose_mg, min_age_months, max_age_years, dosing_type, route, notes, source) VALUES
-- paracetamol
('paracetamol', ARRAY['Dolo 650','Calpol','Crocin','Pacimol','T98'], 10, 15, 6, 1000, 1000, 0, 14, 'weight_based', 'oral', 'Max 4 doses/day', 'curated'),

-- ibuprofen
('ibuprofen', ARRAY['Brufen','Ibugesic','Combiflam'], 5, 10, 8, 1200, 400, 3, 14, 'weight_based', 'oral', '<3mo avoid; hydrate', 'curated'),

-- cetirizine
('cetirizine', ARRAY['Cetzine','Zyrtec','Cetrizet'], 0.25, 0.25, 24, 10, 10, 6, 14, 'weight_based', 'oral', '6mo-2y: 2.5mg fixed', 'curated'),

-- chlorpheniramine
('chlorpheniramine', ARRAY['Piriton','CPM'], 0.35, 0.35, 6, 12, 4, 0, 14, 'weight_based', 'oral', 'q6-8h', 'curated'),

-- ondansetron (oral)
('ondansetron', ARRAY['Emeset','Ondem','Zofran','Vomistop'], 0.15, 0.15, 8, 8, 8, 0, 14, 'weight_based', 'oral', 'PRN', 'curated'),

-- prednisolone
('prednisolone', ARRAY['Wysolone','Omnacortil','Prednisolone'], 1, 2, 24, 60, 60, 0, 14, 'weight_based', 'oral', 'Short course', 'curated'),

-- levocetirizine
('levocetirizine', ARRAY['Levocet','Xyzal','Lecope'], 0.125, 0.125, 24, 5, 5, 6, 14, 'weight_based', 'oral', '6-12y max 5mg', 'curated'),

-- racecadotril
('racecadotril', ARRAY['Hidrasec','Racecadotril'], 1.5, 1.5, 8, NULL, NULL, 0, 14, 'weight_based', 'oral', 'Max 7 days; ~6 mg/kg/day', 'curated'),

-- cefixime
('cefixime', ARRAY['Taxim-O','Cefixime','Mahacef','Zifi'], 8, 8, 24, 400, 400, 0, 14, 'weight_based', 'oral', 'q24h (or q12h)', 'curated'),

-- hydroxyzine HCl
('hydroxyzine', ARRAY['Atarax','Hydroxyzine'], 1, 1, 6, NULL, NULL, 0, 14, 'weight_based', 'oral', 'PRN; ~4 mg/kg/day', 'curated'),

-- albendazole
('albendazole', ARRAY['Zentel','Albendazole','Bandex'], 10, 10, 0, 400, 400, 12, 14, 'weight_based', 'oral', 'Single dose; deworming; usually >1y', 'curated'),

-- amoxicillin
('amoxicillin', ARRAY['Amoxicillin','Mox','Novamox','Amoxil'], 20, 40, 8, 1500, 500, 0, 14, 'weight_based', 'oral', '80-90 mg/kg/day in AOM; q8h or q12h', 'curated'),

-- omeprazole
('omeprazole', ARRAY['Omez','Omeprazole','Losec','Ocid'], 0.7, 1, 24, 40, 20, 0, 14, 'weight_based', 'oral', 'Before meal', 'curated'),

-- esomeprazole
('esomeprazole', ARRAY['Nexium','Esomeprazole','Esonix'], 0.5, 1, 24, 40, 20, 0, 14, 'weight_based', 'oral', '', 'curated'),

-- pantoprazole
('pantoprazole', ARRAY['Pan 40','Pantoprazole','Pantocid','Pantop'], 0.6, 1.2, 24, 40, 40, 0, 14, 'weight_based', 'oral', 'Less peds data', 'curated'),

-- metronidazole
('metronidazole', ARRAY['Flagyl','Metrogyl','Metronidazole'], 7.5, 7.5, 8, 1600, 400, 0, 14, 'weight_based', 'oral', 'Avoid alcohol', 'curated'),

-- clarithromycin
('clarithromycin', ARRAY['Clarithromycin','Claribid','Klaricid'], 7.5, 15, 12, 1000, 500, 0, 14, 'weight_based', 'oral', 'Many interactions', 'curated'),

-- azithromycin
('azithromycin', ARRAY['Azee 500','Azithromycin','Azithral','Zithrox'], 10, 5, 24, 500, 500, 0, 14, 'weight_based', 'oral', 'Day 1: 10 mg/kg; Days 2-5: 5 mg/kg; 3-5 day course', 'curated'),

-- lactulose
('lactulose', ARRAY['Duphalac','Lactulose','Cremaffin'], 0.5, 1, 8, NULL, NULL, 0, 14, 'weight_based', 'oral', 'Titrate to stool; ~0.5 g/kg', 'curated'),

-- polyethylene glycol
('polyethylene glycol', ARRAY['MiraLAX','PEG','Laxopeg'], 0.2, 0.8, 24, NULL, NULL, 0, 14, 'weight_based', 'oral', 'Confirm product strength', 'curated'),

-- domperidone
('domperidone', ARRAY['Domstal','Domperidone','Perinorm'], 0.2, 0.4, 8, NULL, NULL, 0, 14, 'weight_based', 'oral', 'PRN; QT caution; ~1.2 mg/kg/day', 'curated'),

-- amoxicillin+clavulanic acid
('amoxicillin clavulanic acid', ARRAY['Augmentin 625','Augmentin','Clavam','Moxclav','Advent'], 20, 40, 8, NULL, NULL, 0, 14, 'weight_based', 'oral', 'Per amoxicillin component; ratio 7:1 vs 14:1 matters; q8-12h', 'curated'),

-- mefenamic acid
('mefenamic acid', ARRAY['Meftal','Mefenamic','Ponstan'], 6.25, 6.25, 6, 300, 100, 6, 14, 'weight_based', 'oral', '<6mo avoid', 'curated'),

-- pyrantel pamoate
('pyrantel pamoate', ARRAY['Pyrantel','Combantrin','Nemocid'], 11, 11, 0, 1000, 1000, 0, 14, 'weight_based', 'oral', 'Single dose; confirm base vs salt', 'curated'),

-- cefotaxime
('cefotaxime', ARRAY['Cefotaxime','Taxim','Cefotax'], 50, 50, 6, 2000, 2000, 0, 14, 'weight_based', 'IV', 'IV mostly; q6-8h', 'curated'),

-- acyclovir
('acyclovir', ARRAY['Acyclovir','Zovirax','Acivir','Herperax'], 10, 20, 8, 800, 800, 0, 14, 'weight_based', 'oral', 'Indication-dependent', 'curated'),

-- salbutamol
('salbutamol', ARRAY['Asthalin','Salbutamol','Levolin','Ventolin'], 0.1, 0.15, 4, NULL, NULL, 0, 14, 'weight_based', 'neb', 'Neb 2.5-5mg; oral vs neb differ; PRN', 'curated'),

-- ipratropium bromide
('ipratropium bromide', ARRAY['Ipravent','Ipratropium','Aerovent'], 0.25, 0.5, 4, NULL, NULL, 0, 14, 'weight_based', 'neb', '<20kg: 0.25mg; q20min x3 acute', 'curated'),

-- budesonide
('budesonide', ARRAY['Budecort','Budesonide','Pulmicort'], 0.5, 1, 12, 2, 1, 0, 14, 'weight_based', 'neb', 'Inhaled/nebulized; q12h or divided', 'curated'),

-- levosalbutamol
('levosalbutamol', ARRAY['Levolin','Levosalbutamol','Xopenex'], 0.1, 0.2, 4, NULL, NULL, 0, 14, 'weight_based', 'neb', 'R-isomer of salbutamol; usual 0.25-0.5mg neb; PRN', 'curated'),

-- hydrocortisone sodium succinate
('hydrocortisone', ARRAY['Hydrocortisone','Solu-Cortef','Cortiject'], 4, 4, 6, 200, 100, 0, 14, 'weight_based', 'IV', 'Stress dosing differs', 'curated'),

-- cefpodoxime
('cefpodoxime', ARRAY['Cepodem','Cefpodoxime','Cefoprox','Cefpodox'], 5, 10, 12, 400, 200, 0, 14, 'weight_based', 'oral', 'q12-24h', 'curated'),

-- cephalexin
('cephalexin', ARRAY['Cephalexin','Keflex','Ceporex','Sporidex'], 25, 50, 6, 2000, 500, 0, 14, 'weight_based', 'oral', 'q6-12h', 'curated'),

-- cefadroxil
('cefadroxil', ARRAY['Cefadroxil','Cefadrox','Duricef'], 15, 30, 12, 2000, 1000, 0, 14, 'weight_based', 'oral', 'q12-24h', 'curated'),

-- cefuroxime
('cefuroxime', ARRAY['Cefuroxime','Ceftum','Zinacef','Supacef'], 10, 15, 12, 1000, 500, 0, 14, 'weight_based', 'oral', 'Oral vs IV differ', 'curated'),

-- iron (elemental)
('iron', ARRAY['Ferrous sulfate','Ferrous fumarate','Iron','Fefol','Orofer'], 3, 6, 24, NULL, NULL, 0, 14, 'weight_based', 'oral', 'Salt strength varies; divided doses', 'curated'),

-- hyoscine butylbromide (Buscopan)
('hyoscine butylbromide', ARRAY['Buscopan','Hyoscine','Spasmindon','Hyospasmol'], 0.3, 0.4, 6, NULL, NULL, 0, 14, 'weight_based', 'oral', 'PRN', 'curated');

-- ============================================
-- AGE / WEIGHT-BANDED DRUGS
-- ============================================

INSERT INTO pediatric_dosing_rules (generic_name, brand_names, age_band_notes, dosing_type, route, notes, source) VALUES
-- montelukast
('montelukast', ARRAY['Montair LC','Montelukast','Montek LC','Lukast','Airz'], '2-5y: 4 mg | 6-14y: 5 mg | >=15y: 10 mg (q24h)', 'age_banded', 'oral', 'Once daily at night', 'curated'),

-- zinc
('zinc', ARRAY['Zinc','Zincovit','Zinconia','Zyncet'], '<6mo: 10 mg | >=6mo: 20 mg (q24h)', 'age_banded', 'oral', 'Age/indication-based', 'curated'),

-- ORS (Oral Rehydration Salts)
('oral rehydration salts', ARRAY['Electral','ORS','Enerzal','Pedialyte','Rebalanz'], '10 mL/kg per loose stool; 5 mL/kg per vomit', 'event_based', 'oral', 'Event-based, not mg/kg', 'curated'),

-- simethicone + dill + fennel (Colicaid)
('simethicone dill fennel', ARRAY['Colicaid','Colimex','Gripe Water','Neopeptine'], 'Per Colicaid label (drops, by age)', 'age_banded', 'oral', 'Combination - label dosing', 'curated'),

-- oseltamivir
('oseltamivir', ARRAY['Tamiflu','Oseltamivir','Fluvir','Antiflu'], '<=15kg: 30 | >15-23: 45 | >23-40: 60 | >40: 75 mg (q12h)', 'weight_banded', 'oral', 'Weight-banded; q12h x 5 days', 'curated'),

-- glycerine suppository
('glycerine suppository', ARRAY['Glycerine suppository','Glycerol suppository','Babylax','Relax'], '1 suppository PR once (as needed)', 'age_banded', 'PR', 'Age-appropriate size; PR use', 'curated');

-- ============================================
-- Verification query
-- ============================================
-- SELECT generic_name, dosing_type, dose_mg_per_kg_min, dose_mg_per_kg_max, frequency_hours, age_band_notes
-- FROM pediatric_dosing_rules
-- ORDER BY dosing_type, generic_name;