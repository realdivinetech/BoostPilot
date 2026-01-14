import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { ConsentBanner } from "./ConsentBanner";

interface PublicLayoutProps {
  children: React.ReactNode;
}

export function PublicLayout({ children }: PublicLayoutProps) {
  return (
    <div className="min-h-screen bg-[#050505] selection:bg-blue-600 selection:text-white">
      <Navbar />
      <main>{children}</main>
      <Footer />
      <ConsentBanner />
    </div>
  );
}
