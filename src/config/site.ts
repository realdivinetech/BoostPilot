export const siteConfig = {
  name: "BoostPilot",
  description: "Your ultimate social growth automation platform. Boost your presence on TikTok, Instagram, YouTube, and more with instant, automated SMM services.",
  url: "https://divine-favourdamilareojo.name.ng", // Replace with actual domain
  ogImage: "https://divine-favourdamilareojo.name.ng/og-image.jpg",
  links: {
    bot: "https://t.me/@boost_pilotbot", // Replace with actual bot link
    telegram: "https://t.me/boost_pilotbot",
    twitter: "https://twitter.com",
  },
  contact: {
    email: "support@boostpilot.com",
    phone: "+234 000 000 0000",
    address: "Lagos, Nigeria",
  },
  legal: {
    entity: "BoostPilot Technologies Ltd", // Replace with actual legal entity name
    governingLaw: "Nigeria",
    lastUpdated: "January 14, 2026",
  },
  stats: {
    ordersProcessed: "1.2M+",
    uptime: "99.9%",
    globalCoverage: "150+",
    activeUsers: "50K+",
  },
  platforms: [
    { name: "TikTok", icon: "TikTok" },
    { name: "Instagram", icon: "Instagram" },
    { name: "YouTube", icon: "YouTube" },
    { name: "Telegram", icon: "Telegram" },
    { name: "X (Twitter)", icon: "Twitter" },
    { name: "Facebook", icon: "Facebook" },
  ],
  features: [
    {
      title: "Instant Delivery",
      description: "Most orders start within minutes of placement. Automation at its finest.",
      icon: "Zap",
    },
    {
      title: "Real-time Tracking",
      description: "Monitor your order progress directly from our dashboard or Telegram bot.",
      icon: "Activity",
    },
    {
      title: "Secure Payments",
      description: "Multiple secure payment gateways supported for your peace of mind.",
      icon: "ShieldCheck",
    },
    {
      title: "24/7 Automation",
      description: "Our systems run round the clock to deliver results whenever you need them.",
      icon: "Clock",
    },
    {
      title: "API Access",
      description: "Seamlessly integrate our services into your own platform with our robust API.",
      icon: "Code",
    },
    {
      title: "Order History",
      description: "Keep track of all your past orders and their performance in one place.",
      icon: "History",
    },
  ],
};

export type SiteConfig = typeof siteConfig;
