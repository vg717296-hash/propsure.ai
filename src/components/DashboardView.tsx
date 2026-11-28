import React, { useState } from 'react';
import {
  Bookmark,
  Building2,
  CheckCircle2,
  ImagePlus,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  ListingType,
  OrderStatus,
  PropertyCategory,
  PropertyListing,
  PropertyOrder,
  SavedAnalysisRecord,
  UserProfile,
} from '../types/property';
import { BLUEPRINT_LIMITS, formatCurrency, validateSellerPropertyDraft } from '../utils/propertyMath';

interface DashboardViewProps {
  user: User | null;
  profile: UserProfile | null;
  properties: PropertyListing[];
  savedIds: string[];
  savedAnalyses: SavedAnalysisRecord[];
  orders: PropertyOrder[];
  onSignIn: () => void;
  onSignOut: () => void;
  onAnalyzeProperty: (property: PropertyListing) => void;
  onCreateSellerProperty: (
    draft: {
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
    },
    aiScore: number
  ) => Promise<PropertyListing>;
  onDeleteSellerProperty: (id: string) => Promise<void>;
  onUpdateOrderStatus: (order: PropertyOrder, status: OrderStatus) => Promise<void>;
}

const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  'Austin, TX': { lat: 30.2672, lng: -97.7431 },
  'Charleston, SC': { lat: 32.7765, lng: -79.9311 },
  'Seattle, WA': { lat: 47.6062, lng: -122.3321 },
  'Portland, OR': { lat: 45.5152, lng: -122.6784 },
  'Boston, MA': { lat: 42.3601, lng: -71.0589 },
  'San Diego, CA': { lat: 32.7157, lng: -117.1611 },
};

