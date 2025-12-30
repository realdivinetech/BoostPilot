import { getAdminContext } from "@/utils/auth";
import AdminNav from "./AdminNav";

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { role } = await getAdminContext();
  
  return (
    <AdminNav role={role || ''}>
      {children}
    </AdminNav>
  );
}
