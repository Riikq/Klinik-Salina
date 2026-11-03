-- =====================================================================
-- 06_financial.sql : Coverage, claims, invoices
-- Depends on: 00_common, 01_administration, 02_clinical
-- =====================================================================
CREATE SCHEMA IF NOT EXISTS financial;
SET search_path = financial, common, public;

CREATE TABLE coverage (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_id   uuid NOT NULL REFERENCES administration.patient(id),
  policy_holder_id uuid REFERENCES administration.related_person(id),
  payor_id         uuid REFERENCES administration.organization(id),
  status           text NOT NULL CHECK (status IN ('active','cancelled','draft','entered-in-error')),
  type             text,
  subscriber_id    text,
  relationship     text,
  period_start     date,
  period_end       date,
  network          text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  version_id       int NOT NULL DEFAULT 1
);

CREATE TABLE claim (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id    uuid NOT NULL REFERENCES administration.patient(id),
  insurer_id    uuid NOT NULL REFERENCES administration.organization(id),
  provider_id   uuid REFERENCES administration.practitioner(id),
  coverage_id   uuid REFERENCES coverage(id),
  encounter_id  uuid REFERENCES clinical.encounter(id),
  status        text NOT NULL CHECK (status IN ('active','cancelled','draft','entered-in-error')),
  type          text,
  use           text CHECK (use IN ('claim','preauthorization','predetermination')),
  priority      text,
  created       timestamptz NOT NULL DEFAULT now(),
  total_value   numeric(14,2),
  currency      char(3) DEFAULT 'USD',
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  version_id    int NOT NULL DEFAULT 1
);

CREATE TABLE claim_item (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id            uuid NOT NULL REFERENCES claim(id) ON DELETE CASCADE,
  sequence            int NOT NULL,
  product_or_service  text NOT NULL,
  serviced_date       date,
  quantity            numeric,
  unit_price          numeric(14,2),
  net                 numeric(14,2),
  UNIQUE (claim_id, sequence)
);

CREATE TABLE claim_response (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id        uuid NOT NULL REFERENCES claim(id),
  patient_id      uuid NOT NULL REFERENCES administration.patient(id),
  insurer_id      uuid REFERENCES administration.organization(id),
  status          text NOT NULL,
  outcome         text CHECK (outcome IN ('queued','complete','error','partial')),
  disposition     text,
  payment_amount  numeric(14,2),
  payment_date    date,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  version_id      int NOT NULL DEFAULT 1
);

CREATE TABLE invoice (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id    uuid NOT NULL REFERENCES administration.patient(id),
  encounter_id  uuid REFERENCES clinical.encounter(id),
  issuer_id     uuid REFERENCES administration.organization(id),
  status        text NOT NULL CHECK (status IN ('draft','issued','balanced','cancelled','entered-in-error')),
  invoice_date  timestamptz,
  total_net     numeric(14,2),
  total_gross   numeric(14,2),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  version_id    int NOT NULL DEFAULT 1
);

-- Indexes
CREATE INDEX ix_cov_beneficiary ON coverage(beneficiary_id);
CREATE INDEX ix_cov_payor       ON coverage(payor_id);
CREATE INDEX ix_claim_patient   ON claim(patient_id);
CREATE INDEX ix_claim_insurer   ON claim(insurer_id);
CREATE INDEX ix_claim_encounter ON claim(encounter_id);
CREATE INDEX ix_claim_item_clm  ON claim_item(claim_id);
CREATE INDEX ix_claim_resp_clm  ON claim_response(claim_id);
CREATE INDEX ix_invoice_patient ON invoice(patient_id);

SELECT common.attach_audit_triggers('financial');
