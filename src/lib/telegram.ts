import CryptoJS from 'crypto-js';

/**
 * Verifies the authenticity of data received from the Telegram Mini App.
 * @param initData The raw initData string from the Telegram WebApp SDK.
 * @param botToken The Telegram Bot Token.
 * @returns The parsed user data if valid, otherwise null.
 */
export function verifyTelegramInitData(initData: string, botToken: string): any | null {
  // Allow bypass in development if initData is "debug" or if explicitly configured
  if (process.env.NODE_ENV === 'development' && (initData === 'debug' || !initData)) {
    console.log('MiniApp: Using debug user in development');
    return {
      id: 12345678,
      first_name: 'Debug',
      last_name: 'User',
      username: 'debug_user',
      language_code: 'en'
    };
  }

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
  const botToken = process.env.BOT_TOKEN;
  if (!botToken) {
    console.error('BOT_TOKEN is not set');
    return false;
  }
  return verifyTelegramInitData(initData, botToken) !== null;
}

/**
 * Parses telegram init data and returns the user object.
 */
export function parseTelegramInitData(initData: string): any | null {
  const botToken = process.env.BOT_TOKEN;
  if (!botToken) return null;
  return verifyTelegramInitData(initData, botToken);
}

/**
 * Sends a message to a user via the Telegram Bot API.
 */
export async function sendTelegramMessage(telegramId: number, text: string, options: any = {}) {
  const botToken = process.env.BOT_TOKEN;
  if (!botToken) {
    console.error('BOT_TOKEN is not set');
    return null;
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: telegramId,
        text,
        parse_mode: 'Markdown',
        ...options
      })
    });

    return await response.json();
  } catch (error) {
    console.error('Error sending Telegram message:', error);
    return null;
  }
}
