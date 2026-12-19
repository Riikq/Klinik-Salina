<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return response()->json([
        'app' => 'Klinik MedChart API (Laravel MVC + MySQL)',
        'openemr_reference' => [
            'patients' => 'patient_data',
            'queues' => 'patient_tracker',
            'encounters' => 'form_encounter',
            'vital_signs' => 'form_vitals',
            'soap_notes' => 'form_soap',
            'patient_issues' => 'lists + issue_encounter',
            'prescriptions' => 'prescriptions',
        ],
    ]);
});
