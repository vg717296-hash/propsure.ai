import { ListingType, PaymentMethod, PropertyCategory, RiskLevel } from '../types/property';

export const BLUEPRINT_LIMITS = {
  TITLE_MIN: 3,
  TITLE_MAX: 140,
  ADDRESS_MIN: 5,
  ADDRESS_MAX: 200,
  CITY_MIN: 2,
  CITY_MAX: 80,
  DESC_MIN: 10,
  DESC_MAX: 2000,
  DISPLAY_NAME_MAX: 100,
  MAX_IMAGES: 6,
  MAX_IMAGE_DATA_LENGTH: 400000,
  MAX_SAVED_IDS: 50,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
} as const;

export interface TrueCostInput {
  listingType: ListingType;
  askingPrice: number;
  areaSqFt: number;
  downPaymentPct: number; // e.g., 20 for sale
  interestRatePct: number; // annual % e.g., 6.75
  loanTermYears: number; // e.g., 30
  propertyTaxAnnualPct: number; // e.g., 1.1
  monthlyMaintenancePerSqFt: number; // e.g., 0.35
  stampDutyPct: number; // closing / stamp duty % e.g., 4.5
}

export interface TrueCostResult {
  upfrontCashNeeded: number;
  closingOrLegalFees: number;
  monthlyPrincipalInterest: number;
  monthlyTax: number;
  monthlyMaintenance: number;
  monthlyInsurance: number;
  trueMonthlyCost: number;
  fiveYearTotalCost: number;
  hiddenCostPct: number;
}

export function calculateTrueCost(input: TrueCostInput): TrueCostResult {
  const price = Math.max(0, Number(input.askingPrice) || 0);
  const area = Math.max(100, Number(input.areaSqFt) || 1000);

  if (input.listingType === 'rent') {
    const securityDeposit = Math.round(price * 2);
    const brokerageAndMoveIn = Math.round(price * 0.65);
    const monthlyMaintenance = Math.round(area * Math.max(0, input.monthlyMaintenancePerSqFt) * 0.45);
    const monthlyInsurance = Math.max(25, Math.round(price * 0.015));
    const trueMonthlyCost = Math.round(price + monthlyMaintenance + monthlyInsurance);
    const fiveYearTotalCost = Math.round(trueMonthlyCost * 60 + brokerageAndMoveIn);
    const hiddenCostPct = price > 0 ? Number((((trueMonthlyCost - price) / price) * 100).toFixed(1)) : 0;

    return {
      upfrontCashNeeded: securityDeposit + brokerageAndMoveIn,
      closingOrLegalFees: brokerageAndMoveIn,
      monthlyPrincipalInterest: Math.round(price),
      monthlyTax: 0,
      monthlyMaintenance,
      monthlyInsurance,
      trueMonthlyCost,
      fiveYearTotalCost,
      hiddenCostPct,
    };
  }

  const downPct = Math.min(90, Math.max(5, Number(input.downPaymentPct) || 20));
  const downPayment = Math.round(price * (downPct / 100));
  const loanPrincipal = Math.max(0, price - downPayment);
  const annualRate = Math.max(0, Number(input.interestRatePct) || 6.5);
  const monthlyRate = annualRate / 100 / 12;
  const totalPayments = Math.max(1, Math.round((Number(input.loanTermYears) || 30) * 12));

  let monthlyPrincipalInterest = 0;
  if (loanPrincipal > 0) {
    if (monthlyRate === 0) {
      monthlyPrincipalInterest = loanPrincipal / totalPayments;
    } else {
      const factor = Math.pow(1 + monthlyRate, totalPayments);
      monthlyPrincipalInterest = (loanPrincipal * (monthlyRate * factor)) / (factor - 1);
    }
  }

  const closingOrLegalFees = Math.round(price * (Math.max(0, input.stampDutyPct) / 100));
  const monthlyTax = Math.round((price * (Math.max(0, input.propertyTaxAnnualPct) / 100)) / 12);
  const monthlyMaintenance = Math.round(area * Math.max(0, input.monthlyMaintenancePerSqFt));
  const monthlyInsurance = Math.round((price * 0.0035) / 12);

  const trueMonthlyCost = Math.round(
    monthlyPrincipalInterest + monthlyTax + monthlyMaintenance + monthlyInsurance
  );
  const fiveYearTotalCost = Math.round(downPayment + closingOrLegalFees + trueMonthlyCost * 60);
  const hiddenCostPct =
    price > 0
      ? Number((((closingOrLegalFees + (monthlyTax + monthlyMaintenance + monthlyInsurance) * 60) / price) * 100).toFixed(1))
      : 0;

  return {
    upfrontCashNeeded: downPayment + closingOrLegalFees,
    closingOrLegalFees,
    monthlyPrincipalInterest: Math.round(monthlyPrincipalInterest),
    monthlyTax,
    monthlyMaintenance,
    monthlyInsurance,
    trueMonthlyCost,
    fiveYearTotalCost,
    hiddenCostPct,
  };
}

export interface ScoreComputationInput {
  askingPrice: number;
  fairPriceLow: number;
  fairPriceHigh: number;
  locationScore: number;
  riskLevel: RiskLevel;
  documentReadinessScore?: number;
}

export interface ScoreComputationResult {
  overallScore: number;
  priceFairnessScore: number;
  riskSafetyScore: number;
  priceDeltaPct: number;
  priceVerdict: 'underpriced' | 'fair' | 'overpriced';
}

