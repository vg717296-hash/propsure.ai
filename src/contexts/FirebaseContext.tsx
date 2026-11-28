import React, { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  limit,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AIPropertyReport,
  NotificationItem,
  OrderStatus,
  PaymentMethod,
  PropertyListing,
  PropertyOrder,
  SavedAnalysisRecord,
  UserProfile,
  UserRole,
} from '../types/property';
import { SEED_PROPERTIES } from '../data/seedProperties';
import { BLUEPRINT_LIMITS, SellerPropertyDraft, validateSellerPropertyDraft } from '../utils/propertyMath';

interface FirebaseContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  authError: string | null;
  needsRoleOnboarding: boolean;
  properties: PropertyListing[];
  savedAnalyses: SavedAnalysisRecord[];
  orders: PropertyOrder[];
  notifications: NotificationItem[];
  unreadNotificationsCount: number;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  completeRoleOnboarding: (role: UserRole, preferredCity: string) => Promise<void>;
  toggleSavedProperty: (propertyId: string) => Promise<void>;
  guestSavedIds: string[];
  updateDarkModePreference: (dark: boolean) => Promise<void>;
  createSellerProperty: (draft: SellerPropertyDraft, aiScore: number) => Promise<PropertyListing>;
  updateSellerPropertyStatus: (propertyId: string, status: PropertyListing['status'], price?: number) => Promise<void>;
  deleteSellerProperty: (propertyId: string) => Promise<void>;
  saveAnalysisToAccount: (report: AIPropertyReport) => Promise<void>;
  createOrderWithEscrow: (params: {
    property: PropertyListing;
    amount: number;
    method: PaymentMethod;
    paymentReference: string;
    buyerName: string;
  }) => Promise<PropertyOrder>;
  updateOrderStatus: (order: PropertyOrder, nextStatus: OrderStatus) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export function useFirebase() {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside FirebaseProvider');
  }
  return ctx;
}

