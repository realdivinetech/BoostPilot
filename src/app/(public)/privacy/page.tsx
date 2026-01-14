import { siteConfig } from "@/config/site";

export const metadata = {
  title: "Privacy Policy | BoostPilot",
  description: "Learn how we collect, use, and protect your personal data in compliance with NDPR.",
};

export default function PrivacyPage() {
  return (
    <div className="pt-32 pb-24">
      <div className="container mx-auto px-6">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-4xl md:text-6xl font-black text-white tracking-tighter uppercase mb-8">
            Privacy <span className="text-white/40">Policy</span>
          </h1>
          <p className="text-white/40 text-sm font-medium mb-12 uppercase tracking-widest">Compliance: NDPR / GDPR | Last Updated: {siteConfig.legal.lastUpdated}</p>

          <div className="prose prose-invert prose-blue max-w-none space-y-12">
            <section>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">1. Introduction</h2>
              <p className="text-white/60 leading-relaxed">
                At {siteConfig.name}, we take your privacy seriously. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you visit our website or use our Telegram bot. We operate in compliance with the Nigeria Data Protection Regulation (NDPR).
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">2. Information We Collect</h2>
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-bold text-white mb-2">Personal Data</h3>
                  <p className="text-white/60">We may collect your Telegram ID, email address, and name when you register or use our services.</p>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white mb-2">Usage Data</h3>
                  <p className="text-white/60">We collect information on how you access and use the service, including your IP address, browser type, and device information.</p>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">3. Use of Your Information</h2>
              <p className="text-white/60 leading-relaxed">
                We use the information we collect to:
              </p>
              <ul className="list-disc pl-6 space-y-4 text-white/60 mt-4">
                <li>Provide and maintain our services.</li>
                <li>Process your orders and manage your account.</li>
                <li>Communicate with you regarding updates or support.</li>
                <li>Monitor and analyze usage patterns to improve the platform.</li>
                <li>Ensure security and prevent fraud.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">4. Data Security</h2>
              <p className="text-white/60 leading-relaxed">
                We implement appropriate technical and organizational measures to protect your personal data against unauthorized access, loss, or alteration. However, no method of transmission over the internet is 100% secure.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">5. Your Data Rights</h2>
              <p className="text-white/60 leading-relaxed">
                Under NDPR, you have the following rights:
              </p>
              <ul className="list-disc pl-6 space-y-4 text-white/60 mt-4">
                <li>The right to access your personal data.</li>
                <li>The right to rectify inaccurate information.</li>
                <li>The right to erasure (&quot;right to be forgotten&quot;).</li>
                <li>The right to restrict processing of your data.</li>
                <li>The right to data portability.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">6. Cookies</h2>
              <p className="text-white/60 leading-relaxed">
                We use cookies to enhance your experience and remember your preferences. You can control cookie settings through your browser.
              </p>
            </section>

            <section className="p-10 rounded-[2.5rem] bg-blue-600/5 border border-blue-600/10">
              <h2 className="text-xl font-black text-white uppercase tracking-tight mb-4">Contact Data Protection Officer</h2>
              <p className="text-white/60 text-sm leading-relaxed">
                If you have any questions about this Privacy Policy or our data practices, please contact our DPO at:
                <br />
                <span className="text-blue-500 font-bold mt-2 block">{siteConfig.contact.email}</span>
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
