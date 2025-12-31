import { getAdminContext } from "@/lib/auth";
import AdminLayout from "@/features/admin/components/AdminLayout";

export default async function AdminRootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { role } = await getAdminContext();
  
  return (
    <AdminLayout role={role || ''}>
      {children}
    </AdminLayout>
  );
}
