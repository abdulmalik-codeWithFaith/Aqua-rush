import type { ReactNode } from "react";
import MenuShell from "@/components/menu/MenuShell";

export default function MenuLayout({ children }: { children: ReactNode }) {
  return <MenuShell>{children}</MenuShell>;
}