-- =====================================================================
-- 02_clinical.sql : Encounter, Condition, Observation, Procedure, ...
-- Depends on: 00_common, 01_administration
-- Forward references to diagnostics (appointment, specimen, service_request)
-- are added in 90_cross_module_fks.sql
-- =====================================================================
CREATE SCHEMA IF NOT EXISTS clinical;
SET search_path = clinical, common, public;

CREATE TABLE encounter (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id            uuid NOT NULL REFERENCES administration.patient(id),
  service_provider_id   uuid REFERENCES administration.organization(id),
  appointment_id        uuid,  -- FK -> diagnostics.appointment (see 90_)
  status                text NOT NULL CHECK (status IN ('planned','arrived','triaged','in-progress','onleave','finished','cancelled','entered-in-error','unknown')),
  class                 text,  -- AMB | IMP | EMER | HH ...
  type                  text,
  priority              text,
  period_start          timestamptz,
  period_end            timestamptz,
  reason_code           text,
  discharge_disposition text,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  version_id            int NOT NULL DEFAULT 1,
  CHECK (period_end IS NULL OR period_end >= period_start)
);

CREATE TABLE encounter_participant (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  encounter_id     uuid NOT NULL REFERENCES encounter(id) ON DELETE CASCADE,
  practitioner_id  uuid NOT NULL REFERENCES administration.practitioner(id),
  type             text
);

CREATE TABLE encounter_location (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  encounter_id  uuid NOT NULL REFERENCES encounter(id) ON DELETE CASCADE,
  location_id   uuid NOT NULL REFERENCES administration.location(id),
  status        text CHECK (status IN ('planned','active','reserved','completed')),
  period_start  timestamptz,
  period_end    timestamptz
);

CREATE TABLE condition (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id          uuid NOT NULL REFERENCES administration.patient(id),
  encounter_id        uuid REFERENCES encounter(id),
  recorder_id         uuid REFERENCES administration.practitioner(id),
  clinical_status     text CHECK (clinical_status IN ('active','recurrence','relapse','inactive','remission','resolved')),
  verification_status text CHECK (verification_status IN ('unconfirmed','provisional','differential','confirmed','refuted','entered-in-error')),
  category            text,
  severity            text,
  code                text NOT NULL,   -- ICD-10 / SNOMED CT
  onset_datetime      timestamptz,
  abatement_datetime  timestamptz,
  recorded_date       date,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  version_id          int NOT NULL DEFAULT 1
);

CREATE TABLE observation (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id          uuid NOT NULL REFERENCES administration.patient(id),
  encounter_id        uuid REFERENCES encounter(id),
  performer_id        uuid REFERENCES administration.practitioner(id),
  device_id           uuid REFERENCES administration.device(id),
  specimen_id         uuid,  -- FK -> diagnostics.specimen (see 90_)
  status              text NOT NULL CHECK (status IN ('registered','preliminary','final','amended','corrected','cancelled','entered-in-error','unknown')),
  category            text,  -- vital-signs | laboratory | ...
  code                text NOT NULL,   -- LOINC
  value_quantity      numeric,
  value_unit          text,
  value_string        text,
  value_codeable      text,
  interpretation      text,
  effective_datetime  timestamptz,
  issued              timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  version_id          int NOT NULL DEFAULT 1
);

CREATE TABLE observation_component (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  observation_id  uuid NOT NULL REFERENCES observation(id) ON DELETE CASCADE,
  code            text NOT NULL,
  value_quantity  numeric,
  value_unit      text
);

CREATE TABLE observation_reference_range (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  observation_id  uuid NOT NULL REFERENCES observation(id) ON DELETE CASCADE,
  low             numeric,
  high            numeric,
  type            text,
  age_low         int,
  age_high        int
);

CREATE TABLE procedure (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id        uuid NOT NULL REFERENCES administration.patient(id),
  encounter_id      uuid REFERENCES encounter(id),
  based_on_id       uuid,  -- FK -> diagnostics.service_request (see 90_)
  status            text NOT NULL CHECK (status IN ('preparation','in-progress','not-done','on-hold','stopped','completed','entered-in-error','unknown')),
  code              text NOT NULL,  -- SNOMED CT / CPT
  category          text,
  performed_start   timestamptz,
  performed_end     timestamptz,
  outcome           text,
  body_site         text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  version_id        int NOT NULL DEFAULT 1
);

CREATE TABLE procedure_performer (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  procedure_id     uuid NOT NULL REFERENCES procedure(id) ON DELETE CASCADE,
  practitioner_id  uuid NOT NULL REFERENCES administration.practitioner(id),
  function         text
);

CREATE TABLE allergy_intolerance (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id          uuid NOT NULL REFERENCES administration.patient(id),
  encounter_id        uuid REFERENCES encounter(id),
  clinical_status     text CHECK (clinical_status IN ('active','inactive','resolved')),
  verification_status text CHECK (verification_status IN ('unconfirmed','confirmed','refuted','entered-in-error')),
  type                text CHECK (type IN ('allergy','intolerance')),
  category            text,
  criticality         text CHECK (criticality IN ('low','high','unable-to-assess')),
  code                text,
  onset_datetime      timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  version_id          int NOT NULL DEFAULT 1
);

