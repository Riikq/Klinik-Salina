<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Referensi OpenEMR: patient_tracker (Flowboard)
return new class extends Migration {
    public function up(): void
    {
        Schema::create('queues', function (Blueprint $table) {
            $table->id();
            $table->foreignId('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignId('department_id')->constrained('departments')->cascadeOnDelete();
            $table->foreignId('doctor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->date('queue_date')->index();
            $table->unsignedInteger('queue_number');
            $table->string('queue_code', 20); // Contoh: GEN-001
            $table->enum('priority', ['normal', 'urgent'])->default('normal');
            $table->enum('status', [
                'waiting',
                'called',
                'in_consultation',
                'completed',
                'cancelled',
                'no_show',
            ])->default('waiting')->index();
            $table->string('visit_reason')->nullable();
            $table->timestamp('called_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();

            $table->unique(['department_id', 'queue_date', 'queue_number'], 'queues_dept_date_num_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('queues');
    }
};
