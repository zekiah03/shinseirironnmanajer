"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/dashboard", label: "ホーム", icon: "🏠" },
  { href: "/schedule", label: "予定", icon: "📅" },
  { href: "/money", label: "お金", icon: "💴" },
  { href: "/tasks", label: "タスク", icon: "✅" },
  { href: "/setlists", label: "曲", icon: "🎵" },
];

export function NavTabs({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname();
  return (
    <ul
      className={
        mobile
          ? "grid grid-cols-5 gap-1 text-[11px]"
          : "flex gap-1 text-sm border-b border-border"
      }
    >
      {tabs.map((t) => {
        const active = pathname === t.href || pathname.startsWith(t.href + "/");
        return (
          <li key={t.href} className={mobile ? "" : ""}>
            <Link
              href={t.href}
              className={
                mobile
                  ? `flex flex-col items-center gap-0.5 py-1.5 rounded-lg ${active ? "text-accent" : "text-muted"}`
                  : `inline-flex items-center gap-2 px-3 py-2 -mb-px border-b-2 ${
                      active
                        ? "border-accent text-white"
                        : "border-transparent text-muted hover:text-white"
                    }`
              }
            >
              <span>{t.icon}</span>
              <span>{t.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