export function computeCompositePropertyScore(input: ScoreComputationInput): ScoreComputationResult {
  const low = Math.max(1, input.fairPriceLow);
  const high = Math.max(low, input.fairPriceHigh);
  const midpoint = (low + high) / 2;
  const priceDeltaPct = Number((((input.askingPrice - midpoint) / midpoint) * 100).toFixed(1));

  let priceVerdict: 'underpriced' | 'fair' | 'overpriced' = 'fair';
  if (input.askingPrice < low * 0.97) {
    priceVerdict = 'underpriced';
  } else if (input.askingPrice > high * 1.03) {
    priceVerdict = 'overpriced';
  }

  // Price fairness score: 100 at <= midpoint, drops smoothly if overpriced
  let priceFairnessScore = 88;
  if (priceDeltaPct <= -5) {
    priceFairnessScore = 96;
  } else if (priceDeltaPct <= 3) {
    priceFairnessScore = 88;
  } else {
    priceFairnessScore = Math.max(25, Math.round(88 - (priceDeltaPct - 3) * 2.2));
  }

  const riskSafetyScore =
    input.riskLevel === 'low' ? 88 : input.riskLevel === 'moderate' ? 66 : 38;
  const clampedLocation = Math.min(100, Math.max(0, Math.round(input.locationScore)));
  const docScore = Math.min(100, Math.max(0, Math.round(input.documentReadinessScore ?? 78)));

  const overallScore = Math.min(
    99,
    Math.max(
      15,
      Math.round(
        priceFairnessScore * 0.32 +
          clampedLocation * 0.28 +
          riskSafetyScore * 0.24 +
          docScore * 0.16
      )
    )
  );

  return {
    overallScore,
    priceFairnessScore,
    riskSafetyScore,
    priceDeltaPct,
    priceVerdict,
  };
}

export interface SellerPropertyDraft {
  title: string;
  address: string;
  city: string;
  listingType: ListingType;
  propertyCategory: PropertyCategory;
  price: number;
  areaSqFt: number;
  bedrooms: number;
  bathrooms: number;
  yearBuilt: number;
  lat: number;
  lng: number;
  imageUrls: string[];
  description: string;
}

export function validateSellerPropertyDraft(draft: SellerPropertyDraft): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!draft.title || draft.title.trim().length < BLUEPRINT_LIMITS.TITLE_MIN) {
    errors.push('Property title must be at least 3 characters.');
  }
  if (draft.title && draft.title.trim().length > BLUEPRINT_LIMITS.TITLE_MAX) {
    errors.push('Property title cannot exceed 140 characters.');
  }
  if (!draft.address || draft.address.trim().length < BLUEPRINT_LIMITS.ADDRESS_MIN) {
    errors.push('Street address must be at least 5 characters.');
  }
  if (!draft.city || draft.city.trim().length < BLUEPRINT_LIMITS.CITY_MIN) {
    errors.push('City is required.');
  }
  if (!Number.isFinite(draft.price) || draft.price <= 0) {
    errors.push('Asking price or monthly rent must be greater than zero.');
  }
  if (!Number.isFinite(draft.areaSqFt) || draft.areaSqFt < 100) {
    errors.push('Property area must be at least 100 sq ft.');
  }
  if (!Number.isFinite(draft.lat) || draft.lat < -90 || draft.lat > 90) {
    errors.push('Latitude must be between -90 and 90.');
  }
  if (!Number.isFinite(draft.lng) || draft.lng < -180 || draft.lng > 180) {
    errors.push('Longitude must be between -180 and 180.');
  }
  if (!Array.isArray(draft.imageUrls) || draft.imageUrls.length === 0) {
    errors.push('Please upload or attach at least 1 estate image for your listing.');
  } else if (draft.imageUrls.length > BLUEPRINT_LIMITS.MAX_IMAGES) {
    errors.push(`Maximum ${BLUEPRINT_LIMITS.MAX_IMAGES} images are allowed per estate.`);
  }
  if (!draft.description || draft.description.trim().length < BLUEPRINT_LIMITS.DESC_MIN) {
    errors.push('Estate description must be at least 10 characters.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export interface PaymentValidationInput {
  method: PaymentMethod;
  payerName: string;
  cardNumber?: string;
  expiry?: string;
  cvc?: string;
  bankReference?: string;
  upiId?: string;
}

export function validatePaymentInput(input: PaymentValidationInput): {
  valid: boolean;
  error?: string;
} {
  if (!input.payerName || input.payerName.trim().length < 2) {
    return { valid: false, error: 'Please enter the account or cardholder full name.' };
  }

  if (input.method === 'card') {
    const digits = (input.cardNumber || '').replace(/\s+/g, '');
    if (!/^\d{13,19}$/.test(digits)) {
      return { valid: false, error: 'Enter a valid 13 to 19 digit card number.' };
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test((input.expiry || '').trim())) {
      return { valid: false, error: 'Enter card expiry in MM/YY format.' };
    }
    if (!/^\d{3,4}$/.test((input.cvc || '').trim())) {
      return { valid: false, error: 'Enter a valid 3 or 4 digit security code.' };
    }
    return { valid: true };
  }

  if (input.method === 'bank_transfer') {
    if (!input.bankReference || input.bankReference.trim().length < 6) {
      return { valid: false, error: 'Enter a valid bank routing/account reference (min 6 characters).' };
    }
    return { valid: true };
  }

  if (input.method === 'upi') {
    if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9]{2,}$/.test((input.upiId || '').trim())) {
      return { valid: false, error: 'Enter a valid UPI handle (e.g. alex@okbank).' };
    }
    return { valid: true };
  }

  return { valid: false, error: 'Unsupported payment method.' };
}

export function formatCurrency(amount: number, listingType?: ListingType): string {
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
  return listingType === 'rent' ? `${formatted}/mo` : formatted;
}
