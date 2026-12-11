// progress: 0 to 1 once models are loading. Leave it out for the indeterminate bar
// shown while the game code itself is still downloading.
export default function LoadingScreen({ progress }: { progress?: number }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[#0b2f44] text-white">
      <div className="text-3xl font-semibold tracking-[0.2em]">AQUA RUSH</div>
      <div className="mt-2 text-[10px] tracking-[0.4em] text-white/60">RULE THE WATER</div>
      <div className="mt-8 h-0.5 w-40 overflow-hidden rounded-full bg-white/15">
        {progress === undefined ? (
          <div className="h-full w-full animate-pulse bg-white/80" />
        ) : (
          <div
            className="h-full bg-white/80 transition-[width] duration-200 ease-out"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        )}
      </div>
    </div>
  );
}