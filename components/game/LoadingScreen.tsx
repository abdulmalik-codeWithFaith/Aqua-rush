export default function LoadingScreen() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[#0b2f44] text-white">
      <div className="text-3xl font-semibold tracking-[0.2em]">AQUA RUSH</div>
      <div className="mt-2 text-[10px] tracking-[0.4em] text-white/60">RULE THE WATER</div>
      {/* TEMPORARY: indeterminate bar. Replace with real progress (drei useProgress) once GLB models load. */}
      <div className="mt-8 h-0.5 w-40 overflow-hidden rounded-full bg-white/15">
        <div className="h-full w-full animate-pulse bg-white/80" />
      </div>
    </div>
  );
}