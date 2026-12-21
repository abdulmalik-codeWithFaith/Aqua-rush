import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";

export default function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <section className="pt-4">
      <Link
        href="/"
        className="-ml-2 inline-flex items-center gap-1 p-2 text-xs tracking-[0.2em] text-white/60 transition active:scale-95"
      >
        <ChevronLeft size={16} />
        HOME
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-[0.12em]">{title}</h1>
      <p className="mt-1 text-xs tracking-[0.2em] text-white/50">LAST UPDATED {updated}</p>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-white/75 [&_h2]:mt-8 [&_h2]:text-xs [&_h2]:font-semibold [&_h2]:tracking-[0.3em] [&_h2]:text-white/90 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}