-- =====================================================================
-- 05_documents.sql : Documents, consent, provenance, audit
-- Depends on: 00_common, 01_administration, 02_clinical
-- =====================================================================
CREATE SCHEMA IF NOT EXISTS documents;
SET search_path = documents, common, public;

CREATE TABLE document_reference (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id    uuid NOT NULL REFERENCES administration.patient(id),
  encounter_id  uuid REFERENCES clinical.encounter(id),
  author_id     uuid REFERENCES administration.practitioner(id),
  custodian_id  uuid REFERENCES administration.organization(id),
  status        text NOT NULL CHECK (status IN ('current','superseded','entered-in-error')),
  type          text,  -- LOINC
  category      text,
  content_type  text,
  content_url   text,
  content_hash  text,
  doc_date      timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  version_id    int NOT NULL DEFAULT 1
);

CREATE TABLE consent (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id      uuid NOT NULL REFERENCES administration.patient(id),
  organization_id uuid REFERENCES administration.organization(id),
  status          text NOT NULL CHECK (status IN ('draft','proposed','active','rejected','inactive','entered-in-error')),
  scope           text,
  category        text,
  date_time       timestamptz,
  policy_uri      text,
  provision_type  text CHECK (provision_type IN ('deny','permit')),
  period_start    date,
  period_end      date,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  version_id      int NOT NULL DEFAULT 1
);

-- Append-only tables: no updated_at / version_id
CREATE TABLE provenance (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type  text NOT NULL,  -- polymorphic reference
  target_id    uuid NOT NULL,
  agent_id     uuid REFERENCES administration.practitioner(id),
  recorded     timestamptz NOT NULL DEFAULT now(),
  activity     text,
  signature    text
);

CREATE TABLE audit_event (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id   uuid REFERENCES administration.patient(id),
  agent_id     uuid REFERENCES administration.practitioner(id),
  type         text,
  action       text CHECK (action IN ('C','R','U','D','E')),
  recorded     timestamptz NOT NULL DEFAULT now(),
  outcome      text,
  source_site  text
);

-- Immutability guard for audit/provenance
CREATE OR REPLACE FUNCTION documents.forbid_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME;
END $$;

CREATE TRIGGER trg_provenance_immutable BEFORE UPDATE OR DELETE ON provenance
  FOR EACH ROW EXECUTE FUNCTION documents.forbid_mutation();
CREATE TRIGGER trg_audit_immutable BEFORE UPDATE OR DELETE ON audit_event
  FOR EACH ROW EXECUTE FUNCTION documents.forbid_mutation();

-- Indexes
CREATE INDEX ix_docref_patient   ON document_reference(patient_id, doc_date DESC);
CREATE INDEX ix_docref_encounter ON document_reference(encounter_id);
CREATE INDEX ix_consent_patient  ON consent(patient_id);
CREATE INDEX ix_prov_target      ON provenance(target_type, target_id);
CREATE INDEX ix_audit_patient    ON audit_event(patient_id, recorded DESC);

SELECT common.attach_audit_triggers('documents');
