import { getSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { AuthProvider } from "@/context/AuthContext";
import AdminShell from "@/layout/AdminShell";
import { NavProgressProvider } from "@/components/providers/NavProgressProvider";
import Footer from "@/components/common/Footer";
// MỚI – Thông báo chạy chữ (dải chữ đỏ dưới thanh đầu trang)
import { Suspense } from "react";
import ThongBaoChayServer from "@/components/thong-bao-chay/ThongBaoChayServer";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session) {
    redirect("/signin");
  }

  return (
    <AuthProvider user={session}>
      <NavProgressProvider>
        <div className="flex min-h-screen flex-col">
          <div className="flex-1">
            <AdminShell
              // MỚI – Thông báo chạy chữ: tải song song, không làm chậm trang
              thongBao={
                <Suspense fallback={null}>
                  <ThongBaoChayServer maPhong={session.maPhong} />
                </Suspense>
              }
            >
              {children}
            </AdminShell>
          </div>

          <Footer />
        </div>
      </NavProgressProvider>
    </AuthProvider>
  );
}