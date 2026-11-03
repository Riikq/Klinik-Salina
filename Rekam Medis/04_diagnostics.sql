-- =====================================================================
-- 04_diagnostics.sql : Orders, specimens, reports, scheduling, tasks
-- Depends on: 00_common, 01_administration, 02_clinical
-- =====================================================================
CREATE SCHEMA IF NOT EXISTS diagnostics;
SET search_path = diagnostics, common, public;

CREATE TABLE service_request (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id           uuid NOT NULL REFERENCES administration.patient(id),
  encounter_id         uuid REFERENCES clinical.encounter(id),
  requester_id         uuid REFERENCES administration.practitioner(id),
  performer_id         uuid REFERENCES administration.practitioner(id),
  status               text NOT NULL CHECK (status IN ('draft','active','on-hold','revoked','completed','entered-in-error','unknown')),
  intent               text NOT NULL CHECK (intent IN ('proposal','plan','directive','order','original-order','reflex-order','filler-order','instance-order','option')),
  category             text,
  code                 text,  -- LOINC / SNOMED CT
  priority             text CHECK (priority IN ('routine','urgent','asap','stat')),
  authored_on          timestamptz,
  occurrence_datetime  timestamptz,
  reason_code          text,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  version_id           int NOT NULL DEFAULT 1
);

CREATE TABLE specimen (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id           uuid NOT NULL REFERENCES administration.patient(id),
  service_request_id   uuid REFERENCES service_request(id),
  status               text CHECK (status IN ('available','unavailable','unsatisfactory','entered-in-error')),
  type                 text,
  collected_datetime   timestamptz,
  collector_id         uuid REFERENCES administration.practitioner(id),
  body_site            text,
  received_time        timestamptz,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  version_id           int NOT NULL DEFAULT 1
);

CREATE TABLE diagnostic_report (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id           uuid NOT NULL REFERENCES administration.patient(id),
  encounter_id         uuid REFERENCES clinical.encounter(id),
  service_request_id   uuid REFERENCES service_request(id),
  performer_id         uuid REFERENCES administration.practitioner(id),
  status               text NOT NULL CHECK (status IN ('registered','partial','preliminary','final','amended','corrected','appended','cancelled','entered-in-error','unknown')),
  category             text,
  code                 text NOT NULL,  -- LOINC
  effective_datetime   timestamptz,
  issued               timestamptz,
  conclusion           text,
  conclusion_code      text,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  version_id           int NOT NULL DEFAULT 1
);

CREATE TABLE diagnostic_report_result (
  diagnostic_report_id  uuid NOT NULL REFERENCES diagnostic_report(id) ON DELETE CASCADE,
  observation_id        uuid NOT NULL REFERENCES clinical.observation(id),
  PRIMARY KEY (diagnostic_report_id, observation_id)
);

CREATE TABLE imaging_study (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id           uuid NOT NULL REFERENCES administration.patient(id),
  encounter_id         uuid REFERENCES clinical.encounter(id),
  service_request_id   uuid REFERENCES service_request(id),
  status               text NOT NULL,
  modality             text,
  started              timestamptz,
  number_of_series     int,
  number_of_instances  int,
  dicom_uid            text UNIQUE,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  version_id           int NOT NULL DEFAULT 1
);

CREATE TABLE appointment (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id          uuid NOT NULL REFERENCES administration.patient(id),
  service_request_id  uuid REFERENCES service_request(id),
  status              text NOT NULL CHECK (status IN ('proposed','pending','booked','arrived','fulfilled','cancelled','noshow','entered-in-error','checked-in','waitlist')),
  service_type        text,
  specialty           text,
  appointment_type    text,
  priority            int,
  start_time          timestamptz,
  end_time            timestamptz,
  minutes_duration    int,
  comment             text,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  version_id          int NOT NULL DEFAULT 1,
  CHECK (end_time IS NULL OR end_time >= start_time)
);

CREATE TABLE appointment_participant (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id  uuid NOT NULL REFERENCES appointment(id) ON DELETE CASCADE,
  actor_type      text NOT NULL,   -- Patient | Practitioner | Location | Device ...
  actor_id        uuid NOT NULL,   -- polymorphic reference (no FK)
  required        text CHECK (required IN ('required','optional','information-only')),
  status          text NOT NULL CHECK (status IN ('accepted','declined','tentative','needs-action'))
);

CREATE TABLE schedule (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id        uuid NOT NULL REFERENCES administration.practitioner(id),
  service_type    text,
  planning_start  timestamptz,
  planning_end    timestamptz,
  active          boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  version_id      int NOT NULL DEFAULT 1
);

CREATE TABLE slot (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_id  uuid NOT NULL REFERENCES schedule(id) ON DELETE CASCADE,
  status       text NOT NULL CHECK (status IN ('busy','free','busy-unavailable','busy-tentative','entered-in-error')),
  start_time   timestamptz NOT NULL,
  end_time     timestamptz NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  version_id   int NOT NULL DEFAULT 1,
  CHECK (end_time > start_time)
);

CREATE TABLE task (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  for_patient_id uuid REFERENCES administration.patient(id),
  owner_id       uuid REFERENCES administration.practitioner(id),
  requester_id   uuid REFERENCES administration.practitioner(id),
  focus_type     text,   -- polymorphic reference
  focus_id       uuid,
  status         text NOT NULL,
  intent         text NOT NULL,
  priority       text,
  authored_on    timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  version_id     int NOT NULL DEFAULT 1
);

-- Indexes
CREATE INDEX ix_sr_patient        ON service_request(patient_id);
CREATE INDEX ix_sr_encounter      ON service_request(encounter_id);
CREATE INDEX ix_specimen_patient  ON specimen(patient_id);
CREATE INDEX ix_specimen_sr       ON specimen(service_request_id);
CREATE INDEX ix_dr_patient        ON diagnostic_report(patient_id);
CREATE INDEX ix_dr_sr             ON diagnostic_report(service_request_id);
CREATE INDEX ix_dr_result_obs     ON diagnostic_report_result(observation_id);
CREATE INDEX ix_img_patient       ON imaging_study(patient_id);
CREATE INDEX ix_appt_patient      ON appointment(patient_id, start_time);
CREATE INDEX ix_appt_part_appt    ON appointment_participant(appointment_id);
CREATE INDEX ix_appt_part_actor   ON appointment_participant(actor_type, actor_id);
CREATE INDEX ix_schedule_actor    ON schedule(actor_id);
CREATE INDEX ix_slot_schedule     ON slot(schedule_id, start_time);
CREATE INDEX ix_task_patient      ON task(for_patient_id);
CREATE INDEX ix_task_focus        ON task(focus_type, focus_id);

SELECT common.attach_audit_triggers('diagnostics');
