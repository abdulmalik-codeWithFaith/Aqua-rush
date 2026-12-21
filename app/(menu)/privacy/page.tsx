import LegalPage from "@/components/menu/LegalPage";

export default function PrivacyPage() {
  return (
    <LegalPage title="PRIVACY POLICY" updated="DECEMBER 2026">
      <p>
        This explains what information Aqua Rush collects, why, and what you can do about it. The game is run by [YOUR
        NAME OR COMPANY]. Contact: [YOUR EMAIL].
      </p>

      <h2>WHAT WE COLLECT</h2>
      <ul>
        <li>
          <strong>Account details:</strong> your email address and a password (the password is handled by Google
          Firebase Authentication and is never visible to us), and the username you choose.
        </li>
        <li>
          <strong>Game data:</strong> your best distance, coins and coin history, vehicles, daily rewards and missions,
          run records, race results, friends, friend requests and race invitations.
        </li>
        <li>
          <strong>Technical data:</strong> your IP address, browser and device type appear in the logs of our hosting
          providers when you use the game. We use this to keep the service running and to stop abuse.
        </li>
        <li>
          <strong>On your device:</strong> the game saves your sound and graphics choices, and a guest&apos;s best distance,
          in your browser&apos;s local storage.
        </li>
      </ul>

      <h2>WHAT IS PUBLIC</h2>
      <p>
        Other signed-in players can see your username, best distance, number of races and wins, your selected vehicle and
        how many vehicles you own. Your email, coin balance and history are private to you.
      </p>

      <h2>WHY WE USE IT</h2>
      <ul>
        <li>to run the game: sign-in, saving progress, leaderboards, friends and races;</li>
        <li>to keep the game fair and secure, including spotting cheating and abuse;</li>
        <li>to fix problems and improve the game.</li>
      </ul>
      <p>We don&apos;t sell your information, and we don&apos;t show advertising.</p>

      <h2>WHO HANDLES IT FOR US</h2>
      <ul>
        <li>Google Firebase (sign-in and database).</li>
        <li>Vercel (the website).</li>
        <li>Render (the live race server).</li>
      </ul>
      <p>
        These companies process data on our behalf, and some of them are located in other countries, so your data may be
        stored or processed outside the country where you live.
      </p>

      <h2>HOW LONG WE KEEP IT</h2>
      <p>
        We keep your data while your account exists. When you delete your account in Settings, your profile, coins,
        vehicles, friends and records are permanently deleted. Records of coin transfers between players may be kept
        afterwards for security and fraud checks, with no link to a working account.
      </p>

      <h2>YOUR CHOICES AND RIGHTS</h2>
      <ul>
        <li>You can delete your account and data yourself in Settings.</li>
        <li>You can ask to see, correct or export the data we hold about you by writing to [YOUR EMAIL].</li>
        <li>Data protection laws, including Nigeria&apos;s Data Protection Act where it applies, give you further rights, and you can contact the regulator if you are unhappy with how we handle your data.</li>
      </ul>

      <h2>CHILDREN</h2>
      <p>
        The game is not meant for children under 13. If you think a child under 13 has an account, contact us and we
        will delete it.
      </p>

      <h2>SECURITY</h2>
      <p>
        Coins, rewards and race results are worked out on our servers, and access to private data is restricted to the
        account owner. No online service is perfectly secure, so please choose a strong, unique password.
      </p>

      <h2>CHANGES</h2>
      <p>If we change this policy in an important way, we will tell you in the game.</p>
    </LegalPage>
  );
}