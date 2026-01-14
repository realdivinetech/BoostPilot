import { siteConfig } from "@/config/site";

export const metadata = {
  title: "Disclaimer | BoostPilot",
  description: "Important legal disclaimers regarding the use of our social media automation services.",
};

export default function DisclaimerPage() {
  return (
    <div className="pt-32 pb-24">
      <div className="container mx-auto px-6">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-4xl md:text-6xl font-black text-white tracking-tighter uppercase mb-8">
            Legal <span className="text-white/40">Disclaimer</span>
          </h1>
          <p className="text-white/40 text-sm font-medium mb-12 uppercase tracking-widest">Last Updated: {siteConfig.legal.lastUpdated}</p>

          <div className="prose prose-invert prose-blue max-w-none space-y-12">
            <section>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">1. Service Disclaimer</h2>
              <p className="text-white/60 leading-relaxed">
                The information and services provided by {siteConfig.name} are for general informational and marketing purposes only. While we endeavor to keep the services updated and correct, we make no representations or warranties of any kind, express or implied, about the completeness, accuracy, reliability, suitability, or availability with respect to the website or the information, products, services, or related graphics contained on the website for any purpose.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">2. Third-Party Platforms</h2>
              <p className="text-white/60 leading-relaxed">
                {siteConfig.name} is in no way affiliated with, authorized, maintained, sponsored, or endorsed by TikTok, Instagram, YouTube, Telegram, X (Twitter), Facebook, or any other social media platform. All trademarks and registered trademarks are the property of their respective owners.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">3. Risk Disclosure</h2>
              <p className="text-white/60 leading-relaxed">
                Using automation services for social media growth carries inherent risks. Social media platforms may update their algorithms or terms of service at any time, which could lead to content removal, account suspension, or other penalties. You use our services at your own risk. {siteConfig.name} will not be liable for any loss or damage including without limitation, indirect or consequential loss or damage, or any loss or damage whatsoever arising from loss of data or profits arising out of, or in connection with, the use of this website.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">4. Result Disclaimer</h2>
              <p className="text-white/60 leading-relaxed">
                Any results mentioned on this platform, including statistics or user testimonials, are not a guarantee that you will achieve the same results. Individual results vary based on account history, content quality, and platform algorithms.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">5. Financial Disclaimer</h2>
              <p className="text-white/60 leading-relaxed">
                Payments made to {siteConfig.name} are for digital services only. We do not provide financial advice, and our services should not be considered as an investment.
              </p>
            </section>

            <section className="p-8 rounded-3xl bg-white/[0.02] border border-white/5 mt-16">
              <p className="text-white/40 text-xs font-medium leading-relaxed italic text-center uppercase tracking-widest">
                YOUR USE OF THE PLATFORM IS AT YOUR SOLE RISK.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
