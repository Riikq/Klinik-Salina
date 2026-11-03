-- =====================================================================
-- 01_administration.sql : Patient, Practitioner, Organization, Location...
-- Depends on: 00_common
-- =====================================================================
CREATE SCHEMA IF NOT EXISTS administration;
SET search_path = administration, common, public;

CREATE TABLE organization (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  active        boolean NOT NULL DEFAULT true,
  type          text,
  name          text NOT NULL,
  alias         text,
  telecom       text,
  address       text,
  part_of_id    uuid REFERENCES organization(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  version_id    int NOT NULL DEFAULT 1
);

CREATE TABLE location (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status                    text CHECK (status IN ('active','suspended','inactive')),
  name                      text NOT NULL,
  type                      text,
  mode                      text CHECK (mode IN ('instance','kind')),
  address                   text,
  latitude                  numeric(9,6),
  longitude                 numeric(9,6),
  managing_organization_id  uuid REFERENCES organization(id),
  part_of_id                uuid REFERENCES location(id),
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now(),
  version_id                int NOT NULL DEFAULT 1
);

CREATE TABLE practitioner (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  active              boolean NOT NULL DEFAULT true,
  name                text NOT NULL,
  gender              text CHECK (gender IN ('male','female','other','unknown')),
  birth_date          date,
  telecom             text,
  qualification_code  text,
  license_number      text,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  version_id          int NOT NULL DEFAULT 1
);

CREATE TABLE practitioner_role (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  practitioner_id  uuid NOT NULL REFERENCES practitioner(id),
  organization_id  uuid NOT NULL REFERENCES organization(id),
  location_id      uuid REFERENCES location(id),
  code             text,
  specialty        text,
  active           boolean NOT NULL DEFAULT true,
  period_start     date,
  period_end       date,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  version_id       int NOT NULL DEFAULT 1,
  CHECK (period_end IS NULL OR period_end >= period_start)
);

CREATE TABLE patient (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  active                    boolean NOT NULL DEFAULT true,
  gender                    text CHECK (gender IN ('male','female','other','unknown')),
  birth_date                date,
  deceased_boolean          boolean,
  deceased_datetime         timestamptz,
  marital_status            text,
  multiple_birth            boolean,
  language                  text,
  general_practitioner_id   uuid REFERENCES practitioner(id),
  managing_organization_id  uuid REFERENCES organization(id),
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now(),
  version_id                int NOT NULL DEFAULT 1
);

CREATE TABLE patient_identifier (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id   uuid NOT NULL REFERENCES patient(id) ON DELETE CASCADE,
  use          text,
  type         text,
  system       text,
  value        text NOT NULL,
  period_start date,
  period_end   date,
  UNIQUE (system, value)
);

CREATE TABLE patient_name (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id  uuid NOT NULL REFERENCES patient(id) ON DELETE CASCADE,
  use         text,
  family      text,
  given       text,
  prefix      text,
  suffix      text
);

CREATE TABLE patient_telecom (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id  uuid NOT NULL REFERENCES patient(id) ON DELETE CASCADE,
  system      text CHECK (system IN ('phone','fax','email','pager','url','sms','other')),
  value       text NOT NULL,
  use         text,
  rank        int
);

CREATE TABLE patient_address (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id   uuid NOT NULL REFERENCES patient(id) ON DELETE CASCADE,
  use          text,
  line         text,
  city         text,
  district     text,
  state        text,
  postal_code  text,
  country      text
);

CREATE TABLE patient_contact (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id    uuid NOT NULL REFERENCES patient(id) ON DELETE CASCADE,
  relationship  text,
  name          text,
  telecom       text,
  gender        text
);

CREATE TABLE related_person (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id    uuid NOT NULL REFERENCES patient(id),
  relationship  text,
  name          text,
  telecom       text,
  active        boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  version_id    int NOT NULL DEFAULT 1
);

CREATE TABLE healthcare_service (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL REFERENCES organization(id),
  location_id      uuid REFERENCES location(id),
  category         text,
  type             text,
  specialty        text,
  name             text NOT NULL,
  active           boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  version_id       int NOT NULL DEFAULT 1
);

CREATE TABLE device (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id     uuid REFERENCES patient(id),
  owner_id       uuid REFERENCES organization(id),
  status         text CHECK (status IN ('active','inactive','entered-in-error','unknown')),
  type           text,
  manufacturer   text,
  model_number   text,
  serial_number  text,
  udi_carrier    text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  version_id     int NOT NULL DEFAULT 1
);

-- Indexes
CREATE INDEX ix_patient_gp           ON patient(general_practitioner_id);
CREATE INDEX ix_patient_org          ON patient(managing_organization_id);
CREATE INDEX ix_patient_birth        ON patient(birth_date);
CREATE INDEX ix_pat_ident_patient    ON patient_identifier(patient_id);
CREATE INDEX ix_pat_name_patient     ON patient_name(patient_id);
CREATE INDEX ix_pat_name_family      ON patient_name(lower(family));
CREATE INDEX ix_pat_tel_patient      ON patient_telecom(patient_id);
CREATE INDEX ix_pat_addr_patient     ON patient_address(patient_id);
CREATE INDEX ix_pat_contact_patient  ON patient_contact(patient_id);
CREATE INDEX ix_related_patient      ON related_person(patient_id);
CREATE INDEX ix_pract_role_pract     ON practitioner_role(practitioner_id);
CREATE INDEX ix_pract_role_org       ON practitioner_role(organization_id);
CREATE INDEX ix_location_org         ON location(managing_organization_id);
CREATE INDEX ix_hcs_org              ON healthcare_service(organization_id);
CREATE INDEX ix_device_patient       ON device(patient_id);

SELECT common.attach_audit_triggers('administration');
