
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const botKey = process.env.BOT_INTERNAL_KEY;

const projectRef = supabaseUrl.split('//')[1].split('.')[0];
const functionUrl = `https://${projectRef}.functions.supabase.co/place_order`;

const payload = {
    user_id: "e367faa8-ff77-444d-b895-bf7377203bfa",
    service_id: 11348,
    quantity: 100,
    link: "https://t.me/test_channel_123",
    details: { username: "test_channel_123" }
};

async function invoke() {
    try {
        const response = await fetch(functionUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${serviceRoleKey}`,
                'x-bot-key': botKey
            },
            body: JSON.stringify(payload)
        });

        const status = response.status;
        const body = await response.text();

        console.log(`Status Code: ${status}`);
        console.log(`Response Body: ${body}`);
    } catch (error) {
        console.error('Error invoking function:', error);
    }
}

invoke();
