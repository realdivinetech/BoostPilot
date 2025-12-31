import CryptoJS from 'crypto-js';

/**
 * Verifies the authenticity of data received from the Telegram Mini App.
 * @param initData The raw initData string from the Telegram WebApp SDK.
 * @param botToken The Telegram Bot Token.
 * @returns The parsed user data if valid, otherwise null.
 */
export function verifyTelegramInitData(initData: string, botToken: string): any | null {
  try {
    const urlParams = new URLSearchParams(initData);
    const hash = urlParams.get('hash');
    urlParams.delete('hash');

    // Sort parameters alphabetically
    const params = Array.from(urlParams.entries())
      .map(([key, value]) => `${key}=${value}`)
      .sort()
      .join('\n');

    // Create secret key using bot token
    const secretKey = CryptoJS.HmacSHA256(botToken, 'WebAppData').toString(CryptoJS.enc.Hex);
    
    // Create hash of the sorted parameters
    const calculatedHash = CryptoJS.HmacSHA256(params, CryptoJS.enc.Hex.parse(secretKey)).toString(CryptoJS.enc.Hex);

    if (calculatedHash !== hash) {
      return null;
    }

    const userStr = urlParams.get('user');
    if (!userStr) return null;

    return JSON.parse(userStr);
  } catch (error) {
    console.error('Error verifying Telegram initData:', error);
    return null;
  }
}

/**
 * Validates telegram init data using the bot token from environment variables.
 */
export function validateTelegramInitData(initData: string): boolean {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) {
    console.error('TELEGRAM_BOT_TOKEN is not set');
    return false;
  }
  return verifyTelegramInitData(initData, botToken) !== null;
}

/**
 * Parses telegram init data and returns the user object.
 */
export function parseTelegramInitData(initData: string): any | null {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) return null;
  return verifyTelegramInitData(initData, botToken);
}