CREATE TABLE allergy_intolerance_reaction (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  allergy_id     uuid NOT NULL REFERENCES allergy_intolerance(id) ON DELETE CASCADE,
  manifestation  text,
  severity       text CHECK (severity IN ('mild','moderate','severe')),
  onset          timestamptz
);

CREATE TABLE immunization (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id           uuid NOT NULL REFERENCES administration.patient(id),
  encounter_id         uuid REFERENCES encounter(id),
  performer_id         uuid REFERENCES administration.practitioner(id),
  status               text NOT NULL CHECK (status IN ('completed','entered-in-error','not-done')),
  vaccine_code         text NOT NULL,  -- CVX
  occurrence_datetime  timestamptz,
  lot_number           text,
  expiration_date      date,
  dose_quantity        numeric,
  site                 text,
  route                text,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  version_id           int NOT NULL DEFAULT 1
);

CREATE TABLE care_plan (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id    uuid NOT NULL REFERENCES administration.patient(id),
  encounter_id  uuid REFERENCES encounter(id),
  author_id     uuid REFERENCES administration.practitioner(id),
  status        text NOT NULL CHECK (status IN ('draft','active','on-hold','revoked','completed','entered-in-error','unknown')),
  intent        text NOT NULL CHECK (intent IN ('proposal','plan','order','option')),
  category      text,
  title         text,
  description   text,
  period_start  date,
  period_end    date,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  version_id    int NOT NULL DEFAULT 1
);

CREATE TABLE care_plan_activity (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  care_plan_id     uuid NOT NULL REFERENCES care_plan(id) ON DELETE CASCADE,
  detail_code      text,
  status           text,
  scheduled_start  timestamptz,
  description      text
);

CREATE TABLE care_team (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id       uuid NOT NULL REFERENCES administration.patient(id),
  encounter_id     uuid REFERENCES encounter(id),
  managing_org_id  uuid REFERENCES administration.organization(id),
  status           text CHECK (status IN ('proposed','active','suspended','inactive','entered-in-error')),
  name             text,
  period_start     date,
  period_end       date,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  version_id       int NOT NULL DEFAULT 1
);

CREATE TABLE care_team_participant (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  care_team_id  uuid NOT NULL REFERENCES care_team(id) ON DELETE CASCADE,
  member_id     uuid REFERENCES administration.practitioner(id),
  role          text
);

CREATE TABLE goal (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id        uuid NOT NULL REFERENCES administration.patient(id),
  lifecycle_status  text NOT NULL CHECK (lifecycle_status IN ('proposed','planned','accepted','active','on-hold','completed','cancelled','entered-in-error','rejected')),
  description       text NOT NULL,
  target_date       date,
  expressed_by_id   uuid REFERENCES administration.practitioner(id),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  version_id        int NOT NULL DEFAULT 1
);

-- Indexes
CREATE INDEX ix_enc_patient        ON encounter(patient_id, period_start DESC);
CREATE INDEX ix_enc_provider       ON encounter(service_provider_id);
CREATE INDEX ix_enc_appt           ON encounter(appointment_id);
CREATE INDEX ix_enc_part_enc       ON encounter_participant(encounter_id);
CREATE INDEX ix_enc_part_pract     ON encounter_participant(practitioner_id);
CREATE INDEX ix_enc_loc_enc        ON encounter_location(encounter_id);
CREATE INDEX ix_cond_patient       ON condition(patient_id);
CREATE INDEX ix_cond_encounter     ON condition(encounter_id);
CREATE INDEX ix_cond_code          ON condition(code);
CREATE INDEX ix_obs_patient        ON observation(patient_id, effective_datetime DESC);
CREATE INDEX ix_obs_encounter      ON observation(encounter_id);
CREATE INDEX ix_obs_code           ON observation(code);
CREATE INDEX ix_obs_comp_obs       ON observation_component(observation_id);
CREATE INDEX ix_obs_range_obs      ON observation_reference_range(observation_id);
CREATE INDEX ix_proc_patient       ON procedure(patient_id);
CREATE INDEX ix_proc_encounter     ON procedure(encounter_id);
CREATE INDEX ix_proc_perf_proc     ON procedure_performer(procedure_id);
CREATE INDEX ix_allergy_patient    ON allergy_intolerance(patient_id);
CREATE INDEX ix_allergy_rx_alg     ON allergy_intolerance_reaction(allergy_id);
CREATE INDEX ix_immun_patient      ON immunization(patient_id);
CREATE INDEX ix_careplan_patient   ON care_plan(patient_id);
CREATE INDEX ix_careplan_act_plan  ON care_plan_activity(care_plan_id);
CREATE INDEX ix_careteam_patient   ON care_team(patient_id);
CREATE INDEX ix_careteam_part_team ON care_team_participant(care_team_id);
CREATE INDEX ix_goal_patient       ON goal(patient_id);

SELECT common.attach_audit_triggers('clinical');
