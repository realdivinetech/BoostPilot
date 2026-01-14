import { Hero } from "@/features/public/components/home/Hero";
import { Features } from "@/features/public/components/home/Features";
import { Stats } from "@/features/public/components/home/Stats";
import { Testimonials } from "@/features/public/components/home/Testimonials";
import { CTA } from "@/features/public/components/home/CTA";

export const metadata = {
  title: "BoostPilot | Social Growth Automation",
  description: "Boost your social media presence with automated services for TikTok, Instagram, YouTube, and more.",
};

export default function HomePage() {
  return (
    <>
      <Hero />
      <Stats />
      <Features />
      <Testimonials />
      <CTA />
    </>
  );
}
