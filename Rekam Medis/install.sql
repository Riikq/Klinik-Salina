-- Run with:  psql -d <db> -v ON_ERROR_STOP=1 -f install.sql
-- Each module can also be installed on its own once its dependencies exist.
\i 00_common.sql
\i 01_administration.sql
\i 02_clinical.sql
\i 03_medication.sql
\i 04_diagnostics.sql
\i 05_documents.sql
\i 06_financial.sql
\i 90_cross_module_fks.sql
\i 95_grants.sql
