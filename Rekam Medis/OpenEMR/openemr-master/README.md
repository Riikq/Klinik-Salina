### Buat Developers

If using OpenEMR directly from the code repository, then the following commands will build OpenEMR (Node.js version 24.* is required) :

```shell
composer install --no-dev
npm install
npm run build
composer dump-autoload -o
```

### Fitur Rekam Medis:
1. Pasien: interface/patient_file/
    - summary/: the dashboard and its cards
    - Demographics: demographics.php, demographics_full.php, demographics_save.php, demographics_print.php, insurance_edit.php
    - Issues and stats: stats.php, stats_full.php, add_edit_issue.php, add_edit_issue_medication_fragment.php
    - Immunizations: immunizations.php, shot_record.php
    - Labs and vitals: labdata.php, labdata_fragment.php, vitals_fragment.php, track_anything_fragment.php, lbf_fragment.php
    - Amendments and disclosures: add_edit_amendments.php, list_amendments.php, print_amendments.php, record_disclosure.php, disclosure_full.php, disc_fragment.php
    - Notes and directives: pnotes*.php, advancedirectives.php
    - Reminders: clinical_reminders_fragment.php, patient_reminders_fragment.php
    - Portal: create_portallogin.php
  - history/: history.php, history_full.php, history_save.php, history.inc.php, history_sdoh*.php, encounters.php, encounters_ajax.php
  - encounter/: forms.php, load_form.php, view_form.php, delete_form.php, encounter_top.php, encounter_bottom.php, trend_form.php
  - transaction/ (referrals and other transactions): transactions.php, add_transaction.php, print_referral.php, resend_referral.php, confirm_referral_reply.php, record_request.php
  - report/: patient_report.php, custom_report.php
  - reminder/: clinical_reminders.php, patient_reminders.php, active_reminder_popup.php
  - rules/patient_data.php and assessment/fhir_assessments.php
  - Top-level files: education.php, letter.php, problem_encounter.php, merge_patients.php, manage_dup_patients.php, deleter.php

2. Clinical forms: interface/forms/
  - Notes: soap, clinic_note, clinical_notes, note, dictation, CAMOS, transfer_summary
  - Exam and vitals: vitals, physical_exam, reviewofs, ros, observation, painmap, eye_mag, ankleinjury, bronchitis
  - Care planning: care_plan, treatment_plan, aftercare_plan, clinical_instructions, functional_cognitive_status
  - Screening: phq9, gad7, sdoh, questionnaire_assessments
  - Orders: procedure_order, requisition
  - Custom and other: LBF (layout-based forms), track_anything, newpatient (the new-encounter form)
  - Form management: interface/forms_admin/forms_admin.php, library/forms.inc.php, library/specialty_forms.php
  - Supporting code: src/Forms/ (EyeMag, NewPatient, PhysicalExam) and src/Services/FormService.php
  - 3. Labs and orders
  - interface/orders/ (pending_orders.php, orders_results.php, single_order_results.php, receive_hl7_results.inc.php, gen_hl7_order.inc.php, list_reports.php, etc.)
  - interface/procedure_tools/ (quest, labcorp, ereqs, gen_universal_hl7)
  - library/lab.inc.php, controllers/C_Hl7.class.php, library/classes/class.Handler_HL7v2.php, class.Parser_HL7v2.php
  - src/Services/Procedure/, ProcedureService.php, ObservationLabService.php, LabDocumentQuery.php

4. Prescriptions and medications
  - controllers/C_Prescription.class.php, library/classes/Prescription.class.php, PrescriptionPatient.class.php
  - interface/eRx.php, eRxGlobals.php, eRxSOAP.php, eRxStore.php, eRx_xml.php
  - src/Rx/, src/Services/PrescriptionService.php, MedicationPatientIssueService.php
  - interface/modules/zend_modules/module/PrescriptionTemplates

5. Documents
  - controllers/C_Document.class.php, C_DocumentCategory.class.php, library/classes/Document.class.php, CategoryTree.class.php, library/documents.php
  - interface/main/display_documents.php, interface/main/finder/document_select.php
  - src/Services/DocumentService.php, DocumentTemplates/, CDADocumentService.php
  - interface/modules/zend_modules/module/Documents

6. Notes, messages, and reminders
  - library/pnotes.inc.php, library/dated_reminder_functions.php
  - interface/main/messages/, interface/main/dated_reminders/, interface/main/onotes/, interface/main/authorizations/
  - src/Services/MessageService.php, ONoteService.php

7. Core libraries and services
  - Libraries: library/patient.inc.php, encounter.inc.php, encounter_events.inc.php, options.inc.php, lists.inc.php, immunization_helper.php, report.inc.php
  - Services: PatientService, EncounterService (+ Encounter/), PatientIssuesService, AllergyIntoleranceService, ConditionService, SurgeryService, SocialHistoryService, VitalsService, VitalsCalculatedService, ObservationService, ImmunizationService, CarePlanService, CareTeamService, ClinicalNotesService, PatientAdvanceDirectiveService, PatientTransactionService, ReferralService, QuestionnaireService, QuestionnaireResponseService, ListService, plus src/Services/SDOH/ and Patient/

8. Clinical decision support and quality reporting
  - library/clinical_rules.php, library/amc.php, library/classes/ClinicalTypes, rulesets
  - src/ClinicalDecisionRules/, src/Cqm/, library/classes/QRDAXml.class.php, PQRIXml.class.php
  - interface/reports/ (cqm.php, amc_full_report.php, amc_tracking.php, clinical_reports.php, immunization_report.php, patient_list.php, patient_list_creation.php, prescriptions_report.php, encounters_report.php)

9. Interoperability and portal views of the record
  - ccr/, src/Cda/, src/FHIR/, src/RestControllers/ (Patient, Encounter, Allergy, Condition, Immunization, Procedure, Prescription, Document, List, Transaction), apis/
  - Zend modules: Carecoordination, Ccr, Immunization, Patientvalidation, Syndromicsurveillance
  - portal/ record pages: get_allergies.php, get_medications.php, get_prescriptions.php, get_problems.php, get_lab_results.php, get_patient_documents.php, get_amendments.php, get_patient_info.php, get_profile.php, plus portal/report/

10. Record signing and audit
  - interface/esign/, library/ESign/, interface/logview/

### Excluded (Bukan Rekam Medis)
  - Calendar and scheduling: interface/main/calendar, src/PostCalendar, src/Appointment, interface/patient_tracker
  - Billing: interface/billing, src/Billing, fee_sheet, misc_billing_options, front_payment*.php, pos_checkout*.php, printed_fee_sheet.php, void_dialog.php, and in encounter/: coding.php, copay.php, cash_receipt.php, superbill_*, find_code*, search_code.php, select_codes.php
  - Inventory and pharmacy stock: interface/drugs
  - Therapy groups: interface/therapy_groups, group_attendance, newGroupEncounter
  - Admin and misc: interface/usergroup, practice, batchcom, fax, MedEx, themes, label/barcode printing

### Judgement Calls
  - encounter/diagnosis*.php and the encounter/ code-lookup files straddle clinical coding and billing. I put them with billing, but you could argue either way.
  - forms/newpatient and forms/prior_auth touch billing fields as well as clinical data. I kept newpatient as the encounter-creation form and left prior_auth out.
  - main/onotes (office notes) is administrative, but I included it since it lives in the chart.

