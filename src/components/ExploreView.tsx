import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Building2,
  GitCompare,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { HERO_ESTATE_IMAGE } from '../data/seedProperties';
import { ListingType, PropertyCategory, PropertyListing } from '../types/property';
import { formatCurrency } from '../utils/propertyMath';

interface ExploreViewProps {
  properties: PropertyListing[];
  savedIds: string[];
  onToggleSave: (id: string) => void;
  onAnalyzeProperty: (property: PropertyListing) => void;
  onCompareProperty: (property: PropertyListing) => void;
  onReserveProperty: (property: PropertyListing) => void;
  onNavigateAnalyzer: () => void;
  onNavigateMap: () => void;
}

type CatalogFilter = 'all' | 'sale' | 'rent' | 'heritage';

const COMPARISON_ROWS = [
  { traditional: 'Lists houses without context', propsure: 'Evaluates buy & rent decisions end-to-end' },
  { traditional: 'Displays unverified asking prices', propsure: 'Estimates AI fair-market price range' },
  { traditional: 'Shows static property images', propsure: 'Analyzes property risks & structural context' },
  { traditional: 'Limited side-by-side comparison', propsure: 'Multi-factor Property Score (0–100)' },
  { traditional: 'Basic neighborhood label', propsure: 'Location, transit & environment quality score' },
  { traditional: 'Buyer researches legal & hidden costs alone', propsure: 'Consolidated decision report & True Cost' },
];

