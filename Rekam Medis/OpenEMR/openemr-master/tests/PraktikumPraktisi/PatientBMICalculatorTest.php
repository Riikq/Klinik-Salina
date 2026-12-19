<?php

namespace OpenEMR\Tests\Isolated\Common;

use PHPUnit\Framework\TestCase;

class PatientBmiCalculatorTest extends TestCase
{
    public function testValidBmiCalculation(): void
    {
        $weightKg = 70.0;
        $heightMeters = 1.75;
        $expectedBmi = 22.86;

        // Replace this formula with a call to your target OpenEMR class/method
        $actualBmi = round($weightKg / ($heightMeters * $heightMeters), 2);

        $this->assertEquals($expectedBmi, $actualBmi, 'BMI calculation should match expected value.');
    }
}
