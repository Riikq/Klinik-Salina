-- =====================================================================
-- 03_medication.sql : Medication and its workflow resources
-- Depends on: 00_common, 01_administration, 02_clinical
-- =====================================================================
CREATE SCHEMA IF NOT EXISTS medication;
SET search_path = medication, common, public;

CREATE TABLE medication (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code             text,  -- RxNorm
  status           text CHECK (status IN ('active','inactive','entered-in-error')),
  form             text,
  manufacturer_id  uuid REFERENCES administration.organization(id),
  amount           numeric,
  lot_number       text,
  expiration_date  date,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  version_id       int NOT NULL DEFAULT 1
);

CREATE TABLE medication_ingredient (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  medication_id  uuid NOT NULL REFERENCES medication(id) ON DELETE CASCADE,
  item_code      text,
  strength       numeric,
  is_active      boolean
);

CREATE TABLE medication_request (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id           uuid NOT NULL REFERENCES administration.patient(id),
  medication_id        uuid NOT NULL REFERENCES medication(id),
  encounter_id         uuid REFERENCES clinical.encounter(id),
  requester_id         uuid REFERENCES administration.practitioner(id),
  reason_condition_id  uuid REFERENCES clinical.condition(id),
  status               text NOT NULL CHECK (status IN ('active','on-hold','cancelled','completed','entered-in-error','stopped','draft','unknown')),
  intent               text NOT NULL CHECK (intent IN ('proposal','plan','order','original-order','reflex-order','filler-order','instance-order','option')),
  priority             text CHECK (priority IN ('routine','urgent','asap','stat')),
  authored_on          timestamptz,
  dosage_text          text,
  dose_quantity        numeric,
  route                text,
  frequency            int,
  period               numeric,
  period_unit          text,
  dispense_quantity    numeric,
  refills_allowed      int,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  version_id           int NOT NULL DEFAULT 1
);

CREATE TABLE medication_dispense (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id            uuid NOT NULL REFERENCES administration.patient(id),
  medication_id         uuid NOT NULL REFERENCES medication(id),
  medication_request_id uuid REFERENCES medication_request(id),
  performer_id          uuid REFERENCES administration.practitioner(id),
  status                text NOT NULL,
  quantity              numeric,
  days_supply           int,
  when_prepared         timestamptz,
  when_handed_over      timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  version_id            int NOT NULL DEFAULT 1
);

CREATE TABLE medication_administration (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id            uuid NOT NULL REFERENCES administration.patient(id),
  medication_id         uuid NOT NULL REFERENCES medication(id),
  encounter_id          uuid REFERENCES clinical.encounter(id),
  medication_request_id uuid REFERENCES medication_request(id),
  performer_id          uuid REFERENCES administration.practitioner(id),
  status                text NOT NULL,
  effective_datetime    timestamptz,
  dose_value            numeric,
  dose_unit             text,
  route                 text,
  site                  text,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  version_id            int NOT NULL DEFAULT 1
);

CREATE TABLE medication_statement (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id             uuid NOT NULL REFERENCES administration.patient(id),
  medication_id          uuid NOT NULL REFERENCES medication(id),
  information_source_id  uuid REFERENCES administration.practitioner(id),
  status                 text NOT NULL,
  effective_start        timestamptz,
  effective_end          timestamptz,
  date_asserted          timestamptz,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  version_id             int NOT NULL DEFAULT 1
);

-- Indexes
CREATE INDEX ix_med_code          ON medication(code);
CREATE INDEX ix_med_ing_med       ON medication_ingredient(medication_id);
CREATE INDEX ix_medreq_patient    ON medication_request(patient_id);
CREATE INDEX ix_medreq_med        ON medication_request(medication_id);
CREATE INDEX ix_medreq_encounter  ON medication_request(encounter_id);
CREATE INDEX ix_meddisp_patient   ON medication_dispense(patient_id);
CREATE INDEX ix_meddisp_req       ON medication_dispense(medication_request_id);
CREATE INDEX ix_medadm_patient    ON medication_administration(patient_id);
CREATE INDEX ix_medadm_req        ON medication_administration(medication_request_id);
CREATE INDEX ix_medstmt_patient   ON medication_statement(patient_id);

SELECT common.attach_audit_triggers('medication');
