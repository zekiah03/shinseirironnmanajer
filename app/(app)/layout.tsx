import Link from "next/link";
import { requireBand } from "@/lib/band";
import { NavTabs } from "@/components/NavTabs";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { band, profile, role } = await requireBand();

  return (
    <div className="min-h-screen pb-24 sm:pb-8">
      <header className="sticky top-0 z-30 backdrop-blur bg-bg/80 border-b border-border">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <div>
            <div className="text-xs text-muted">{role === "admin" ? "管理者" : "メンバー"}</div>
            <h1 className="text-base font-semibold">{band.name}</h1>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/members" className="pill">
              <span className="text-muted">{profile?.display_name}</span>
            </Link>
            <form action="/auth/signout" method="post">
              <button className="btn-ghost" title="ログアウト">⎋</button>
            </form>
          </div>
        </div>
        <div className="max-w-3xl mx-auto px-4 hidden sm:block">
          <NavTabs />
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-4">{children}</main>

      <nav className="sm:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-border z-30">
        <div className="max-w-3xl mx-auto px-2 py-1.5">
          <NavTabs mobile />
        </div>
      </nav>
    </div>
  );
}
