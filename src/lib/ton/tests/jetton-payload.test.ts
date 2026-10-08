import { describe, expect, it } from 'vitest';
import { Cell } from '@ton/core';
import { buildJettonTransferPayload, tokenAmountToQuanta } from '../jetton';

describe('tokenAmountToQuanta', () => {
  it('scales human amounts to minimal units', () => {
    expect(tokenAmountToQuanta(10.5, 6)).toBe(10500000n);
    expect(tokenAmountToQuanta(0.01, 6)).toBe(10000n);
    expect(tokenAmountToQuanta(1, 6)).toBe(1000000n);
    expect(tokenAmountToQuanta(25.25, 6)).toBe(25250000n);
  });

  it('rejects invalid amounts', () => {
    expect(() => tokenAmountToQuanta(0, 6)).toThrow();
    expect(() => tokenAmountToQuanta(-1, 6)).toThrow();
    expect(() => tokenAmountToQuanta(Number.NaN, 6)).toThrow();
  });
});

describe('buildJettonTransferPayload', () => {
  const destination = '0:d28a0ad6ab4e13b9e73996d73838051ea8e7beddfe4d428a297b42f756e8c7e1';
  const responseDestination = '0:7f024f7ec0cc57b87eaf017046adaf9f6c521afb809a159cb2a2194f4153356f';

  it('produces a TonConnect-valid base64 BoC', () => {
    const payload = buildJettonTransferPayload({
      amountQuanta: 10500000n,
      destination,
      responseDestination,
    });
    expect(payload.startsWith('te6cc')).toBe(true);
    expect(() => Cell.fromBase64(payload)).not.toThrow();
  });

  it('encodes a standard jetton transfer body', () => {
    const payload = buildJettonTransferPayload({
      amountQuanta: 10500000n,
      destination,
      responseDestination,
    });
    const slice = Cell.fromBase64(payload).beginParse();

    expect(slice.loadUint(32)).toBe(0x0f8a7ea5);
    expect(slice.loadUintBig(64)).toBe(0n);
    expect(slice.loadCoins()).toBe(10500000n);
    expect(slice.loadAddress().toRawString()).toBe(destination);
    expect(slice.loadAddress().toRawString()).toBe(responseDestination);
    expect(slice.loadBit()).toBe(false); // custom_payload: Nothing
    expect(slice.loadCoins()).toBe(0n); // forward_ton_amount
    expect(slice.loadBit()).toBe(false); // forward_payload: empty inline
    slice.endParse();
  });

  it('accepts friendly (user-friendly) addresses', () => {
    const payload = buildJettonTransferPayload({
      amountQuanta: 1n,
      destination: 'UQDSigrWq04Tuec5ltc4OAUeqOe-3f5NQoope0L3VujH4ckz',
      responseDestination,
    });
    const slice = Cell.fromBase64(payload).beginParse();
    slice.skip(32 + 64);
    slice.loadCoins(); // amount
    expect(slice.loadAddress().toRawString()).toBe(destination);
  });
});