export function ExploreView({
  properties,
  savedIds,
  onToggleSave,
  onAnalyzeProperty,
  onCompareProperty,
  onReserveProperty,
  onNavigateAnalyzer,
  onNavigateMap,
}: ExploreViewProps) {
  const [filter, setFilter] = useState<CatalogFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredProperties = useMemo(() => {
    return properties.filter((item) => {
      if (filter === 'sale' && item.listingType !== 'sale') return false;
      if (filter === 'rent' && item.listingType !== 'rent') return false;
      if (filter === 'heritage' && item.propertyCategory !== 'heritage') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${item.title} ${item.city} ${item.address} ${item.propertyCategory}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [properties, filter, searchQuery]);

  const categoryLabel = (cat: PropertyCategory, type: ListingType) => {
    const map: Record<PropertyCategory, string> = {
      modern: 'Modern',
      heritage: 'Heritage Living',
      penthouse: 'Penthouse',
      eco: 'Eco Courtyard',
      loft: 'Urban Loft',
      coastal: 'Coastal Villa',
    };
    return `${map[cat]} · ${type === 'sale' ? 'For Sale' : 'For Rent'}`;
  };

  return (
    <div className="space-y-14 pb-16">
      {/* Split Architectural Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-10">
            <div className="space-y-5">
              <p className="text-xs font-semibold tracking-wide text-emerald-700 dark:text-emerald-400">
                Smart & Trustworthy Real Estate Decision Assistant
              </p>
              <h1
                className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.12]"
                style={{ textWrap: 'balance' }}
              >
                Know the true value, hidden risks, and real cost before you buy or rent.
              </h1>
              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Most platforms only show listings. PropSure AI evaluates fair market value, location quality, legal document readiness, and lifetime ownership costs in one transparent decision report.
              </p>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onNavigateAnalyzer}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Evaluate a Property</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onNavigateMap}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <MapPin className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Explore Interactive Map</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 min-h-[320px] lg:min-h-[420px] bg-slate-200 dark:bg-slate-800">
            <img
              src={HERO_ESTATE_IMAGE}
              alt="Modern travertine and glass residence evaluated by PropSure AI"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover lg:h-full"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
            <div className="absolute bottom-0 inset-x-0 p-6 text-white flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs text-slate-200 mb-1">
                  Featured Evaluation · Austin, TX · Modern Villa
                </p>
                <h2 className="font-display text-xl font-bold text-white">
                  Travertine Reflecting Pavilion
                </h2>
              </div>
              <div className="flex items-baseline gap-4 shrink-0">
                <div>
                  <span className="block text-[11px] text-slate-300">Asking</span>
                  <span className="font-mono-tabular text-base font-bold text-white">$1,280,000</span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-300">Property Score</span>
                  <span className="font-mono-tabular text-base font-bold text-emerald-400">91 / 100</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 4-Column Pipeline KPI Strip below Hero Split */}
        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { step: '01. Enter Details', desc: 'Property specs, price & location' },
            { step: '02. AI Analysis', desc: 'Fair price range & hidden risks' },
            { step: '03. Property Score', desc: 'Explainable 0–100 weighted index' },
            { step: '04. Smart Report', desc: 'Checklist, true cost & verdict' },
          ].map((item) => (
            <div
              key={item.step}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4"
            >
              <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">{item.step}</p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Verified Property Catalog */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Verified Estates & Heritage Living
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Browse active sale, rental, and restored heritage properties with pre-scored transparency.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <label htmlFor="catalog-search" className="sr-only">
                Search properties by title or city
              </label>
              <input
                id="catalog-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search city or estate..."
                className="pl-9 pr-4 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 w-full sm:w-56"
              />
            </div>

            <div
              role="group"
              aria-label="Filter estates"
              className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'sale', label: 'For Sale' },
                  { id: 'rent', label: 'For Rent' },
                  { id: 'heritage', label: 'Heritage Living' },
                ] as { id: CatalogFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    filter === tab.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredProperties.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
            <Building2 className="w-8 h-8 text-slate-400 mx-auto mb-3" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              No matching properties found
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 mb-4">
              Try clearing your search filter or evaluate a custom property directly in the AI Analyzer.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setSearchQuery('');
              }}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProperties.map((property) => {
              const isSaved = savedIds.includes(property.id);
              const primaryImage = property.imageUrls[0];
              return (
                <article
                  key={property.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <div className="relative aspect-[4/3] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    {primaryImage ? (
                      <img
                        src={primaryImage}
                        alt={property.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 p-4">
                        <Building2 className="w-8 h-8 mb-2" />
                        <span className="text-xs">{property.title}</span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleSave(property.id)}
                      aria-label={isSaved ? `Remove ${property.title} from saved` : `Save ${property.title}`}
                      className="absolute top-3 right-3 p-2 rounded-lg bg-white/90 dark:bg-slate-900/90 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 transition-colors"
                    >
                      <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-emerald-600 text-emerald-600' : ''}`} />
                    </button>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {categoryLabel(property.propertyCategory, property.listingType)}
                      </p>
                      <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white leading-snug">
                        {property.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {property.city} · {property.bedrooms} bd · {property.bathrooms} ba ·{' '}
                        <span className="font-mono-tabular">{property.areaSqFt.toLocaleString()} sq ft</span>
                      </p>
                      <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                        {property.description}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-mono-tabular text-lg font-bold text-slate-900 dark:text-white">
                          {formatCurrency(property.price, property.listingType)}
                        </span>
                        <span className="font-mono-tabular text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          Score {property.aiScore}/100 ·{' '}
                          {property.status === 'available'
                            ? 'Available'
                            : property.status === 'reserved'
                            ? 'Reserved'
                            : 'Sold'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => onAnalyzeProperty(property)}
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          <span>Analyze</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onCompareProperty(property)}
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                        >
                          <GitCompare className="w-3.5 h-3.5" />
                          <span>Compare</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onReserveProperty(property)}
                          disabled={property.status !== 'available'}
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-medium rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 disabled:opacity-45 transition-colors whitespace-nowrap"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>{property.status === 'available' ? 'Reserve' : 'Locked'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Traditional Platforms vs PropSure AI Table */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="p-6 sm:p-8 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Why PropSure AI Differs From Traditional Listing Websites
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Explainable, multi-factor property decision intelligence instead of passive real estate catalogs.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                  <th className="py-3.5 px-6 font-semibold text-slate-600 dark:text-slate-400">
                    Traditional Property Platform
                  </th>
                  <th className="py-3.5 px-6 font-semibold text-emerald-700 dark:text-emerald-400">
                    PropSure AI Decision Engine
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.propsure} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3.5 px-6 text-slate-600 dark:text-slate-400">{row.traditional}</td>
                    <td className="py-3.5 px-6 font-medium text-slate-900 dark:text-slate-100">{row.propsure}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
