<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Referensi OpenEMR: form_vitals, form_soap, lists + issue_encounter, prescriptions
return new class extends Migration {
    public function up(): void
    {
        Schema::create('vital_signs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('encounter_id')->constrained('encounters')->cascadeOnDelete();
            $table->foreignId('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignId('recorded_by')->constrained('users')->cascadeOnDelete();
            $table->timestamp('recorded_at')->index();
            $table->unsignedSmallInteger('bps')->nullable();
            $table->unsignedSmallInteger('bpd')->nullable();
            $table->unsignedSmallInteger('pulse')->nullable();
            $table->unsignedSmallInteger('respiration')->nullable();
            $table->decimal('temperature', 4, 1)->nullable();
            $table->string('temp_method', 30)->nullable();
            $table->unsignedTinyInteger('oxygen_saturation')->nullable();
            $table->decimal('weight_kg', 5, 2)->nullable();
            $table->decimal('height_cm', 5, 2)->nullable();
            $table->decimal('bmi', 5, 2)->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('soap_notes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('encounter_id')->constrained('encounters')->cascadeOnDelete();
            $table->foreignId('provider_id')->constrained('users')->cascadeOnDelete();
            $table->text('subjective')->nullable();
            $table->text('objective')->nullable();
            $table->text('assessment')->nullable();
            $table->text('plan')->nullable();
            $table->string('icd10_code', 20)->nullable()->index();
            $table->timestamps();
        });

        Schema::create('patient_issues', function (Blueprint $table) {
            $table->id();
            $table->foreignId('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignId('encounter_id')->nullable()->constrained('encounters')->nullOnDelete();
            $table->enum('type', ['medical_problem', 'allergy', 'medication', 'surgery'])->index();
            $table->string('title');
            $table->string('diagnosis_code', 20)->nullable();
            $table->date('begdate')->nullable();
            $table->date('enddate')->nullable();
            $table->enum('severity', ['mild', 'moderate', 'severe'])->nullable();
            $table->string('reaction')->nullable();
            $table->text('comments')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('prescriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('encounter_id')->constrained('encounters')->cascadeOnDelete();
            $table->foreignId('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignId('provider_id')->constrained('users')->cascadeOnDelete();
            $table->string('drug_name');
            $table->string('dosage', 80);
            $table->string('form', 60)->nullable();
            $table->string('route', 60)->default('Oral');
            $table->string('frequency', 100);
            $table->unsignedInteger('quantity');
            $table->unsignedTinyInteger('refills')->default(0);
            $table->text('instructions')->nullable();
            $table->date('start_date');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('prescriptions');
        Schema::dropIfExists('patient_issues');
        Schema::dropIfExists('soap_notes');
        Schema::dropIfExists('vital_signs');
    }
};
