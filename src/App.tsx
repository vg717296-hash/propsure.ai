import React, { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FirebaseProvider, useFirebase } from './contexts/FirebaseContext';
import { ActiveTab, Header } from './components/Header';
import { ExploreView } from './components/ExploreView';
import { PropertyAnalyzerView } from './components/PropertyAnalyzerView';
import { PropertyCompareView } from './components/PropertyCompareView';
import { PropertyMapView } from './components/PropertyMapView';
import { DashboardView } from './components/DashboardView';
import { NotificationsDrawer, PaymentEscrowModal, RoleOnboardingModal } from './components/Modals';
import { PropertyListing } from './types/property';

function PropSureAppShell() {
  const {
    user,
    profile,
    needsRoleOnboarding,
    properties,
    savedAnalyses,
    orders,
    notifications,
    unreadNotificationsCount,
    signInWithGoogle,
    signOutUser,
    completeRoleOnboarding,
    toggleSavedProperty,
    guestSavedIds,
    updateDarkModePreference,
    createSellerProperty,
    deleteSellerProperty,
    saveAnalysisToAccount,
    createOrderWithEscrow,
    updateOrderStatus,
    markNotificationRead,
    markAllNotificationsRead,
  } = useFirebase();

  const [activeTab, setActiveTab] = useState<ActiveTab>('explore');
  const [selectedForAnalysis, setSelectedForAnalysis] = useState<PropertyListing | null>(null);
  const [selectedForCompareId, setSelectedForCompareId] = useState<string | undefined>(undefined);
  const [reservingProperty, setReservingProperty] = useState<PropertyListing | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [mapsApiKey, setMapsApiKey] = useState<string>(
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
  );
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('propsure_dark_mode') === 'true';
    } catch {
      return false;
    }
  });

  // Apply .dark class to <html>
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      localStorage.setItem('propsure_dark_mode', String(darkMode));
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  // Sync saved dark mode preference from Firestore profile when signed in
  useEffect(() => {
    if (profile && typeof profile.darkMode === 'boolean') {
      setDarkMode(profile.darkMode);
    }
  }, [profile?.uid]);

  // Load Google Maps API key from server public config if not bundled via VITE_
  useEffect(() => {
    if (mapsApiKey) return;
    fetch('/api/public-config')
      .then((res) => res.json())
      .then((data) => {
        if (data?.googleMapsApiKey) {
          setMapsApiKey(data.googleMapsApiKey);
        }
      })
      .catch(() => {
        // ignore config fetch error
      });
  }, [mapsApiKey]);

  // Listen for Google Maps Platform quota exceeded events
  useEffect(() => {
    const handler = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  const handleToggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    if (user && profile) {
      updateDarkModePreference(next);
    }
  };

  const savedIds = profile?.savedPropertyIds || guestSavedIds;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        user={user}
        profile={profile}
        darkMode={darkMode}
        onToggleDarkMode={handleToggleDarkMode}
        unreadNotificationsCount={unreadNotificationsCount}
        onOpenNotifications={() => setNotificationsOpen(true)}
        onSignIn={signInWithGoogle}
        savedCount={savedIds.length}
      />

      <main className="flex-1">
        {activeTab === 'explore' && (
          <ExploreView
            properties={properties}
            savedIds={savedIds}
            onToggleSave={toggleSavedProperty}
            onAnalyzeProperty={(prop) => {
              setSelectedForAnalysis(prop);
              setActiveTab('analyzer');
            }}
            onCompareProperty={(prop) => {
              setSelectedForCompareId(prop.id);
              setActiveTab('compare');
            }}
            onReserveProperty={(prop) => setReservingProperty(prop)}
            onNavigateAnalyzer={() => setActiveTab('analyzer')}
            onNavigateMap={() => setActiveTab('map')}
          />
        )}

        {activeTab === 'analyzer' && (
          <PropertyAnalyzerView
            initialProperty={selectedForAnalysis}
            isAuthenticated={Boolean(user)}
            onSaveReport={saveAnalysisToAccount}
            onRequireSignIn={signInWithGoogle}
          />
        )}

        {activeTab === 'compare' && (
          <PropertyCompareView
            properties={properties}
            initialPropertyAId={selectedForCompareId}
            onAnalyzeProperty={(prop) => {
              setSelectedForAnalysis(prop);
              setActiveTab('analyzer');
            }}
          />
        )}

        {activeTab === 'map' && (
          <PropertyMapView
            properties={properties}
            mapsApiKey={mapsApiKey}
            quotaExceeded={gmpQuotaExceeded}
            onAnalyzeProperty={(prop) => {
              setSelectedForAnalysis(prop);
              setActiveTab('analyzer');
            }}
            onReserveProperty={(prop) => setReservingProperty(prop)}
          />
        )}

        {activeTab === 'dashboard' && (
          <DashboardView
            user={user}
            profile={profile}
            properties={properties}
            savedIds={savedIds}
            savedAnalyses={savedAnalyses}
            orders={orders}
            onSignIn={signInWithGoogle}
            onSignOut={signOutUser}
            onAnalyzeProperty={(prop) => {
              setSelectedForAnalysis(prop);
              setActiveTab('analyzer');
            }}
            onCreateSellerProperty={createSellerProperty}
            onDeleteSellerProperty={deleteSellerProperty}
            onUpdateOrderStatus={updateOrderStatus}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <p>PropSure AI — Smart & Trustworthy Real Estate Decision Assistant</p>
          <p>AI insights assist evaluation; legal title and compliance require qualified professional verification.</p>
        </div>
      </footer>

      <RoleOnboardingModal
        isOpen={Boolean(user && needsRoleOnboarding)}
        userName={user?.displayName || user?.email?.split('@')[0] || 'Member'}
        onComplete={completeRoleOnboarding}
      />

      <PaymentEscrowModal
        property={reservingProperty}
        isAuthenticated={Boolean(user)}
        defaultName={profile?.displayName || user?.displayName || ''}
        onClose={() => setReservingProperty(null)}
        onRequireSignIn={signInWithGoogle}
        onCompleteEscrow={async (params) => {
          await createOrderWithEscrow(params);
        }}
      />

      <NotificationsDrawer
        isOpen={notificationsOpen}
        notifications={notifications}
        isAuthenticated={Boolean(user)}
        onClose={() => setNotificationsOpen(false)}
        onMarkRead={markNotificationRead}
        onMarkAllRead={markAllNotificationsRead}
        onSignIn={signInWithGoogle}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FirebaseProvider>
        <PropSureAppShell />
      </FirebaseProvider>
    </ErrorBoundary>
  );
}
