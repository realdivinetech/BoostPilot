import { getAdminContext } from "@/lib/auth";
import AdminLayout from "@/features/admin/components/AdminLayout";
import { CurrencyProvider } from "@/features/admin/context/CurrencyContext";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminErrorBoundary } from "@/features/admin/components/AdminErrorBoundary";

export default async function AdminRootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { role } = await getAdminContext();
  const admin = createAdminClient();
  
  const { data: fxRates } = await admin
    .from('fx_rates')
    .select('target_currency, rate')
    .order('target_currency');

  return (
    <CurrencyProvider initialFxRates={fxRates || []}>
      <AdminLayout role={role || ''} fxRates={fxRates || []}>
        <AdminErrorBoundary>
          {children}
        </AdminErrorBoundary>
      </AdminLayout>
    </CurrencyProvider>
  );
}
