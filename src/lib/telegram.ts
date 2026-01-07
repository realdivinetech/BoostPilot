import { NextRequest } from 'next/server';
import CryptoJS from 'crypto-js';

/**
 * Verifies the authenticity of data received from the Telegram Mini App.
 * @param initData The raw initData string from the Telegram WebApp SDK.
 * @param botToken The Telegram Bot Token.
 * @returns The parsed user data if valid, otherwise null.
 */
export function verifyTelegramInitData(initData: string, botToken: string): any | null {
  // Allow bypass in development if explicitly configured or if initData is missing/debug
  if (process.env.NODE_ENV === 'development') {
    if (!initData || initData === 'debug' || !botToken) {
      console.log('MiniApp: Using debug user in development (bypass)');
      return {
        id: 12345678,
        first_name: 'Debug',
        last_name: 'User',
        username: 'debug_user',
        language_code: 'en'
      };
    }
  }

  if (!botToken) {
    console.error('MiniApp: BOT_TOKEN is missing');
    return null;
  }

  if (!initData) return null;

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
  
  console.log('MiniApp Auth: Header present?', !!initData);
  console.log('MiniApp Auth: BOT_TOKEN present?', !!botToken);
  console.log('MiniApp Auth: NODE_ENV:', process.env.NODE_ENV);

  const user = verifyTelegramInitData(initData, botToken || '');
  console.log('MiniApp Auth: User result?', !!user);
  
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
