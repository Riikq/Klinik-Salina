-- =====================================================================
-- 00_common.sql : shared schema, extensions, helpers
-- Target: PostgreSQL 13+
-- =====================================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- gen_random_uuid() on PG < 13

CREATE SCHEMA IF NOT EXISTS common;
COMMENT ON SCHEMA common IS 'Shared helpers used by every FHIR module';

-- Generic updated_at trigger function
CREATE OR REPLACE FUNCTION common.set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  NEW.version_id := COALESCE(OLD.version_id, 0) + 1;
  RETURN NEW;
END $$;

-- Attach the trigger to every table in a schema that has updated_at + version_id.
-- Each module calls this once at the end of its script.
CREATE OR REPLACE FUNCTION common.attach_audit_triggers(p_schema text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT c.table_name
    FROM information_schema.columns c
    JOIN information_schema.tables t
      ON t.table_schema = c.table_schema AND t.table_name = c.table_name
         AND t.table_type = 'BASE TABLE'
    WHERE c.table_schema = p_schema AND c.column_name = 'updated_at'
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_set_updated_at ON %I.%I', p_schema, r.table_name);
    EXECUTE format(
      'CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON %I.%I
         FOR EACH ROW EXECUTE FUNCTION common.set_updated_at()', p_schema, r.table_name);
  END LOOP;
END $$;

-- Roles (module-level access control)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'fhir_reader') THEN CREATE ROLE fhir_reader NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'fhir_writer') THEN CREATE ROLE fhir_writer NOLOGIN; END IF;
END $$;
