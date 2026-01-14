import { siteConfig } from "@/config/site";

export const metadata = {
  title: "Terms & Conditions | BoostPilot",
  description: "Read our terms of service and usage conditions.",
};

export default function TermsPage() {
  return (
    <div className="pt-32 pb-24">
      <div className="container mx-auto px-6">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-4xl md:text-6xl font-black text-white tracking-tighter uppercase mb-8">
            Terms & <span className="text-white/40">Conditions</span>
          </h1>
          <p className="text-white/40 text-sm font-medium mb-12 uppercase tracking-widest">Last Updated: {siteConfig.legal.lastUpdated}</p>

          <div className="prose prose-invert prose-blue max-w-none space-y-12">
            <section>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">1. Acceptance of Terms</h2>
              <p className="text-white/60 leading-relaxed">
                By accessing and using {siteConfig.name} (&quot;the Platform&quot;, &quot;we&quot;, &quot;us&quot;, or &quot;our&quot;), you agree to be bound by these Terms and Conditions. If you do not agree to these terms, please do not use our services. Your use of the Platform constitutes your full agreement to all terms, conditions, and notices contained herein.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">2. Description of Service</h2>
              <p className="text-white/60 leading-relaxed">
                {siteConfig.name} provides social media growth automation services, including but not limited to followers, likes, views, and engagement for various social media platforms. We reserve the right to modify, suspend, or discontinue any aspect of the service at any time without notice.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">3. User Obligations</h2>
              <ul className="list-disc pl-6 space-y-4 text-white/60">
                <li>You must be at least 18 years old to use this service.</li>
                <li>You are responsible for maintaining the confidentiality of your account and credentials.</li>
                <li>You agree not to use the service for any illegal or unauthorized purpose.</li>
                <li>You must not violate any laws in your jurisdiction while using the Platform.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">4. Payment and Credits</h2>
              <p className="text-white/60 leading-relaxed">
                All services are paid for using credits added to your account wallet. Once credits are added, they can be used to purchase any available service. Payments are processed through secure third-party gateways. We do not store your credit card information.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">5. Service Performance</h2>
              <p className="text-white/60 leading-relaxed">
                While we strive for excellence, we do not guarantee 100% accuracy or uptime. Social media algorithms are constantly changing, which may affect service delivery. We are not responsible for any account suspensions or content removals by social media platforms resulting from the use of our services.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">6. Governing Law</h2>
              <p className="text-white/60 leading-relaxed">
                These terms shall be governed by and construed in accordance with the laws of {siteConfig.legal.governingLaw}, without regard to its conflict of law provisions.
              </p>
            </section>

            <section className="p-8 rounded-3xl bg-white/[0.02] border border-white/5 mt-16">
              <p className="text-white/40 text-xs font-medium leading-relaxed italic">
                Note: This is a legal agreement. Please read it carefully before using our services. Using {siteConfig.name} implies that you have read, understood, and agreed to these terms.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
