export type PaymentLine = { productId: string; variantId: string; quantity: number };
export type PaymentReference = { paymentId: string; items: PaymentLine[] };

export const normalizePaymentReferences = (value: unknown): PaymentReference[] => {
  const entries = Array.isArray(value) ? value : value ? [value] : [];
  return entries.filter((entry): entry is PaymentReference =>
    typeof entry === 'object' && entry !== null &&
    typeof (entry as PaymentReference).paymentId === 'string' &&
    Array.isArray((entry as PaymentReference).items),
  );
};

export const upsertPaymentReference = (references: PaymentReference[], reference: PaymentReference) =>
  [...references.filter(entry => entry.paymentId !== reference.paymentId), reference];

export const removePaymentReferenceById = (references: PaymentReference[], paymentId: string) =>
  references.filter(entry => entry.paymentId !== paymentId);

export const samePaymentPurchase = (a: PaymentLine[], b: PaymentLine[]) =>
  a.length === b.length && a.every(line => b.some(candidate => candidate.productId === line.productId && candidate.variantId === line.variantId && candidate.quantity === line.quantity));

export const retainPaymentReferencesAfterRecovery = (
  references: PaymentReference[],
  recoveredPurchase: PaymentLine[],
  recoveredPaymentIds: Set<string>,
) =>
  references.filter(
    reference =>
      !samePaymentPurchase(reference.items, recoveredPurchase) ||
      recoveredPaymentIds.has(reference.paymentId),
  );