async function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 960;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        if (dataUrl.length > BLUEPRINT_LIMITS.MAX_IMAGE_DATA_LENGTH) {
          resolve(canvas.toDataURL('image/jpeg', 0.45));
        } else {
          resolve(dataUrl);
        }
      };
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export function DashboardView({
  user,
  profile,
  properties,
  savedIds,
  savedAnalyses,
  orders,
  onSignIn,
  onSignOut,
  onAnalyzeProperty,
  onCreateSellerProperty,
  onDeleteSellerProperty,
  onUpdateOrderStatus,
}: DashboardViewProps) {
  // Seller listing form state
  const [title, setTitle] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Austin, TX');
  const [listingType, setListingType] = useState<ListingType>('sale');
  const [propertyCategory, setPropertyCategory] = useState<PropertyCategory>('modern');
  const [price, setPrice] = useState('');
  const [areaSqFt, setAreaSqFt] = useState('');
  const [bedrooms, setBedrooms] = useState('3');
  const [bathrooms, setBathrooms] = useState('2');
  const [yearBuilt, setYearBuilt] = useState('2021');
  const [lat, setLat] = useState('30.2672');
  const [lng, setLng] = useState('-97.7431');
  const [description, setDescription] = useState('');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!user || !profile) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-5">
          <ShieldCheck className="w-10 h-10 text-emerald-600 mx-auto" />
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Sign In for Role-Based Customer & Seller Dashboards
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-lg mx-auto">
              On your first login, PropSure AI asks whether you are a Customer (evaluating, comparing & reserving properties) or a Seller (publishing estates with photos and managing incoming escrow orders).
            </p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="px-6 py-3 text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
          >
            Continue with Google Login
          </button>
        </div>
      </div>
    );
  }

  const savedProperties = properties.filter((p) => savedIds.includes(p.id));
  const sellerListings = properties.filter((p) => p.sellerId === user.uid);

  const handleCityPreset = (selectedCity: string) => {
    setCity(selectedCity);
    const coords = CITY_COORDS[selectedCity];
    if (coords) {
      setLat(String(coords.lat));
      setLng(String(coords.lng));
    }
  };

  const handleImageFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setFormError(null);
    try {
      const remaining = BLUEPRINT_LIMITS.MAX_IMAGES - imageUrls.length;
      const toProcess = files.slice(0, remaining);
      const compressed = await Promise.all(toProcess.map((f) => compressImageFileToDataUrl(f)));
      setImageUrls((prev) => [...prev, ...compressed].slice(0, BLUEPRINT_LIMITS.MAX_IMAGES));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to process image upload.');
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    if (imageUrls.length >= BLUEPRINT_LIMITS.MAX_IMAGES) {
      setFormError(`Maximum ${BLUEPRINT_LIMITS.MAX_IMAGES} estate images allowed.`);
      return;
    }
    setImageUrls((prev) => [...prev, trimmed]);
    setImageUrlInput('');
  };

  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const draft = {
      title,
      address,
      city,
      listingType,
      propertyCategory,
      price: Number(price),
      areaSqFt: Number(areaSqFt),
      bedrooms: Number(bedrooms),
      bathrooms: Number(bathrooms),
      yearBuilt: Number(yearBuilt),
      lat: Number(lat),
      lng: Number(lng),
      imageUrls,
      description,
    };

    const check = validateSellerPropertyDraft(draft);
    if (!check.valid) {
      setFormError(check.errors[0]);
      return;
    }

    setSubmitting(true);
    try {
      const created = await onCreateSellerProperty(draft, 86);
      setFormSuccess(`Published "${created.title}" with ${created.imageUrls.length} estate image(s).`);
      setTitle('');
      setAddress('');
      setPrice('');
      setAreaSqFt('');
      setDescription('');
      setImageUrls([]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to publish listing.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Profile & Role Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            Role-Based Workspace · {profile.role === 'seller' ? 'Seller Account' : 'Customer Account'}
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
            Welcome, {profile.displayName}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Preferred Market: {profile.preferredCity || 'Austin, TX'} · {orders.length} Active Order(s)
          </p>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors self-start sm:self-auto"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* RBAC: Seller Studio vs Customer Dashboard */}
      {profile.role === 'seller' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Seller Publish Form — Explicitly asks for Estate Images */}
          <form
            onSubmit={handleCreateListing}
            className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Publish Estate for Sale or Rent
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Verified Seller access. Estate images are required so buyers can inspect architectural quality and condition.
              </p>
            </div>

            {/* Required Estate Images Uploader */}
            <div className="p-4 rounded-xl border border-dashed border-emerald-400 dark:border-emerald-700 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <ImagePlus className="w-4 h-4 text-emerald-600" />
                  <span>Estate Photographs for Sale (Required, 1–6 images)</span>
                </span>
                <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                  {imageUrls.length}/{BLUEPRINT_LIMITS.MAX_IMAGES}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Estate Images</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleImageFiles}
                    className="sr-only"
                  />
                </label>

                <div className="flex-1 flex items-center gap-1.5 min-w-[200px]">
                  <input
                    type="url"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder="Or paste estate image URL..."
                    aria-label="Estate image URL"
                    className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={handleAddImageUrl}
                    className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-100"
                  >
                    Add
                  </button>
                </div>
              </div>

              {imageUrls.length > 0 && (
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {imageUrls.map((src, idx) => (
                    <div key={idx} className="relative rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 aspect-[4/3]">
                      <img src={src} alt={`Estate preview ${idx + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        aria-label={`Remove estate image ${idx + 1}`}
                        onClick={() => setImageUrls((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute top-1 right-1 p-1 rounded bg-black/70 text-white hover:bg-black"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="s-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Estate Title
              </label>
              <input
                id="s-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Limestone Courtyard Residence"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="s-city" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  City
                </label>
                <select
                  id="s-city"
                  value={city}
                  onChange={(e) => handleCityPreset(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {Object.keys(CITY_COORDS).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="s-type" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Listing Type
                </label>
                <select
                  id="s-type"
                  value={listingType}
                  onChange={(e) => setListingType(e.target.value as ListingType)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="sale">For Sale</option>
                  <option value="rent">For Rent</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="s-addr" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Street Address
              </label>
              <input
                id="s-addr"
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="415 Heritage Oaks Drive"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="s-price" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Price ($)
                </label>
                <input
                  id="s-price"
                  type="number"
                  required
                  min={100}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="s-area" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Area (sq ft)
                </label>
                <input
                  id="s-area"
                  type="number"
                  required
                  min={100}
                  value={areaSqFt}
                  onChange={(e) => setAreaSqFt(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="s-cat" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Style
                </label>
                <select
                  id="s-cat"
                  value={propertyCategory}
                  onChange={(e) => setPropertyCategory(e.target.value as PropertyCategory)}
                  className="w-full px-2.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="modern">Modern</option>
                  <option value="heritage">Heritage Living</option>
                  <option value="penthouse">Penthouse</option>
                  <option value="eco">Eco Home</option>
                  <option value="loft">Loft</option>
                  <option value="coastal">Coastal</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="s-beds" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Beds
                </label>
                <input
                  id="s-beds"
                  type="number"
                  value={bedrooms}
                  onChange={(e) => setBedrooms(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="s-baths" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Baths
                </label>
                <input
                  id="s-baths"
                  type="number"
                  value={bathrooms}
                  onChange={(e) => setBathrooms(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="s-year" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Year Built
                </label>
                <input
                  id="s-year"
                  type="number"
                  value={yearBuilt}
                  onChange={(e) => setYearBuilt(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label htmlFor="s-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Estate Description & Document Readiness
              </label>
              <textarea
                id="s-desc"
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe architectural features, title survey status, upgrades..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            {formError && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                {formError}
              </div>
            )}
            {formSuccess && (
              <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{formSuccess}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              <span>{submitting ? 'Publishing...' : 'Publish Estate Listing'}</span>
            </button>
          </form>

          {/* Seller Listings & Incoming Escrow Orders */}
          <div className="lg:col-span-6 space-y-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                My Published Estates ({sellerListings.length})
              </h2>
              {sellerListings.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No estates published under your seller account yet. Use the form to upload estate photographs and publish.
                </p>
              ) : (
                <div className="space-y-3">
                  {sellerListings.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-lg border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={item.imageUrls[0]}
                          alt={item.title}
                          className="w-14 h-12 object-cover rounded border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {item.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                            {formatCurrency(item.price, item.listingType)} · {item.status}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteSellerProperty(item.id)}
                        aria-label={`Delete ${item.title}`}
                        className="p-2 text-slate-500 hover:text-red-600 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Incoming Orders for Seller */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Escrow Reservations & Order Updates ({orders.length})
              </h2>
              {orders.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No buyer reservations yet. Real-time notifications will appear here when a buyer deposits escrow.
                </p>
              ) : (
                <div className="space-y-3">
                  {orders.map((order) => (
                    <div
                      key={order.id}
                      className="p-4 rounded-lg border border-slate-100 dark:border-slate-800 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {order.propertyTitle}
                        </p>
                        <span className="font-mono-tabular text-xs font-bold text-emerald-700 dark:text-emerald-400">
                          {formatCurrency(order.amount)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Buyer: {order.buyerName} · Ref: <span className="font-mono-tabular">{order.paymentReference}</span> · Status: {order.status.replace('_', ' ')}
                      </p>
                      {(order.status === 'escrow_held' || order.status === 'inspection_scheduled') && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {order.status === 'escrow_held' && (
                            <button
                              type="button"
                              onClick={() => onUpdateOrderStatus(order, 'inspection_scheduled')}
                              className="px-3 py-1.5 text-xs font-semibold rounded-md bg-blue-600 text-white hover:bg-blue-700"
                            >
                              Schedule Inspection
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onUpdateOrderStatus(order, 'completed')}
                            className="px-3 py-1.5 text-xs font-semibold rounded-md bg-emerald-600 text-white hover:bg-emerald-700"
                          >
                            Complete Closing
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Customer Dashboard */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Saved Properties */}
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-emerald-600" />
                <span>Saved Estates ({savedProperties.length})</span>
              </h2>
            </div>
            {savedProperties.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Save any estate from Explore to track price and score changes across sessions.
              </p>
            ) : (
              <div className="space-y-3">
                {savedProperties.map((prop) => (
                  <div
                    key={prop.id}
                    className="p-3.5 rounded-lg border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={prop.imageUrls[0]}
                        alt={prop.title}
                        className="w-14 h-12 object-cover rounded border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {prop.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                          {formatCurrency(prop.price, prop.listingType)} · Score {prop.aiScore}/100
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAnalyzeProperty(prop)}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 shrink-0"
                    >
                      Evaluate
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Saved AI Evaluation Reports */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Saved AI Decision Reports ({savedAnalyses.length})
              </h3>
              {savedAnalyses.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Run an evaluation in the AI Analyzer and click Save Report to keep it here.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {savedAnalyses.map((rep) => (
                    <div
                      key={rep.id}
                      className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white">
                          {rep.propertyTitle} ({rep.city})
                        </span>
                        <span className="font-mono-tabular text-xs font-bold text-emerald-700 dark:text-emerald-400">
                          {rep.overallScore}/100
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        Fair Value: {formatCurrency(rep.fairPriceLow, rep.listingType)} –{' '}
                        {formatCurrency(rep.fairPriceHigh, rep.listingType)} · Risk: {rep.riskLevel}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Customer Orders & Escrow Tracking */}
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-blue-600" />
              <span>My Reservations & Escrow Payments ({orders.length})</span>
            </h2>
            {orders.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No reservations yet. Click Reserve on any estate to initiate an insured escrow deposit.
              </p>
            ) : (
              <div className="space-y-3">
                {orders.map((order) => (
                  <div
                    key={order.id}
                    className="p-4 rounded-lg border border-slate-100 dark:border-slate-800 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {order.propertyTitle}
                      </span>
                      <span className="font-mono-tabular text-xs font-bold text-slate-900 dark:text-white">
                        {formatCurrency(order.amount)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Ref: <span className="font-mono-tabular">{order.paymentReference}</span> · Method: {order.paymentMethod} · Status:{' '}
                      <strong className="text-emerald-700 dark:text-emerald-400 capitalize">
                        {order.status.replace('_', ' ')}
                      </strong>
                    </p>
                    {order.status === 'escrow_held' && (
                      <button
                        type="button"
                        onClick={() => onUpdateOrderStatus(order, 'cancelled')}
                        className="px-3 py-1.5 text-xs font-medium rounded-md border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                      >
                        Cancel & Refund Escrow
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
