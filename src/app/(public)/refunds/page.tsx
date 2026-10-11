import { siteConfig } from "@/config/site";

export const metadata = {
  title: "Refund Policy | BoostPilot",
  description: "Learn about our refund process and conditions for social media services.",
};

export default function RefundsPage() {
  return (
    <div className="pt-32 pb-24">
      <div className="container mx-auto px-6">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-4xl md:text-6xl font-black text-white tracking-tighter uppercase mb-8">
            Refund <span className="text-white/70">Policy</span>
          </h1>
          <p className="text-white/70 text-sm font-medium mb-12 uppercase tracking-widest">Last Updated: {siteConfig.legal.lastUpdated}</p>

          <div className="prose prose-invert prose-blue max-w-none space-y-12">
            <section>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">1. General Policy</h2>
              <p className="text-white/60 leading-relaxed">
                Due to the nature of digital social media services, all sales are final once an order has been successfully placed and processed. However, we do offer refunds and credits under specific circumstances as outlined below.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">2. Refund Eligibility</h2>
              <p className="text-white/60 leading-relaxed">
                You may be eligible for a refund or account credit if:
              </p>
              <ul className="list-disc pl-6 space-y-4 text-white/60 mt-4">
                <li>Your order was not started within 72 hours of placement.</li>
                <li>The service was marked as &quot;completed&quot; but no delivery was made.</li>
                <li>The service was discontinued before your order was fulfilled.</li>
                <li>Duplicate charges occurred during the funding process.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">3. Non-Refundable Situations</h2>
              <p className="text-white/60 leading-relaxed">
                Refunds will NOT be issued in the following cases:
              </p>
              <ul className="list-disc pl-6 space-y-4 text-white/60 mt-4">
                <li>You provided an incorrect or private link.</li>
                <li>The social media platform removed the content or suspended your account.</li>
                <li>Natural &quot;drops&quot; in followers or engagement that occur after successful delivery.</li>
                <li>You changed your mind after the order was already in progress.</li>
                <li>Your account was private during the delivery attempt.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">4. Refund Process</h2>
              <p className="text-white/60 leading-relaxed">
                To request a refund, please contact our support team through the Telegram bot or email us at {siteConfig.contact.email} with your order ID. All requests are reviewed within 24-48 hours. Approved refunds are typically issued as account credits.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-6">5. Wallet Balances</h2>
              <p className="text-white/60 leading-relaxed">
                Deposited funds in your account wallet are non-refundable to the original payment source. Once you fund your wallet, the balance can only be used to purchase services on the platform.
              </p>
            </section>

            <section className="p-8 rounded-3xl bg-white/[0.02] border border-white/5 mt-16">
              <p className="text-white/70 text-xs font-medium leading-relaxed italic">
                By placing an order on {siteConfig.name}, you acknowledge that you have read and agreed to this Refund Policy.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
