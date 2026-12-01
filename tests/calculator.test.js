import test from "node:test";
import assert from "node:assert/strict";

import { calculateSalary, DEFAULT_INPUTS } from "../src/calculator.js";

const closeTo = (actual, expected, epsilon = 0.001) => {
  assert.ok(Math.abs(actual - expected) <= epsilon, `${actual} should be close to ${expected}`);
};

test("caps default employee and employer PF at 3,000 per month each", () => {
  const result = calculateSalary(DEFAULT_INPUTS);

  closeTo(result.basicAnnual, 1_000_000);
  closeTo(result.hraAnnual, 400_000);
  closeTo(result.specialAnnual, 479_923.07692);
  closeTo(result.pfMonthly, 3_000);
  closeTo(result.monthlyEmployeePf, 3_000);
  closeTo(result.pfAnnual, 36_000);
  closeTo(result.pfMonthlyWage, 25_000);
  closeTo(result.gratuityAnnual, 48_076.92308);
  closeTo(result.allocatedAnnual, 2_000_000);
  closeTo(result.ctcDifference, 0);
});

test("matches the uncapped higher-wage spreadsheet model when the monthly PF cap is raised", () => {
  const result = calculateSalary({
    ...DEFAULT_INPUTS,
    pfHigherWages: true,
    pfMonthlyCap: 100_000,
  });

  closeTo(result.pfAnnual, 120_000);
  closeTo(result.specialAnnual, 311_923.07692);
  closeTo(result.ctcDifference, 0);
});

test("does not inflate PF below the 3,000 monthly cap on lower salaries", () => {
  const result = calculateSalary({ ...DEFAULT_INPUTS, annualCtc: 480_000 });

  closeTo(result.pfMonthlyWage, 20_000);
  closeTo(result.pfMonthly, 2_400);
  closeTo(result.pfAnnual, 28_800);
  assert.equal(result.isPfContributionCapped, false);
  closeTo(result.ctcDifference, 0);
});

test("enforces the 3,000 monthly cap per side even with higher wages, ceiling, or PF rate", () => {
  const higherWagesResult = calculateSalary({ ...DEFAULT_INPUTS, pfHigherWages: true });
  closeTo(higherWagesResult.pfMonthly, 3_000);
  closeTo(higherWagesResult.pfAnnual, 36_000);
  closeTo(higherWagesResult.pfMonthlyWage, 25_000);
  assert.equal(higherWagesResult.isPfContributionCapped, true);
  closeTo(higherWagesResult.ctcDifference, 0);

  const higherRateResult = calculateSalary({ ...DEFAULT_INPUTS, pfRate: 15, pfCeiling: 50_000 });
  closeTo(higherRateResult.pfMonthly, 3_000);
  closeTo(higherRateResult.pfAnnual, 36_000);
  closeTo(higherRateResult.pfMonthlyWage, 20_000);
  assert.equal(higherRateResult.isPfContributionCapped, true);
  closeTo(higherRateResult.ctcDifference, 0);
});

test("supports custom monthly PF cap values", () => {
  const result = calculateSalary({ ...DEFAULT_INPUTS, pfMonthlyCap: 1_800 });

  closeTo(result.pfMonthly, 1_800);
  closeTo(result.pfAnnual, 21_600);
  closeTo(result.pfMonthlyWage, 15_000);
  assert.equal(result.isPfContributionCapped, true);
  closeTo(result.ctcDifference, 0);
});

test("removes employee and employer PF when PF is not applicable", () => {
  const result = calculateSalary({ ...DEFAULT_INPUTS, pfApplicable: false });

  closeTo(result.pfAnnual, 0);
  closeTo(result.pfMonthlyWage, 0);
  closeTo(result.ctcDifference, 0);
});

test("site allowance and other benefits reduce the balancing allowance", () => {
  const baseline = calculateSalary(DEFAULT_INPUTS);
  const result = calculateSalary({
    ...DEFAULT_INPUTS,
    siteAllowance: 60_000,
    otherBenefits: 40_000,
  });

  closeTo(result.specialAnnual, baseline.specialAnnual - 100_000);
  closeTo(result.specialAnnual, 379_923.07692);
  closeTo(result.ctcDifference, 0);
});

test("flags a negative balancing allowance without hiding the over-allocation", () => {
  const result = calculateSalary({
    ...DEFAULT_INPUTS,
    basicPercent: 90,
    hraPercent: 50,
  });

  assert.equal(result.hasNegativeBalance, true);
  assert.ok(result.specialAnnual < 0);
  closeTo(result.ctcDifference, 0);
});

