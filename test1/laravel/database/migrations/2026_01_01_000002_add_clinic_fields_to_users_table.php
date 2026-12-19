<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->enum('role', ['admin', 'doctor', 'nurse', 'receptionist'])->default('doctor')->after('email');
            $table->string('specialization')->nullable()->after('role');
            $table->string('license_number', 50)->nullable()->after('specialization');
            $table->foreignId('department_id')->nullable()->constrained('departments')->nullOnDelete()->after('license_number');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('department_id');
            $table->dropColumn(['role', 'specialization', 'license_number']);
        });
    }
};
