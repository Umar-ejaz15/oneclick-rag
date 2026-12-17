import { redirect } from "next/navigation";
import { Sidebar } from "@/components/sidebar";
import { getUser } from "@/lib/auth";
import { q } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/login");
  const projects = await q<{ id: string; name: string }>("select id, name from projects where user_id=$1 order by created_at desc", [user.id]);
  return (
    <div className="min-h-dvh lg:pl-[248px]">
      <Sidebar user={user} projects={projects} />
      <main className="mx-auto w-full max-w-[1180px] px-5 pb-20 pt-20 sm:px-8 lg:pt-10">{children}</main>
    </div>
  );
}
