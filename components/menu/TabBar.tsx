"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flag, Ship, User, Waves, Wallet } from "lucide-react";

const TABS = [
  { href: "/", label: "Home", Icon: Waves },
  { href: "/race", label: "Race", Icon: Flag },
  { href: "/garage", label: "Garage", Icon: Ship },
  { href: "/wallet", label: "Wallet", Icon: Wallet },
  { href: "/profile", label: "Profile", Icon: User },
] as const;

export default function TabBar() {
  const path = usePathname();

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-20 border-t border-white/10 bg-[#082637]/95 backdrop-blur"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <ul className="mx-auto flex max-w-md">
        {TABS.map(({ href, label, Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-1 text-[10px] font-semibold tracking-[0.15em] transition active:scale-95 ${
                  active ? "text-white" : "text-white/45"
                }`}
              >
                <Icon size={22} strokeWidth={active ? 2.4 : 1.8} />
                {label.toUpperCase()}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}