function makeCleanId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`;
}

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [needsRoleOnboarding, setNeedsRoleOnboarding] = useState(false);

  const [firestoreProperties, setFirestoreProperties] = useState<PropertyListing[]>([]);
  const [savedAnalyses, setSavedAnalyses] = useState<SavedAnalysisRecord[]>([]);
  const [orders, setOrders] = useState<PropertyOrder[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [guestSavedIds, setGuestSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('propsure_guest_saved');
      return raw ? JSON.parse(raw) : ['prop-travertine-villa'];
    } catch {
      return ['prop-travertine-villa'];
    }
  });

  // Listen to auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);
      if (!nextUser) {
        setProfile(null);
        setNeedsRoleOnboarding(false);
        setSavedAnalyses([]);
        setOrders([]);
        setNotifications([]);
        setAuthReady(true);
        return;
      }

      try {
        const userRef = doc(db, 'users', nextUser.uid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
          setNeedsRoleOnboarding(false);
        } else {
          setProfile(null);
          setNeedsRoleOnboarding(true);
        }
      } catch (err) {
        console.error('Failed loading profile:', err);
        setNeedsRoleOnboarding(true);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  // Subscribe to public properties collection
  useEffect(() => {
    const q = query(
      collection(db, 'properties'),
      where('status', 'in', ['available', 'reserved', 'sold']),
      limit(40)
    );
    const getCreatedMs = (val: unknown): number => {
      if (val && typeof val === 'object' && 'toMillis' in val) {
        const fn = (val as { toMillis?: () => number }).toMillis;
        if (typeof fn === 'function') return fn.call(val);
      }
      return 0;
    };
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const items: PropertyListing[] = snapshot.docs
          .map((d) => d.data() as PropertyListing)
          .sort((a, b) => getCreatedMs(b.createdAt) - getCreatedMs(a.createdAt));
        setFirestoreProperties(items);
      },
      (err) => {
        console.warn('Properties listener notice:', err.message);
      }
    );
    return () => unsub();
  }, []);

  // Subscribe to user profile, saved analyses, orders, and real-time notifications when authenticated
  useEffect(() => {
    if (!authReady || !user) return;

    const userUnsub = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
          setNeedsRoleOnboarding(false);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
      }
    );

    const analysesQuery = query(
      collection(db, 'analyses'),
      where('userId', '==', user.uid),
      limit(30)
    );
    const analysesUnsub = onSnapshot(
      analysesQuery,
      (snap) => {
        setSavedAnalyses(snap.docs.map((d) => d.data() as SavedAnalysisRecord));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'analyses');
      }
    );

    const buyerOrdersQuery = query(
      collection(db, 'orders'),
      where('buyerId', '==', user.uid),
      limit(30)
    );
    const sellerOrdersQuery = query(
      collection(db, 'orders'),
      where('sellerId', '==', user.uid),
      limit(30)
    );

    let buyerOrderList: PropertyOrder[] = [];
    let sellerOrderList: PropertyOrder[] = [];

    const mergeOrders = () => {
      const byId: Record<string, PropertyOrder> = {};
      for (const o of [...buyerOrderList, ...sellerOrderList]) {
        byId[o.id] = o;
      }
      setOrders(Object.values(byId));
    };

    const buyerOrdersUnsub = onSnapshot(
      buyerOrdersQuery,
      (snap) => {
        buyerOrderList = snap.docs.map((d) => d.data() as PropertyOrder);
        mergeOrders();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }
    );

    const sellerOrdersUnsub = onSnapshot(
      sellerOrdersQuery,
      (snap) => {
        sellerOrderList = snap.docs.map((d) => d.data() as PropertyOrder);
        mergeOrders();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }
    );

    const notificationsQuery = query(
      collection(db, 'notifications'),
      where('recipientId', '==', user.uid),
      limit(40)
    );
    const notifUnsub = onSnapshot(
      notificationsQuery,
      (snap) => {
        setNotifications(snap.docs.map((d) => d.data() as NotificationItem));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'notifications');
      }
    );

    return () => {
      userUnsub();
      analysesUnsub();
      buyerOrdersUnsub();
      sellerOrdersUnsub();
      notifUnsub();
    };
  }, [authReady, user]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      setAuthError(msg);
      throw err;
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  const completeRoleOnboarding = useCallback(
    async (role: UserRole, preferredCity: string) => {
      if (!user) throw new Error('Must be signed in to save profile.');
      const cleanName = (user.displayName || user.email?.split('@')[0] || 'PropSure Member').slice(
        0,
        BLUEPRINT_LIMITS.DISPLAY_NAME_MAX
      );
      const cleanCity = preferredCity.trim().slice(0, BLUEPRINT_LIMITS.CITY_MAX);
      const path = `users/${user.uid}`;
      try {
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          displayName: cleanName,
          role,
          preferredCity: cleanCity || 'Austin, TX',
          darkMode: document.documentElement.classList.contains('dark'),
          savedPropertyIds: guestSavedIds.slice(0, BLUEPRINT_LIMITS.MAX_SAVED_IDS),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setNeedsRoleOnboarding(false);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [user, guestSavedIds]
  );

  const toggleSavedProperty = useCallback(
    async (propertyId: string) => {
      if (!user || !profile) {
        setGuestSavedIds((prev) => {
          const next = prev.includes(propertyId)
            ? prev.filter((id) => id !== propertyId)
            : [propertyId, ...prev].slice(0, BLUEPRINT_LIMITS.MAX_SAVED_IDS);
          try {
            localStorage.setItem('propsure_guest_saved', JSON.stringify(next));
          } catch {
            // ignore storage errors
          }
          return next;
        });
        return;
      }

      const current = profile.savedPropertyIds || [];
      const next = current.includes(propertyId)
        ? current.filter((id) => id !== propertyId)
        : [propertyId, ...current].slice(0, BLUEPRINT_LIMITS.MAX_SAVED_IDS);

      const path = `users/${user.uid}`;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          savedPropertyIds: next,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user, profile]
  );

  const updateDarkModePreference = useCallback(
    async (dark: boolean) => {
      if (!user || !profile) return;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          darkMode: dark,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Could not sync dark mode preference:', err);
      }
    },
    [user, profile]
  );

  const createSellerProperty = useCallback(
    async (draft: SellerPropertyDraft, aiScore: number): Promise<PropertyListing> => {
      if (!user || !profile) throw new Error('Please sign in first.');
      if (profile.role !== 'seller') {
        throw new Error('Only Seller accounts can publish estates for sale or rent.');
      }

      const validation = validateSellerPropertyDraft(draft);
      if (!validation.valid) {
        throw new Error(validation.errors[0]);
      }

      const id = makeCleanId('prop');
      const newProperty: PropertyListing = {
        id,
        sellerId: user.uid,
        sellerName: profile.displayName.slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
        title: draft.title.trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX),
        address: draft.address.trim().slice(0, BLUEPRINT_LIMITS.ADDRESS_MAX),
        city: draft.city.trim().slice(0, BLUEPRINT_LIMITS.CITY_MAX),
        listingType: draft.listingType,
        propertyCategory: draft.propertyCategory,
        price: Math.round(draft.price),
        areaSqFt: Math.round(draft.areaSqFt),
        bedrooms: Math.max(0, Math.round(draft.bedrooms)),
        bathrooms: Math.max(0, Math.round(draft.bathrooms)),
        yearBuilt: Math.min(2030, Math.max(1800, Math.round(draft.yearBuilt))),
        lat: Number(draft.lat),
        lng: Number(draft.lng),
        imageUrls: draft.imageUrls.slice(0, BLUEPRINT_LIMITS.MAX_IMAGES),
        description: draft.description.trim().slice(0, BLUEPRINT_LIMITS.DESC_MAX),
        status: 'available',
        aiScore: Math.min(100, Math.max(10, Math.round(aiScore))),
      };

      const path = `properties/${id}`;
      try {
        await setDoc(doc(db, 'properties', id), {
          ...newProperty,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return newProperty;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [user, profile]
  );

  const updateSellerPropertyStatus = useCallback(
    async (propertyId: string, status: PropertyListing['status'], price?: number) => {
      if (!user || !profile || profile.role !== 'seller') {
        throw new Error('Only the property seller can update this listing.');
      }
      const path = `properties/${propertyId}`;
      try {
        const updates: Record<string, unknown> = {
          status,
          updatedAt: serverTimestamp(),
        };
        if (price && price > 0) {
          updates.price = Math.round(price);
        }
        await updateDoc(doc(db, 'properties', propertyId), updates);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user, profile]
  );

  const deleteSellerProperty = useCallback(
    async (propertyId: string) => {
      if (!user || !profile || profile.role !== 'seller') {
        throw new Error('Only the property seller can delete this listing.');
      }
      const path = `properties/${propertyId}`;
      try {
        await deleteDoc(doc(db, 'properties', propertyId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [user, profile]
  );

  const saveAnalysisToAccount = useCallback(
    async (report: AIPropertyReport) => {
      if (!user) throw new Error('Please sign in to save AI reports to your account.');
      const id = makeCleanId('anl');
      const path = `analyses/${id}`;
      try {
        await setDoc(doc(db, 'analyses', id), {
          id,
          userId: user.uid,
          propertyTitle: report.propertyTitle.slice(0, 160),
          city: report.city.slice(0, 80),
          listingType: report.listingType,
          askingPrice: report.askingPrice,
          fairPriceLow: report.fairPriceLow,
          fairPriceHigh: report.fairPriceHigh,
          overallScore: Math.round(report.overallScore),
          locationScore: Math.round(report.locationScore),
          riskLevel: report.riskLevel,
          reportSummary: report.executiveSummary.slice(0, 2900),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [user]
  );

  const createOrderWithEscrow = useCallback(
    async ({
      property,
      amount,
      method,
      paymentReference,
      buyerName,
    }: {
      property: PropertyListing;
      amount: number;
      method: PaymentMethod;
      paymentReference: string;
      buyerName: string;
    }): Promise<PropertyOrder> => {
      if (!user) throw new Error('Please sign in to complete reservation payment.');
      const orderId = makeCleanId('ord');
      const resolvedSellerId = property.isSeeded ? user.uid : property.sellerId;
      const orderData: PropertyOrder = {
        id: orderId,
        propertyId: property.id,
        propertyTitle: property.title.slice(0, 160),
        buyerId: user.uid,
        buyerName: buyerName.trim().slice(0, 100),
        sellerId: resolvedSellerId,
        amount: Math.round(amount),
        paymentMethod: method,
        paymentReference: paymentReference.slice(0, 80),
        status: 'escrow_held',
      };

      const orderPath = `orders/${orderId}`;
      try {
        await setDoc(doc(db, 'orders', orderId), {
          ...orderData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        // Update Firestore property status if not seeded
        if (!property.isSeeded && property.status === 'available') {
          await updateDoc(doc(db, 'properties', property.id), {
            status: 'reserved',
            updatedAt: serverTimestamp(),
          });
        }

        // Real-time notification to buyer confirming escrow
        const buyerNotifId = makeCleanId('ntf');
        await setDoc(doc(db, 'notifications', buyerNotifId), {
          id: buyerNotifId,
          recipientId: user.uid,
          actorId: user.uid,
          orderId,
          title: 'Escrow Payment Confirmed',
          message: `Deposit of $${Math.round(amount).toLocaleString()} held in escrow for ${property.title} (Ref: ${paymentReference}).`,
          type: 'payment_confirmed',
          read: false,
          createdAt: serverTimestamp(),
        });

        // Real-time notification to seller if different user
        if (resolvedSellerId !== user.uid) {
          const sellerNotifId = makeCleanId('ntf');
          await setDoc(doc(db, 'notifications', sellerNotifId), {
            id: sellerNotifId,
            recipientId: resolvedSellerId,
            actorId: user.uid,
            orderId,
            title: 'New Escrow Reservation',
            message: `${buyerName} placed an escrow deposit of $${Math.round(amount).toLocaleString()} for ${property.title}.`,
            type: 'order_created',
            read: false,
            createdAt: serverTimestamp(),
          });
        }

        return orderData;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, orderPath);
      }
    },
    [user]
  );

  const updateOrderStatus = useCallback(
    async (order: PropertyOrder, nextStatus: OrderStatus) => {
      if (!user) throw new Error('Sign in required.');
      const path = `orders/${order.id}`;
      try {
        await updateDoc(doc(db, 'orders', order.id), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });

        const recipientId = order.sellerId === user.uid ? order.buyerId : order.sellerId;
        const notifId = makeCleanId('ntf');
        await setDoc(doc(db, 'notifications', notifId), {
          id: notifId,
          recipientId,
          actorId: user.uid,
          orderId: order.id,
          title: 'Order Status Updated',
          message: `Order for ${order.propertyTitle} moved to "${nextStatus.replace('_', ' ')}".`,
          type: 'status_updated',
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user]
  );

  const markNotificationRead = useCallback(
    async (notificationId: string) => {
      if (!user) return;
      const path = `notifications/${notificationId}`;
      try {
        await updateDoc(doc(db, 'notifications', notificationId), { read: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!user) return;
    const unread = notifications.filter((n) => !n.read);
    await Promise.all(unread.map((n) => markNotificationRead(n.id)));
  }, [user, notifications, markNotificationRead]);

  const properties = [...firestoreProperties, ...SEED_PROPERTIES];
  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  return (
    <FirebaseContext.Provider
      value={{
        user,
        profile,
        authReady,
        authError,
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
        updateSellerPropertyStatus,
        deleteSellerProperty,
        saveAnalysisToAccount,
        createOrderWithEscrow,
        updateOrderStatus,
        markNotificationRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}
