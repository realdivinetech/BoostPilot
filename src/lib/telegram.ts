import { NextRequest } from 'next/server';
import CryptoJS from 'crypto-js';

/**
 * Verifies the authenticity of data received from the Telegram Mini App.
 * @param initData The raw initData string from the Telegram WebApp SDK.
 * @param botToken The Telegram Bot Token.
 * @returns The parsed user data if valid, otherwise null.
 */
export function verifyTelegramInitData(initData: string, botToken: string): any | null {
  if (!botToken) {
    console.error('MiniApp: BOT_TOKEN is missing');
    return null;
  }

  if (!initData) {
    console.warn('MiniApp: initData is missing - authentication required');
    return null;
  }

  try {
    const urlParams = new URLSearchParams(initData);
    const hash = urlParams.get('hash');
    urlParams.delete('hash');

    // Check expiration (24 hours default)
    const authDate = parseInt(urlParams.get('auth_date') || '0');
    const now = Math.floor(Date.now() / 1000);
    if (!authDate || now - authDate > 86400) {
      console.error('MiniApp: initData expired', { authDate, now });
      return null;
    }

    // Sort parameters alphabetically
    const params = Array.from(urlParams.entries())
      .map(([key, value]) => `${key}=${value}`)
      .sort()
      .join('\n');

    // Create secret key using bot token
    // CORRECT HMAC: key is "WebAppData", message is botToken
    const secretKey = CryptoJS.HmacSHA256(botToken, 'WebAppData');
    
    // Create hash of the sorted parameters
    const calculatedHash = CryptoJS.HmacSHA256(params, secretKey).toString(CryptoJS.enc.Hex);

    if (calculatedHash !== hash) {
      console.error('MiniApp: Hash mismatch');
      return null;
    }

    const userStr = urlParams.get('user');
    if (!userStr) return null;

    const user = JSON.parse(userStr);
    
    // Add start_param if it exists for referral tracking
    const startParam = urlParams.get('start_param');
    if (startParam) {
      user.start_param = startParam;
    }

    return user;
  } catch (error) {
    console.error('Error verifying Telegram initData:', error);
    return null;
  }
}

/**
 * Extract and verify telegram user from request headers.
 */
export function getTelegramUser(req: NextRequest): any | null {
  const initData = req.headers.get('x-telegram-init-data') || '';
  const botToken = process.env.BOT_TOKEN;
  
  if (!initData) {
    console.warn('MiniApp Auth: x-telegram-init-data header is missing');
  }
  
  if (!botToken) {
    console.error('MiniApp Auth: BOT_TOKEN is missing from environment');
  }

  const user = verifyTelegramInitData(initData, botToken || '');
  
  if (!user) {
    console.warn('MiniApp Auth: verifyTelegramInitData failed');
  } else {
    console.log('MiniApp Auth: Verified user:', user.id, user.username);
  }
  
  return user;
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
 * Verifies a Telegram Login Widget payload (website login with Telegram).
 * Fields are sorted as `key=value` lines, HMAC-SHA256 keyed the same way
 * as mini app initData ("WebAppData" trick), 24h freshness enforced.
 */
export function verifyTelegramLogin(data: Record<string, string | undefined>): any | null {
  const botToken = process.env.BOT_TOKEN;
  if (!botToken || !data || !data.hash) return null;

  const authDate = parseInt(data.auth_date || '0', 10);
  const now = Math.floor(Date.now() / 1000);
  if (!authDate || now - authDate > 86400) return null;

  const rest: Record<string, string> = {};
  for (const [key, value] of Object.entries(data)) {
    if (key === 'hash') continue;
    if (value !== undefined && value !== null) rest[key] = String(value);
  }

  const dataCheckString = Object.keys(rest)
    .map(key => `${key}=${rest[key]}`)
    .sort()
    .join('\n');

  const secretKey = CryptoJS.HmacSHA256(botToken, 'WebAppData');
  const calculated = CryptoJS.HmacSHA256(dataCheckString, secretKey).toString(CryptoJS.enc.Hex);

  // Constant-time comparison (lengths are fixed hex strings).
  if (calculated.length !== data.hash.length) return null;
  let diff = 0;
  for (let i = 0; i < calculated.length; i++) {
    diff |= calculated.charCodeAt(i) ^ data.hash.charCodeAt(i);
  }
  if (diff !== 0) return null;

  const id = parseInt(rest.id || '0', 10);
  if (!id) return null;

  return {
    id,
    first_name: rest.first_name || '',
    last_name: rest.last_name || '',
    username: rest.username || '',
    photo_url: rest.photo_url || '',
  };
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
