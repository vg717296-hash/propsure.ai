import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  Calculator,
  CheckCircle2,
  FileCheck2,
  Loader2,
  MapPin,
  MessageSquare,
  Send,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { SEED_PRESET_REPORTS, SEED_PROPERTIES } from '../data/seedProperties';
import { AIPropertyReport, ListingType, PropertyCategory, PropertyListing } from '../types/property';
import { calculateTrueCost, formatCurrency } from '../utils/propertyMath';

interface PropertyAnalyzerViewProps {
  initialProperty: PropertyListing | null;
  isAuthenticated: boolean;
  onSaveReport: (report: AIPropertyReport) => Promise<void>;
  onRequireSignIn: () => void;
}

export function PropertyAnalyzerView({
  initialProperty,
  isAuthenticated,
  onSaveReport,
  onRequireSignIn,
}: PropertyAnalyzerViewProps) {
  const [propertyTitle, setPropertyTitle] = useState(
    initialProperty?.title || SEED_PROPERTIES[0].title
  );
  const [address, setAddress] = useState(initialProperty?.address || SEED_PROPERTIES[0].address);
  const [city, setCity] = useState(initialProperty?.city || SEED_PROPERTIES[0].city);
  const [listingType, setListingType] = useState<ListingType>(
    initialProperty?.listingType || SEED_PROPERTIES[0].listingType
  );
  const [propertyCategory, setPropertyCategory] = useState<PropertyCategory>(
    initialProperty?.propertyCategory || SEED_PROPERTIES[0].propertyCategory
  );
  const [askingPrice, setAskingPrice] = useState(
    String(initialProperty?.price || SEED_PROPERTIES[0].price)
  );
  const [areaSqFt, setAreaSqFt] = useState(
    String(initialProperty?.areaSqFt || SEED_PROPERTIES[0].areaSqFt)
  );
  const [bedrooms, setBedrooms] = useState(String(initialProperty?.bedrooms ?? 4));
  const [bathrooms, setBathrooms] = useState(String(initialProperty?.bathrooms ?? 4));
  const [yearBuilt, setYearBuilt] = useState(String(initialProperty?.yearBuilt ?? 2023));
  const [notes, setNotes] = useState(initialProperty?.description || '');

  const [report, setReport] = useState<AIPropertyReport>(
    (initialProperty && SEED_PRESET_REPORTS[initialProperty.id]) ||
      SEED_PRESET_REPORTS['prop-travertine-villa']
  );
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // True Cost Calculator state
  const [downPaymentPct, setDownPaymentPct] = useState(20);
  const [interestRatePct, setInterestRatePct] = useState(6.5);
  const [loanTermYears, setLoanTermYears] = useState(30);
  const [propertyTaxAnnualPct, setPropertyTaxAnnualPct] = useState(1.25);
  const [stampDutyPct, setStampDutyPct] = useState(4.0);
  const [maintenancePerSqFt, setMaintenancePerSqFt] = useState(0.32);

  // AI Property Assistant Q&A
  const [assistantQuestion, setAssistantQuestion] = useState('');
  const [assistantMessages, setAssistantMessages] = useState<
    { role: 'user' | 'assistant'; text: string }[]
  >([
    {
      role: 'assistant',
      text: 'Ask me about hidden closing costs, fair price negotiation margins, neighborhood risks, or legal document checks for this estate.',
    },
  ]);
  const [assistantLoading, setAssistantLoading] = useState(false);

  useEffect(() => {
    if (!initialProperty) return;
    setPropertyTitle(initialProperty.title);
    setAddress(initialProperty.address);
    setCity(initialProperty.city);
    setListingType(initialProperty.listingType);
    setPropertyCategory(initialProperty.propertyCategory);
    setAskingPrice(String(initialProperty.price));
    setAreaSqFt(String(initialProperty.areaSqFt));
    setBedrooms(String(initialProperty.bedrooms));
    setBathrooms(String(initialProperty.bathrooms));
    setYearBuilt(String(initialProperty.yearBuilt));
    setNotes(initialProperty.description);
    setSaveSuccess(false);
    if (SEED_PRESET_REPORTS[initialProperty.id]) {
      setReport(SEED_PRESET_REPORTS[initialProperty.id]);
    }
  }, [initialProperty]);

  const trueCost = useMemo(
    () =>
      calculateTrueCost({
        listingType: report.listingType,
        askingPrice: report.askingPrice,
        areaSqFt: report.areaSqFt,
        downPaymentPct,
        interestRatePct,
        loanTermYears,
        propertyTaxAnnualPct,
        monthlyMaintenancePerSqFt: maintenancePerSqFt,
        stampDutyPct,
      }),
    [
      report.listingType,
      report.askingPrice,
      report.areaSqFt,
      downPaymentPct,
      interestRatePct,
      loanTermYears,
      propertyTaxAnnualPct,
      maintenancePerSqFt,
      stampDutyPct,
    ]
  );

  const handleAnalyzeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAnalysisError(null);
    setSaveSuccess(false);

    if (!propertyTitle.trim() || !city.trim() || Number(askingPrice) <= 0 || Number(areaSqFt) < 100) {
      setAnalysisError('Enter a valid property title, city, positive asking price, and area (>= 100 sq ft).');
      return;
    }

    setIsAnalyzing(true);
    try {
      const res = await fetch('/api/analyze-property', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyTitle,
          address,
          city,
          listingType,
          propertyCategory,
          askingPrice: Number(askingPrice),
          areaSqFt: Number(areaSqFt),
          bedrooms: Number(bedrooms),
          bathrooms: Number(bathrooms),
          yearBuilt: Number(yearBuilt),
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AI analysis failed.');
      }
      setReport(data as AIPropertyReport);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Unable to complete AI analysis.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSaveReport = async () => {
    if (!isAuthenticated) {
      onRequireSignIn();
      return;
    }
    setIsSaving(true);
    try {
      await onSaveReport(report);
      setSaveSuccess(true);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Unable to save report.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAskAssistant = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = assistantQuestion.trim();
    if (!q || assistantLoading) return;
    setAssistantMessages((prev) => [...prev, { role: 'user', text: q }]);
    setAssistantQuestion('');
    setAssistantLoading(true);
    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          propertyContext: {
            title: report.propertyTitle,
            city: report.city,
            listingType: report.listingType,
            askingPrice: report.askingPrice,
            fairPriceLow: report.fairPriceLow,
            fairPriceHigh: report.fairPriceHigh,
            overallScore: report.overallScore,
            riskLevel: report.riskLevel,
            trueMonthlyCost: trueCost.trueMonthlyCost,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Assistant unavailable.');
      setAssistantMessages((prev) => [...prev, { role: 'assistant', text: data.answer }]);
    } catch (err) {
      setAssistantMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Unable to answer right now.',
        },
      ]);
    } finally {
      setAssistantLoading(false);
    }
  };

  const verdictColor =
    report.priceVerdict === 'underpriced'
      ? 'text-emerald-700 dark:text-emerald-400'
      : report.priceVerdict === 'fair'
      ? 'text-blue-700 dark:text-blue-400'
      : 'text-red-600 dark:text-red-400';

  const riskTextStyle = (sev: string) =>
    sev === 'low'
      ? 'text-emerald-700 dark:text-emerald-400'
      : sev === 'moderate'
      ? 'text-amber-700 dark:text-amber-400'
      : 'text-red-700 dark:text-red-400';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            AI Property Evaluation & True Cost Engine
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Enter any estate details to generate an explainable Property Score, fair price estimate, risk breakdown, document checklist, and true cost model.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSaveReport}
          disabled={isSaving}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-emerald-600 text-white hover:bg-slate-800 dark:hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0"
        >
          <BookmarkCheck className="w-4 h-4" />
          <span>{saveSuccess ? 'Saved to Account' : isSaving ? 'Saving...' : 'Save Report to Account'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Property Input Form + AI Assistant */}
        <div className="lg:col-span-4 space-y-6">
          <form
            onSubmit={handleAnalyzeSubmit}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
          >
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Property Details
            </h2>

            <div>
              <label htmlFor="an-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Property Title
              </label>
              <input
                id="an-title"
                type="text"
                required
                value={propertyTitle}
                onChange={(e) => setPropertyTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="an-city" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  City
                </label>
                <input
                  id="an-city"
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="an-type" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Transaction
                </label>
                <select
                  id="an-type"
                  value={listingType}
                  onChange={(e) => setListingType(e.target.value as ListingType)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="sale">Buy (For Sale)</option>
                  <option value="rent">Rent (Monthly)</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="an-address" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Street Address
              </label>
              <input
                id="an-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="an-price" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {listingType === 'rent' ? 'Asking Rent ($/mo)' : 'Asking Price ($)'}
                </label>
                <input
                  id="an-price"
                  type="number"
                  min={100}
                  required
                  value={askingPrice}
                  onChange={(e) => setAskingPrice(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="an-area" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Area (sq ft)
                </label>
                <input
                  id="an-area"
                  type="number"
                  min={100}
                  required
                  value={areaSqFt}
                  onChange={(e) => setAreaSqFt(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="an-beds" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Beds
                </label>
                <input
                  id="an-beds"
                  type="number"
                  min={0}
                  value={bedrooms}
                  onChange={(e) => setBedrooms(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="an-baths" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Baths
                </label>
                <input
                  id="an-baths"
                  type="number"
                  min={0}
                  value={bathrooms}
                  onChange={(e) => setBathrooms(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="an-year" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Built
                </label>
                <input
                  id="an-year"
                  type="number"
                  min={1800}
                  max={2030}
                  value={yearBuilt}
                  onChange={(e) => setYearBuilt(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label htmlFor="an-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Architectural Style
              </label>
              <select
                id="an-category"
                value={propertyCategory}
                onChange={(e) => setPropertyCategory(e.target.value as PropertyCategory)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="modern">Modern Residence</option>
                <option value="heritage">Heritage Living</option>
                <option value="penthouse">Skyline Penthouse</option>
                <option value="eco">Eco Courtyard</option>
                <option value="loft">Urban Loft</option>
                <option value="coastal">Coastal Villa</option>
              </select>
            </div>

            <div>
              <label htmlFor="an-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Context & Condition Notes
              </label>
              <textarea
                id="an-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Near transit, flood plain notes, HOA rules, renovation history..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            {analysisError && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                {analysisError}
              </div>
            )}

            <button
              type="submit"
              disabled={isAnalyzing}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing with PropSure AI...</span>
                </>
              ) : (
                <span>Run AI Property Evaluation</span>
              )}
            </button>
          </form>

          {/* AI Property Assistant */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                AI Property Assistant
              </h2>
            </div>

            <div className="max-h-56 overflow-y-auto space-y-2.5 pr-1">
              {assistantMessages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-lg text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-slate-900 dark:text-slate-100 ml-6'
                      : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 mr-4'
                  }`}
                >
                  {msg.text}
                </div>
              ))}
              {assistantLoading && (
                <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Thinking...</span>
                </div>
              )}
            </div>

            <form onSubmit={handleAskAssistant} className="flex items-center gap-2">
              <label htmlFor="assistant-input" className="sr-only">
                Ask AI Property Assistant
              </label>
              <input
                id="assistant-input"
                type="text"
                value={assistantQuestion}
                onChange={(e) => setAssistantQuestion(e.target.value)}
                placeholder="Ask about fair offer or risks..."
                className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={assistantLoading}
                aria-label="Send question to AI assistant"
                className="p-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>

        {/* Right Column: Property Score Dashboard, Fair Price, Location, Risk, Documents, True Cost */}
        <div className="lg:col-span-8 space-y-6">
          {/* Score + Fair Price Summary */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {report.city} · {report.listingType === 'rent' ? 'Rental Evaluation' : 'Purchase Evaluation'}
                </p>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                  {report.propertyTitle}
                </h2>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <div className="text-right">
                  <span className="block text-xs text-slate-500 dark:text-slate-400">Property Score</span>
                  <span className="font-mono-tabular text-3xl font-bold text-emerald-700 dark:text-emerald-400">
                    {report.overallScore}
                    <span className="text-sm font-normal text-slate-500 dark:text-slate-400">/100</span>
                  </span>
                </div>
              </div>
            </div>

            {/* 4 Key Valuation & Score Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800">
                <span className="text-xs text-slate-500 dark:text-slate-400">Asking Price</span>
                <p className="font-mono-tabular text-lg font-bold text-slate-900 dark:text-white mt-1">
                  {formatCurrency(report.askingPrice, report.listingType)}
                </p>
                <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  ${report.pricePerSqFt}/sq ft
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800">
                <span className="text-xs text-slate-500 dark:text-slate-400">AI Fair Price Range</span>
                <p className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white mt-1">
                  {formatCurrency(report.fairPriceLow, report.listingType)} –{' '}
                  {formatCurrency(report.fairPriceHigh, report.listingType)}
                </p>
                <p className={`text-xs font-semibold capitalize mt-0.5 ${verdictColor}`}>
                  Verdict: {report.priceVerdict}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800">
                <span className="text-xs text-slate-500 dark:text-slate-400">Location Quality</span>
                <p className="font-mono-tabular text-lg font-bold text-slate-900 dark:text-white mt-1">
                  {report.locationScore} / 100
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Transit, Safety & Env
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800">
                <span className="text-xs text-slate-500 dark:text-slate-400">True Monthly Cost</span>
                <p className="font-mono-tabular text-lg font-bold text-blue-700 dark:text-blue-400 mt-1">
                  {formatCurrency(trueCost.trueMonthlyCost)}/mo
                </p>
                <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  +{trueCost.hiddenCostPct}% hidden overhead
                </p>
              </div>
            </div>

            {/* Smart Report Executive Summary & Rent vs Buy */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                  <span>AI Fair Price & Executive Summary</span>
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {report.executiveSummary} {report.priceExplanation}
                </p>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-blue-600" />
                  <span>Rental vs. Buying Decision Insight</span>
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {report.rentVsBuyInsight}
                </p>
              </div>
            </div>
          </div>

          {/* Location Quality Score + Property Risk Analyzer */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Location Quality Score */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Location & Environment Assessment
                </h3>
                <span className="font-mono-tabular text-sm font-bold text-blue-600 dark:text-blue-400">
                  {report.locationScore}/100
                </span>
              </div>

              <div className="space-y-3">
                {[
                  { label: 'Transit & Connectivity', val: report.locationBreakdown.transitScore },
                  { label: 'Schools, Parks & Amenities', val: report.locationBreakdown.amenitiesScore },
                  { label: 'Air, Noise & Green Cover', val: report.locationBreakdown.environmentScore },
                  { label: 'Neighborhood Safety', val: report.locationBreakdown.safetyScore },
                ].map((metric) => (
                  <div key={metric.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-300">{metric.label}</span>
                      <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                        {metric.val}/100
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 dark:bg-emerald-500 rounded-full"
                        style={{ width: `${Math.min(100, Math.max(5, metric.val))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-2 border-t border-slate-100 dark:border-slate-800">
                {report.locationBreakdown.neighborhoodSummary}
              </p>
            </div>

            {/* Property Risk Analyzer */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-600" />
                  <span>Property Risk Analyzer</span>
                </h3>
                <span className={`text-xs font-semibold capitalize ${riskTextStyle(report.riskLevel)}`}>
                  {report.riskLevel} risk
                </span>
              </div>

              <div className="space-y-3">
                {report.risks.map((risk, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        {risk.category}
                      </span>
                      <span className={`text-[11px] font-semibold capitalize ${riskTextStyle(risk.severity)}`}>
                        {risk.severity}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{risk.summary}</p>
                    <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                      Action: {risk.mitigation}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Interactive True Cost Calculator */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Calculator className="w-4 h-4 text-emerald-600" />
                <span>True Cost Calculator (Hidden Cost Transparency)</span>
              </h3>
              <span className="font-mono-tabular text-xs font-semibold text-slate-600 dark:text-slate-300">
                5-Year Total: {formatCurrency(trueCost.fiveYearTotalCost)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {report.listingType === 'sale' && (
                <>
                  <label className="block space-y-1">
                    <span className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
                      <span>Down Payment</span>
                      <span className="font-mono-tabular font-semibold">{downPaymentPct}%</span>
                    </span>
                    <input
                      type="range"
                      min={5}
                      max={60}
                      step={5}
                      value={downPaymentPct}
                      onChange={(e) => setDownPaymentPct(Number(e.target.value))}
                      className="w-full accent-emerald-600"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
                      <span>Mortgage APR</span>
                      <span className="font-mono-tabular font-semibold">{interestRatePct}%</span>
                    </span>
                    <input
                      type="range"
                      min={3}
                      max={10}
                      step={0.25}
                      value={interestRatePct}
                      onChange={(e) => setInterestRatePct(Number(e.target.value))}
                      className="w-full accent-emerald-600"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
                      <span>Stamp Duty & Legal</span>
                      <span className="font-mono-tabular font-semibold">{stampDutyPct}%</span>
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={8}
                      step={0.5}
                      value={stampDutyPct}
                      onChange={(e) => setStampDutyPct(Number(e.target.value))}
                      className="w-full accent-emerald-600"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
                      <span>Loan Term</span>
                      <span className="font-mono-tabular font-semibold">{loanTermYears} yrs</span>
                    </span>
                    <input
                      type="range"
                      min={10}
                      max={30}
                      step={5}
                      value={loanTermYears}
                      onChange={(e) => setLoanTermYears(Number(e.target.value))}
                      className="w-full accent-emerald-600"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
                      <span>Annual Property Tax</span>
                      <span className="font-mono-tabular font-semibold">{propertyTaxAnnualPct}%</span>
                    </span>
                    <input
                      type="range"
                      min={0.5}
                      max={3}
                      step={0.1}
                      value={propertyTaxAnnualPct}
                      onChange={(e) => setPropertyTaxAnnualPct(Number(e.target.value))}
                      className="w-full accent-emerald-600"
                    />
                  </label>
                </>
              )}
              <label className="block space-y-1">
                <span className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
                  <span>HOA / Maintenance ($/sq ft)</span>
                  <span className="font-mono-tabular font-semibold">${maintenancePerSqFt.toFixed(2)}</span>
                </span>
                <input
                  type="range"
                  min={0.1}
                  max={1.2}
                  step={0.05}
                  value={maintenancePerSqFt}
                  onChange={(e) => setMaintenancePerSqFt(Number(e.target.value))}
                  className="w-full accent-emerald-600"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400">Upfront Cash Needed</span>
                <p className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white">
                  {formatCurrency(trueCost.upfrontCashNeeded)}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400">Closing / Move-in Fees</span>
                <p className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white">
                  {formatCurrency(trueCost.closingOrLegalFees)}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400">Monthly Base + Tax</span>
                <p className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white">
                  {formatCurrency(trueCost.monthlyPrincipalInterest + trueCost.monthlyTax)}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400">Monthly Upkeep & Ins.</span>
                <p className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white">
                  {formatCurrency(trueCost.monthlyMaintenance + trueCost.monthlyInsurance)}
                </p>
              </div>
            </div>
          </div>

          {/* AI Documents Checklist + Legal Disclaimer */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-blue-600" />
                <span>AI Legal & Compliance Document Checklist</span>
              </h3>
              <span className="font-mono-tabular text-xs font-semibold text-slate-600 dark:text-slate-300">
                Readiness {report.documentReadinessScore}/100
              </span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {report.documentChecklist.map((docItem, idx) => (
                <div key={idx} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-white">{docItem.name}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">{docItem.purpose}</p>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300 shrink-0">
                    {docItem.priority === 'essential' ? 'Essential' : 'Recommended'} ·{' '}
                    {docItem.status === 'verify_required' ? 'Verify with Counsel' : 'Standard Check'}
                  </span>
                </div>
              ))}
            </div>

            <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <p>{report.legalDisclaimer}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
