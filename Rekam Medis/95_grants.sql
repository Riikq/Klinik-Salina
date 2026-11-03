-- =====================================================================
-- 95_grants.sql : per-module privileges
-- =====================================================================
DO $$
DECLARE s text;
BEGIN
  FOREACH s IN ARRAY ARRAY['administration','clinical','medication','diagnostics','documents','financial']
  LOOP
    EXECUTE format('GRANT USAGE ON SCHEMA %I TO fhir_reader, fhir_writer', s);
    EXECUTE format('GRANT SELECT ON ALL TABLES IN SCHEMA %I TO fhir_reader, fhir_writer', s);
    EXECUTE format('GRANT INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA %I TO fhir_writer', s);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT SELECT ON TABLES TO fhir_reader, fhir_writer', s);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT INSERT, UPDATE, DELETE ON TABLES TO fhir_writer', s);
  END LOOP;
END $$;

-- audit & provenance are append-only for writers
REVOKE UPDATE, DELETE ON documents.audit_event, documents.provenance FROM fhir_writer;
