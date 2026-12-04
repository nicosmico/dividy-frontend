/**
 * What this device remembers about the "¿Van a ir pagando de a poco?" card in
 * Saldos: one marker per group (every access in try/catch: storage can be
 * blocked, and then the card shows again and again until they choose).
 */
export const PAYMENTS_CARD_KEY_PREFIX = 'divizy.payments-card.dismissed.';

export function paymentsCardKey(groupId: string): string {
  return `${PAYMENTS_CARD_KEY_PREFIX}${groupId}`;
}

export function isPaymentsCardDismissed(
  groupId: string,
  local: Pick<Storage, 'getItem'> = window.localStorage
): boolean {
  try {
    return local.getItem(paymentsCardKey(groupId)) === '1';
  } catch {
    return false;
  }
}

export function dismissPaymentsCard(
  groupId: string,
  local: Pick<Storage, 'setItem'> = window.localStorage
): void {
  try {
    local.setItem(paymentsCardKey(groupId), '1');
  } catch {
    // The card still goes away for this screen.
  }
}
