import CryptoJS from 'crypto-js';

function verifyTelegramInitData(initData, botToken) {
  try {
    const urlParams = new URLSearchParams(initData);
    const hash = urlParams.get('hash');
    urlParams.delete('hash');

    const params = Array.from(urlParams.entries())
      .map(([key, value]) => `${key}=${value}`)
      .sort()
      .join('\n');

    const secretKey = CryptoJS.HmacSHA256(botToken, 'WebAppData');
    const calculatedHash = CryptoJS.HmacSHA256(params, secretKey).toString(CryptoJS.enc.Hex);

    console.log('Params:', params);
    console.log('Secret Key (hex):', secretKey.toString(CryptoJS.enc.Hex));
    console.log('Calculated Hash:', calculatedHash);
    console.log('Expected Hash:', hash);

    return calculatedHash === hash;
  } catch (error) {
    console.error('Error:', error);
    return false;
  }
}

// Test with a dummy initData (this won't pass without a real hash, but we can see the steps)
const dummyInitData = 'user=%7B%22id%22%3A12345678%2C%22first_name%22%3A%22Test%22%2C%22last_name%22%3A%22User%22%2C%22username%22%3A%22testuser%22%2C%22language_code%22%3A%22en%22%7D&auth_date=1618827000&hash=dummy_hash';
const dummyBotToken = '1234567890:ABCdefGHIjklMNOpqrSTUvwxYZ';

verifyTelegramInitData(dummyInitData, dummyBotToken);
