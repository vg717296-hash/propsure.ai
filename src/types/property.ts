export type UserRole = 'customer' | 'seller';
export type ListingType = 'sale' | 'rent';
export type PropertyCategory = 'modern' | 'heritage' | 'penthouse' | 'eco' | 'loft' | 'coastal';
export type PropertyStatus = 'available' | 'reserved' | 'sold';
export type RiskLevel = 'low' | 'moderate' | 'high';
export type PaymentMethod = 'card' | 'bank_transfer' | 'upi';
export type OrderStatus = 'escrow_held' | 'inspection_scheduled' | 'completed' | 'cancelled';

export interface UserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  preferredCity?: string;
  darkMode?: boolean;
  savedPropertyIds: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PropertyListing {
  id: string;
  sellerId: string;
  sellerName: string;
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
  status: PropertyStatus;
  aiScore: number;
  highlights?: string[];
  isSeeded?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RiskItem {
  category: string;
  severity: RiskLevel;
  summary: string;
  mitigation: string;
}

export interface DocumentChecklistItem {
  name: string;
  purpose: string;
  priority: 'essential' | 'recommended';
  status: 'verify_required' | 'standard_check';
}

export interface LocationMetricBreakdown {
  transitScore: number;
  amenitiesScore: number;
  environmentScore: number;
  safetyScore: number;
  neighborhoodSummary: string;
}

export interface AIPropertyReport {
  id: string;
  propertyTitle: string;
  address: string;
  city: string;
  listingType: ListingType;
  propertyCategory: PropertyCategory;
  askingPrice: number;
  areaSqFt: number;
  fairPriceLow: number;
  fairPriceHigh: number;
  pricePerSqFt: number;
  benchmarkPricePerSqFt: number;
  priceVerdict: 'underpriced' | 'fair' | 'overpriced';
  priceExplanation: string;
  overallScore: number;
  locationScore: number;
  riskSafetyScore: number;
  documentReadinessScore: number;
  locationBreakdown: LocationMetricBreakdown;
  riskLevel: RiskLevel;
  risks: RiskItem[];
  documentChecklist: DocumentChecklistItem[];
  legalDisclaimer: string;
  executiveSummary: string;
  rentVsBuyInsight: string;
  createdAtIso: string;
}

export interface SavedAnalysisRecord {
  id: string;
  userId: string;
  propertyTitle: string;
  city: string;
  listingType: ListingType;
  askingPrice: number;
  fairPriceLow: number;
  fairPriceHigh: number;
  overallScore: number;
  locationScore: number;
  riskLevel: RiskLevel;
  reportSummary: string;
  createdAt?: unknown;
}

export interface PropertyOrder {
  id: string;
  propertyId: string;
  propertyTitle: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  amount: number;
  paymentMethod: PaymentMethod;
  paymentReference: string;
  status: OrderStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  actorId: string;
  orderId?: string;
  title: string;
  message: string;
  type: 'order_created' | 'payment_confirmed' | 'status_updated' | 'price_alert';
  read: boolean;
  createdAt?: unknown;
}

export interface ComparisonReport {
  winnerTitle: string;
  summary: string;
  valueComparison: string;
  locationComparison: string;
  riskComparison: string;
  recommendation: string;
}
