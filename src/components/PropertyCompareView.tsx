import React, { useMemo, useState } from 'react';
import { GitCompare, Loader2, Sparkles } from 'lucide-react';
import { ComparisonReport, PropertyListing } from '../types/property';
import { calculateTrueCost, formatCurrency } from '../utils/propertyMath';

interface PropertyCompareViewProps {
  properties: PropertyListing[];
  initialPropertyAId?: string;
  onAnalyzeProperty: (property: PropertyListing) => void;
}

export function PropertyCompareView({
  properties,
  initialPropertyAId,
  onAnalyzeProperty,
}: PropertyCompareViewProps) {
  const [idA, setIdA] = useState(initialPropertyAId || properties[0]?.id || '');
  const [idB, setIdB] = useState(
    properties.find((p) => p.id !== (initialPropertyAId || properties[0]?.id))?.id ||
      properties[1]?.id ||
      ''
  );
  const [aiComparison, setAiComparison] = useState<ComparisonReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const propA = useMemo(
    () => properties.find((p) => p.id === idA) || properties[0],
    [properties, idA]
  );
  const propB = useMemo(
    () => properties.find((p) => p.id === idB) || properties[1] || properties[0],
    [properties, idB]
  );

  const costA = useMemo(
    () =>
      propA
        ? calculateTrueCost({
            listingType: propA.listingType,
            askingPrice: propA.price,
            areaSqFt: propA.areaSqFt,
            downPaymentPct: 20,
            interestRatePct: 6.5,
            loanTermYears: 30,
            propertyTaxAnnualPct: 1.25,
            monthlyMaintenancePerSqFt: 0.32,
            stampDutyPct: 4,
          })
        : null,
    [propA]
  );

  const costB = useMemo(
    () =>
      propB
        ? calculateTrueCost({
            listingType: propB.listingType,
            askingPrice: propB.price,
            areaSqFt: propB.areaSqFt,
            downPaymentPct: 20,
            interestRatePct: 6.5,
            loanTermYears: 30,
            propertyTaxAnnualPct: 1.25,
            monthlyMaintenancePerSqFt: 0.32,
            stampDutyPct: 4,
          })
        : null,
    [propB]
  );

  const handleRunAiComparison = async () => {
    if (!propA || !propB) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/compare-properties', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyA: {
            title: propA.title,
            city: propA.city,
            listingType: propA.listingType,
            category: propA.propertyCategory,
            price: propA.price,
            areaSqFt: propA.areaSqFt,
            yearBuilt: propA.yearBuilt,
            aiScore: propA.aiScore,
            trueMonthlyCost: costA?.trueMonthlyCost,
          },
          propertyB: {
            title: propB.title,
            city: propB.city,
            listingType: propB.listingType,
            category: propB.propertyCategory,
            price: propB.price,
            areaSqFt: propB.areaSqFt,
            yearBuilt: propB.yearBuilt,
            aiScore: propB.aiScore,
            trueMonthlyCost: costB?.trueMonthlyCost,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Comparison failed.');
      setAiComparison(data as ComparisonReport);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not run AI comparison.');
    } finally {
      setLoading(false);
    }
  };

  if (!propA || !propB) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            AI Property Comparison
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Compare any two estates side by side across price per sq ft, True Monthly Cost, 5-year outlay, and AI Property Score.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunAiComparison}
          disabled={loading}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GitCompare className="w-4 h-4" />}
          <span>{loading ? 'Comparing...' : 'Generate AI Verdict'}</span>
        </button>
      </div>

      {/* Property Selectors */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {[
          { label: 'Property A', value: idA, onChange: setIdA, prop: propA },
          { label: 'Property B', value: idB, onChange: setIdB, prop: propB },
        ].map((slot) => (
          <div
            key={slot.label}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
          >
            <div>
              <label
                htmlFor={`select-${slot.label}`}
                className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5"
              >
                {slot.label}
              </label>
              <select
                id={`select-${slot.label}`}
                value={slot.value}
                onChange={(e) => {
                  slot.onChange(e.target.value);
                  setAiComparison(null);
                }}
                className="w-full px-3 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.city}) — {formatCurrency(p.price, p.listingType)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-4">
              <img
                src={slot.prop.imageUrls[0]}
                alt={slot.prop.title}
                referrerPolicy="no-referrer"
                className="w-24 h-20 object-cover rounded-lg border border-slate-200 dark:border-slate-800 shrink-0"
              />
              <div className="min-w-0 space-y-1">
                <p className="font-display text-base font-semibold text-slate-900 dark:text-white truncate">
                  {slot.prop.title}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {slot.prop.city} · {slot.prop.propertyCategory}
                </p>
                <button
                  type="button"
                  onClick={() => onAnalyzeProperty(slot.prop)}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  Open Full Report →
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Side-by-Side Comparison Matrix */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                <th className="py-3.5 px-6 font-semibold text-slate-600 dark:text-slate-400">Metric</th>
                <th className="py-3.5 px-6 font-semibold text-slate-900 dark:text-white">{propA.title}</th>
                <th className="py-3.5 px-6 font-semibold text-slate-900 dark:text-white">{propB.title}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              <tr>
                <td className="py-3.5 px-6 text-slate-600 dark:text-slate-400">Asking Price / Rent</td>
                <td className="py-3.5 px-6 font-mono-tabular font-semibold text-slate-900 dark:text-white">
                  {formatCurrency(propA.price, propA.listingType)}
                </td>
                <td className="py-3.5 px-6 font-mono-tabular font-semibold text-slate-900 dark:text-white">
                  {formatCurrency(propB.price, propB.listingType)}
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 text-slate-600 dark:text-slate-400">Price per Sq Ft</td>
                <td className="py-3.5 px-6 font-mono-tabular text-slate-900 dark:text-slate-100">
                  ${Math.round(propA.price / propA.areaSqFt).toLocaleString()}/sq ft
                </td>
                <td className="py-3.5 px-6 font-mono-tabular text-slate-900 dark:text-slate-100">
                  ${Math.round(propB.price / propB.areaSqFt).toLocaleString()}/sq ft
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 text-slate-600 dark:text-slate-400">PropSure AI Score</td>
                <td className="py-3.5 px-6 font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400">
                  {propA.aiScore} / 100
                </td>
                <td className="py-3.5 px-6 font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400">
                  {propB.aiScore} / 100
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 text-slate-600 dark:text-slate-400">True Monthly Cost</td>
                <td className="py-3.5 px-6 font-mono-tabular text-blue-700 dark:text-blue-400 font-semibold">
                  {costA ? `${formatCurrency(costA.trueMonthlyCost)}/mo` : '—'}
                </td>
                <td className="py-3.5 px-6 font-mono-tabular text-blue-700 dark:text-blue-400 font-semibold">
                  {costB ? `${formatCurrency(costB.trueMonthlyCost)}/mo` : '—'}
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 text-slate-600 dark:text-slate-400">5-Year Total Outlay</td>
                <td className="py-3.5 px-6 font-mono-tabular text-slate-900 dark:text-slate-100">
                  {costA ? formatCurrency(costA.fiveYearTotalCost) : '—'}
                </td>
                <td className="py-3.5 px-6 font-mono-tabular text-slate-900 dark:text-slate-100">
                  {costB ? formatCurrency(costB.fiveYearTotalCost) : '—'}
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 text-slate-600 dark:text-slate-400">Specs & Year Built</td>
                <td className="py-3.5 px-6 font-mono-tabular text-slate-700 dark:text-slate-300">
                  {propA.bedrooms}bd · {propA.bathrooms}ba · {propA.areaSqFt.toLocaleString()} sq ft · {propA.yearBuilt}
                </td>
                <td className="py-3.5 px-6 font-mono-tabular text-slate-700 dark:text-slate-300">
                  {propB.bedrooms}bd · {propB.bathrooms}ba · {propB.areaSqFt.toLocaleString()} sq ft · {propB.yearBuilt}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {aiComparison && (
        <div className="bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/70 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
            <Sparkles className="w-5 h-5" />
            <h2 className="font-display text-lg font-bold">
              AI Recommendation: {aiComparison.winnerTitle}
            </h2>
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            {aiComparison.summary}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="space-y-1">
              <span className="font-semibold text-slate-900 dark:text-white">Value & Pricing</span>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                {aiComparison.valueComparison}
              </p>
            </div>
            <div className="space-y-1">
              <span className="font-semibold text-slate-900 dark:text-white">Location & Livability</span>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                {aiComparison.locationComparison}
              </p>
            </div>
            <div className="space-y-1">
              <span className="font-semibold text-slate-900 dark:text-white">Risk Profile</span>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                {aiComparison.riskComparison}
              </p>
            </div>
          </div>
          <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300 pt-2">
            Next Step: {aiComparison.recommendation}
          </p>
        </div>
      )}
    </div>
  );
}
