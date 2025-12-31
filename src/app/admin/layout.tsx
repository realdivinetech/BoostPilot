import { getAdminContext } from "@/utils/auth";
import AdminLayout from "@/components/admin/AdminLayout";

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
