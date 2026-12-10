import GameClient from "@/components/game/GameClient";

export default function PlayPage() {
  return (
    <main className="fixed inset-0 touch-none overflow-hidden bg-black">
      <GameClient />
    </main>
  );
}