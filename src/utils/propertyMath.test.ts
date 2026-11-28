import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateTrueCost,
  computeCompositePropertyScore,
  validatePaymentInput,
  validateSellerPropertyDraft,
  formatCurrency,
} from './propertyMath';

test('calculateTrueCost computes sale mortgage, taxes, and closing costs accurately', () => {
  const res = calculateTrueCost({
    listingType: 'sale',
    askingPrice: 500000,
    areaSqFt: 2000,
    downPaymentPct: 20,
    interestRatePct: 6.0,
    loanTermYears: 30,
    propertyTaxAnnualPct: 1.2,
    monthlyMaintenancePerSqFt: 0.3,
    stampDutyPct: 4.0,
  });

  assert.equal(res.closingOrLegalFees, 20000);
  assert.equal(res.upfrontCashNeeded, 120000);
  assert.equal(res.monthlyPrincipalInterest, 2398);
  assert.equal(res.monthlyTax, 500);
  assert.equal(res.monthlyMaintenance, 600);
  assert.ok(res.trueMonthlyCost > res.monthlyPrincipalInterest);
  assert.ok(res.hiddenCostPct > 0);
});

test('calculateTrueCost computes rental deposit and recurring costs accurately', () => {
  const res = calculateTrueCost({
    listingType: 'rent',
    askingPrice: 3000,
    areaSqFt: 1200,
    downPaymentPct: 20,
    interestRatePct: 6,
    loanTermYears: 30,
    propertyTaxAnnualPct: 1,
    monthlyMaintenancePerSqFt: 0.25,
    stampDutyPct: 4,
  });

  assert.equal(res.monthlyPrincipalInterest, 3000);
  assert.equal(res.monthlyTax, 0);
  assert.ok(res.upfrontCashNeeded > 6000);
  assert.ok(res.trueMonthlyCost > 3000);
});

test('computeCompositePropertyScore flags overpriced vs fair vs underpriced estates', () => {
  const overpriced = computeCompositePropertyScore({
    askingPrice: 1400000,
    fairPriceLow: 950000,
    fairPriceHigh: 1050000,
    locationScore: 70,
    riskLevel: 'high',
  });
  assert.equal(overpriced.priceVerdict, 'overpriced');
  assert.ok(overpriced.overallScore < 65);

  const fair = computeCompositePropertyScore({
    askingPrice: 980000,
    fairPriceLow: 950000,
    fairPriceHigh: 1050000,
    locationScore: 90,
    riskLevel: 'low',
  });
  assert.equal(fair.priceVerdict, 'fair');
  assert.ok(fair.overallScore >= 80);
});

test('validateSellerPropertyDraft enforces required estate images and valid coordinates', () => {
  const missingImages = validateSellerPropertyDraft({
    title: 'Sunlit Courtyard Villa',
    address: '42 Heritage Lane',
    city: 'Austin',
    listingType: 'sale',
    propertyCategory: 'heritage',
    price: 850000,
    areaSqFt: 2400,
    bedrooms: 4,
    bathrooms: 3,
    yearBuilt: 1938,
    lat: 30.2672,
    lng: -97.7431,
    imageUrls: [],
    description: 'Restored heritage manor with courtyard.',
  });
  assert.equal(missingImages.valid, false);
  assert.ok(missingImages.errors.some((e) => e.includes('image')));

  const validDraft = validateSellerPropertyDraft({
    title: 'Sunlit Courtyard Villa',
    address: '42 Heritage Lane',
    city: 'Austin',
    listingType: 'sale',
    propertyCategory: 'heritage',
    price: 850000,
    areaSqFt: 2400,
    bedrooms: 4,
    bathrooms: 3,
    yearBuilt: 1938,
    lat: 30.2672,
    lng: -97.7431,
    imageUrls: ['/src/assets/images/estate_heritage_manor_1795897563348.jpg'],
    description: 'Restored heritage manor with shaded veranda and courtyard.',
  });
  assert.equal(validDraft.valid, true);
});

test('validatePaymentInput rejects invalid card and UPI payloads', () => {
  assert.equal(
    validatePaymentInput({
      method: 'card',
      payerName: 'Maya Lin',
      cardNumber: '1234',
      expiry: '12/28',
      cvc: '123',
    }).valid,
    false
  );

  assert.equal(
    validatePaymentInput({
      method: 'upi',
      payerName: 'Maya Lin',
      upiId: 'maya@okicici',
    }).valid,
    true
  );
});

test('formatCurrency formats sale and rental figures properly', () => {
  assert.equal(formatCurrency(925000, 'sale'), '$925,000');
  assert.equal(formatCurrency(4200, 'rent'), '$4,200/mo');
});
