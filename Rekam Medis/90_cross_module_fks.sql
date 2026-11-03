-- =====================================================================
-- 90_cross_module_fks.sql : forward references between modules
-- Run AFTER all modules are installed.
-- (clinical -> diagnostics; diagnostics is installed after clinical)
-- =====================================================================
ALTER TABLE clinical.encounter
  ADD CONSTRAINT fk_encounter_appointment
  FOREIGN KEY (appointment_id) REFERENCES diagnostics.appointment(id);

ALTER TABLE clinical.observation
  ADD CONSTRAINT fk_observation_specimen
  FOREIGN KEY (specimen_id) REFERENCES diagnostics.specimen(id);

ALTER TABLE clinical.procedure
  ADD CONSTRAINT fk_procedure_service_request
  FOREIGN KEY (based_on_id) REFERENCES diagnostics.service_request(id);
