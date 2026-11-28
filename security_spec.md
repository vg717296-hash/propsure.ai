# PropSure AI Firestore Security Specification

## Data Invariants
1. User profiles (`/users/{userId}`) are strictly readable and writable only by `request.auth.uid == userId`, with `role` restricted to `'customer'` or `'seller'` and immutable after creation.
2. Property listings (`/properties/{propertyId}`) can only be created or deleted by verified authenticated users whose `/users/{uid}` document has `role == 'seller'` and whose `sellerId == request.auth.uid`, and must contain 1 to 6 estate images.
3. Saved AI property analyses (`/analyses/{analysisId}`) are strictly private to `userId == request.auth.uid`.
4. Reservation/escrow orders (`/orders/{orderId}`) are readable only by `buyerId` or `sellerId`, creatable only by the `buyerId` in `'escrow_held'` state, and locked once `'completed'` or `'cancelled'`.
5. Real-time notifications (`/notifications/{notificationId}`) are readable and mark-as-read updatable only by `recipientId == request.auth.uid`.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read of `/users/u1`
2. Customer (`role: 'customer'`) attempting to create `/properties/p1`
3. Seller creating `/properties/p2` with empty `imageUrls: []` (missing estate images)
4. Seller creating `/properties/p3` with spoofed `sellerId: 'other_uid'`
5. User updating `/users/u1` to escalate `role` from `'customer'` to `'seller'` or `'admin'`
6. User updating `/users/u1` with a shadow field `isVerified: true`
7. User reading another user's `/analyses/a1` (`userId != request.auth.uid`)
8. Buyer updating an `/orders/o1` that is already in terminal state `'completed'`
9. Third-party user reading `/orders/o1` where they are neither `buyerId` nor `sellerId`
10. Seller injecting oversized 20KB string into `/properties/p4.title`
11. Unverified email user (`email_verified: false`) writing `/orders/o2`
12. User creating `/notifications/n1` with `read: true` or spoofed `actorId != request.auth.uid`
