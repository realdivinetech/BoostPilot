/**
 * Shared constants for TON-denominated payment options.
 * Kept dependency-free so server verification code can import them without
 * pulling the cell-building library into API bundles.
 */

/**
 * Official Tether USD jetton master on TON per docs.ton.org — override only
 * if Tether ever migrates the contract.
 */
export const TON_USDT_MASTER_DEFAULT = 'EQCxE6mUtQJKFnGfaROTKOt1lZbDiiX1kCixRv7Nw2Id_sDs';
export const USDT_DECIMALS = 6;
/** Gas attached to a jetton transfer message (0.1 TON); unused value returns to the sender. */
export const JETTON_TRANSFER_GAS_NANO = '100000000';
