import React, { useState } from 'react';
import { Bell, Building2, Check, CreditCard, Lock, ShieldCheck, UserCheck, X } from 'lucide-react';
import { NotificationItem, PaymentMethod, PropertyListing, UserRole } from '../types/property';
import { formatCurrency, validatePaymentInput } from '../utils/propertyMath';

export function RoleOnboardingModal({
  isOpen,
  userName,
  onComplete,
}: {
  isOpen: boolean;
  userName: string;
  onComplete: (role: UserRole, preferredCity: string) => Promise<void>;
}) {
  const [selectedRole, setSelectedRole] = useState<UserRole>('customer');
  const [preferredCity, setPreferredCity] = useState('Austin, TX');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onComplete(selectedRole, preferredCity);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save role.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="role-modal-title"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="max-w-lg w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5 shadow-xl"
      >
        <div>
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            First Login Verification
          </p>
          <h2 id="role-modal-title" className="font-display text-xl font-bold text-slate-900 dark:text-white mt-1">
            Welcome, {userName}. Choose your PropSure AI role.
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
            Your workspace permissions and dashboard tools are secured based on your selection.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setSelectedRole('customer')}
            className={`text-left p-4 rounded-xl border transition-colors ${
              selectedRole === 'customer'
                ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
            }`}
          >
            <UserCheck className="w-5 h-5 text-emerald-600 mb-2" />
            <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Customer (Buyer / Renter)
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              Evaluate fair prices, save reports, compare estates, and reserve properties securely.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setSelectedRole('seller')}
            className={`text-left p-4 rounded-xl border transition-colors ${
              selectedRole === 'seller'
                ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
            }`}
          >
            <Building2 className="w-5 h-5 text-blue-600 mb-2" />
            <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Seller (Owner / Broker)
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              Publish estates for sale with photographs, track inquiries, and manage escrow closings.
            </p>
          </button>
        </div>

        <div>
          <label htmlFor="onboard-city" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Preferred Real Estate Market
          </label>
          <input
            id="onboard-city"
            type="text"
            value={preferredCity}
            onChange={(e) => setPreferredCity(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          />
        </div>

        {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

        <button
          type="submit"
          disabled={saving}
          className="w-full py-2.5 text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          {saving ? 'Configuring Workspace...' : `Continue as ${selectedRole === 'seller' ? 'Seller' : 'Customer'}`}
        </button>
      </form>
    </div>
  );
}

export function PaymentEscrowModal({
  property,
  isAuthenticated,
  defaultName,
  onClose,
  onRequireSignIn,
  onCompleteEscrow,
}: {
  property: PropertyListing | null;
  isAuthenticated: boolean;
  defaultName: string;
  onClose: () => void;
  onRequireSignIn: () => void;
  onCompleteEscrow: (params: {
    property: PropertyListing;
    amount: number;
    method: PaymentMethod;
    paymentReference: string;
    buyerName: string;
  }) => Promise<void>;
}) {
  const [method, setMethod] = useState<PaymentMethod>('card');
  const [payerName, setPayerName] = useState(defaultName);
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [bankReference, setBankReference] = useState('');
  const [upiId, setUpiId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receiptRef, setReceiptRef] = useState<string | null>(null);

  if (!property) return null;

  const depositAmount =
    property.listingType === 'rent'
      ? Math.round(property.price * 2) // 2 months refundable security deposit
      : Math.min(25000, Math.max(2500, Math.round(property.price * 0.02))); // 2% earnest deposit capped at $25k

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isAuthenticated) {
      onRequireSignIn();
      return;
    }

    const validation = validatePaymentInput({
      method,
      payerName,
      cardNumber,
      expiry,
      cvc,
      bankReference,
      upiId,
    });
    if (!validation.valid) {
      setError(validation.error || 'Please check your payment fields.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/payments/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyId: property.id,
          amount: depositAmount,
          method,
          payerName,
          cardNumber,
          expiry,
          cvc,
          bankReference,
          upiId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Payment failed.');

      await onCompleteEscrow({
        property,
        amount: depositAmount,
        method,
        paymentReference: data.paymentReference,
        buyerName: payerName,
      });

      setReceiptRef(data.paymentReference);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process payment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-modal-title"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
              <Lock className="w-3.5 h-3.5" />
              <span>Protected Escrow Checkout</span>
            </p>
            <h2 id="payment-modal-title" className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              {property.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment modal"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {receiptRef ? (
          <div className="space-y-4 py-2">
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-1.5">
              <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                <span>Escrow Deposit Confirmed</span>
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-200">
                Reference <span className="font-mono-tabular font-bold">{receiptRef}</span> for{' '}
                <span className="font-mono-tabular font-bold">{formatCurrency(depositAmount)}</span> is now held in escrow. Real-time order updates have been dispatched.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 text-sm font-semibold rounded-lg bg-slate-900 dark:bg-emerald-600 text-white"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handlePay} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-600 dark:text-slate-300">
                {property.listingType === 'rent' ? 'Refundable Security Deposit' : 'Earnest Escrow Deposit'}
              </span>
              <span className="font-mono-tabular text-lg font-bold text-slate-900 dark:text-white">
                {formatCurrency(depositAmount)}
              </span>
            </div>

            {!isAuthenticated && (
              <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs text-blue-800 dark:text-blue-200 flex items-center justify-between gap-2">
                <span>Sign in to record your escrow receipt and real-time order alerts.</span>
                <button
                  type="button"
                  onClick={onRequireSignIn}
                  className="px-2.5 py-1 rounded bg-blue-600 text-white font-semibold shrink-0"
                >
                  Sign In
                </button>
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(
                [
                  { id: 'card', label: 'Card' },
                  { id: 'bank_transfer', label: 'Bank Wire' },
                  { id: 'upi', label: 'UPI' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMethod(m.id)}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                    method === m.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div>
              <label htmlFor="pay-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Account / Cardholder Name
              </label>
              <input
                id="pay-name"
                type="text"
                required
                value={payerName}
                onChange={(e) => setPayerName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            {method === 'card' && (
              <>
                <div>
                  <label htmlFor="pay-card" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Card Number
                  </label>
                  <input
                    id="pay-card"
                    type="text"
                    inputMode="numeric"
                    placeholder="4242 4242 4242 4242"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="pay-exp" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Expiry (MM/YY)
                    </label>
                    <input
                      id="pay-exp"
                      type="text"
                      placeholder="09/29"
                      value={expiry}
                      onChange={(e) => setExpiry(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label htmlFor="pay-cvc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      CVC
                    </label>
                    <input
                      id="pay-cvc"
                      type="password"
                      placeholder="123"
                      value={cvc}
                      onChange={(e) => setCvc(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              </>
            )}

            {method === 'bank_transfer' && (
              <div>
                <label htmlFor="pay-bank" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  ACH / IBAN Routing Reference
                </label>
                <input
                  id="pay-bank"
                  type="text"
                  placeholder="ACH-90482100"
                  value={bankReference}
                  onChange={(e) => setBankReference(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            )}

            {method === 'upi' && (
              <div>
                <label htmlFor="pay-upi" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  UPI Handle
                </label>
                <input
                  id="pay-upi"
                  type="text"
                  placeholder="alex@okbank"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            )}

            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              <CreditCard className="w-4 h-4" />
              <span>{submitting ? 'Authorizing Escrow...' : `Pay ${formatCurrency(depositAmount)} into Escrow`}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function NotificationsDrawer({
  isOpen,
  notifications,
  isAuthenticated,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onSignIn,
}: {
  isOpen: boolean;
  notifications: NotificationItem[];
  isAuthenticated: boolean;
  onClose: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onSignIn: () => void;
}) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="notif-drawer-title"
      className="fixed inset-0 z-50 bg-slate-950/50 flex justify-end"
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full flex flex-col">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-emerald-600" />
            <h2 id="notif-drawer-title" className="font-display text-base font-bold text-slate-900 dark:text-white">
              Real-Time Order & Price Alerts
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {notifications.some((n) => !n.read) && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                Mark all read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications drawer"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {!isAuthenticated ? (
            <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Sign in to receive live Firestore order updates, escrow payment confirmations, and inspection notifications.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white"
              >
                Sign In with Google
              </button>
            </div>
          ) : notifications.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-10">
              No alerts yet. Reservations, inspection schedules, and payment confirmations appear here in real time.
            </p>
          ) : (
            notifications.map((item) => (
              <div
                key={item.id}
                className={`p-4 rounded-xl border space-y-1.5 ${
                  item.read
                    ? 'border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900'
                    : 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">{item.title}</p>
                  {!item.read && (
                    <button
                      type="button"
                      onClick={() => onMarkRead(item.id)}
                      aria-label={`Mark ${item.title} as read`}
                      className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1"
                    >
                      <Check className="w-3 h-3" />
                      <span>Read</span>
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{item.message}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
