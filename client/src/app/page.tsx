import Navbar from "@/components/Navbar";
import ContractDashboard from "@/components/Contract";

export default function Home() {
  return (
    <>
      <Navbar />
      <main className="flex flex-1 flex-col">
        <ContractDashboard />
      </main>
      <footer className="border-t border-zinc-200 py-6 text-center text-xs text-zinc-400 dark:border-zinc-800 dark:text-zinc-500">
        HealthPay &mdash; Built on Stellar &middot; Testnet
      </footer>
    </>
  );
}
