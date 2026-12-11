// TEMPORARY: shown on screens whose feature has not been built yet.
export default function Placeholder({
  title,
  phase,
  children,
}: {
  title: string;
  phase: string;
  children: string;
}) {
  return (
    <section className="pt-8">
      <h1 className="text-2xl font-semibold tracking-[0.12em]">{title}</h1>
      <p className="mt-4 text-sm leading-relaxed text-white/70">{children}</p>
      <p className="mt-6 text-[10px] tracking-[0.3em] text-white/40">{phase}</p>
    </section>
  );
}