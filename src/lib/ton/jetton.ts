import { beginCell, Address } from '@ton/core';

/**
 * Convert a human-readable token amount to minimal units ("quanta"),
 * e.g. 10.5 USDT -> 10500000 micro-USDT (6 decimals).
 */
export function tokenAmountToQuanta(amount: number, decimals: number): bigint {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Invalid token amount');
  }
  return BigInt(Math.round(amount * 10 ** decimals));
}

/**
 * Build the standard JettonTransfer message body (op 0x0f8a7ea5) that a
 * connected wallet executes when sending its jettons. The transaction itself
 * targets the sender's jetton wallet; this body carries the jetton amount and
 * the recipient's OWNER address (not their jetton wallet).
 */
export function buildJettonTransferPayload(options: {
  amountQuanta: bigint;
  destination: string;
  responseDestination: string;
}): string {
  const body = beginCell()
    .storeUint(0x0f8a7ea5, 32) // jetton transfer opcode
    .storeUint(0, 64) // query_id
    .storeCoins(options.amountQuanta) // jetton amount (VarUInteger 16)
    .storeAddress(Address.parse(options.destination)) // recipient owner
    .storeAddress(Address.parse(options.responseDestination)) // excess TON refund target
    .storeBit(0) // custom_payload: Nothing
    .storeCoins(0) // forward_ton_amount
    .storeBit(0) // forward_payload: empty, inline (Either Cell ^Cell)
    .endCell();
  // TonConnect validates message payloads against the standard base64 BoC
  // prefix ("te6cc"), which @ton/core's default encoding produces.
  return body.toBoc().toString('base64');
}
