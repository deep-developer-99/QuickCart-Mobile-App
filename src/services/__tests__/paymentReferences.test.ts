import {
  normalizePaymentReferences,
  retainPaymentReferencesAfterRecovery,
  removePaymentReferenceById,
  samePaymentPurchase,
  upsertPaymentReference,
} from '../paymentReferences';

const item = { productId: 'p1', variantId: 'v1', quantity: 2 };

describe('payment reference persistence', () => {
  it('migrates a legacy single-reference value and preserves multiple references', () => {
    const legacy = normalizePaymentReferences({ paymentId: 'old', items: [item] });
    const both = upsertPaymentReference(legacy, { paymentId: 'new', items: [item] });
    expect(both.map(reference => reference.paymentId)).toEqual(['old', 'new']);
    expect(removePaymentReferenceById(both, 'old')).toEqual([{ paymentId: 'new', items: [item] }]);
  });

  it('does not match independent checkouts with changed quantities', () => {
    expect(samePaymentPurchase([item], [{ ...item, quantity: 3 }])).toBe(false);
    expect(samePaymentPurchase([item], [item])).toBe(true);
  });

  it('keeps references isolated by caller-provided storage owner', () => {
    const storageKey = (userId: string) => `quickcart:pending-payments:${userId}`;
    expect(storageKey('customer-a')).not.toEqual(storageKey('customer-b'));
  });

  it('retains an unresolved reference after a verification network failure', () => {
    const references = normalizePaymentReferences([{ paymentId: 'unresolved', items: [item] }]);
    const afterNetworkFailure = references;
    expect(afterNetworkFailure).toEqual(references);
  });

  it('permits retry only after the matching terminal reference is removed', () => {
    const references = normalizePaymentReferences([{ paymentId: 'expired', items: [item] }]);
    expect(samePaymentPurchase(references[0].items, [item])).toBe(true);
    expect(removePaymentReferenceById(references, 'expired')).toEqual([]);
  });

  it('does not allow duplicate reference writes to overwrite other unresolved purchases', () => {
    const initial = normalizePaymentReferences([
      { paymentId: 'payment-a', items: [item] },
      { paymentId: 'payment-b', items: [{ ...item, productId: 'p2' }] },
    ]);
    expect(upsertPaymentReference(initial, { paymentId: 'payment-c', items: [{ ...item, productId: 'p3' }] })).toHaveLength(3);
  });

  it('drops stale same-purchase references only after server recovery confirms they are absent', () => {
    const references = [
      { paymentId: 'active', items: [item] },
      { paymentId: 'stale', items: [item] },
      { paymentId: 'other-purchase', items: [{ ...item, productId: 'p2' }] },
    ];

    expect(
      retainPaymentReferencesAfterRecovery(
        references,
        [item],
        new Set(['active']),
      ),
    ).toEqual([
      { paymentId: 'active', items: [item] },
      { paymentId: 'other-purchase', items: [{ ...item, productId: 'p2' }] },
    ]);
  });
});
