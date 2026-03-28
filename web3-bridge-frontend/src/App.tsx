import { useState, useEffect, useCallback } from 'react';
import { useAccount, useDisconnect } from 'wagmi';
import { supabase } from './lib/supabase';
import { WalletConnect } from './components/WalletConnect';
import { PurchaseCard } from './components/PurchaseCard';
import { Dashboard } from './components/Dashboard';

function App() {
  const { address: account, isConnected } = useAccount();
  const { disconnect } = useDisconnect();
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const loadDashboardData = useCallback(async () => {
    if (!account) return;

    try {
      // Since the Edge Function expects wallet as URL parameter, we need to make a direct fetch
      const response = await fetch(`https://xdhlobkjomilnwjhoucx.supabase.co/functions/v1/get-dashboard-data?wallet=${account}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhkaGxvYmtqb21pbG53amhvdWN4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMxNzU3MDYsImV4cCI6MjA3ODc1MTcwNn0.TvoSAP0KPdSkR0AtYImJ_SWpX94BjWrzLRnns8ItyUc`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      
      if (result?.data) {
        setDashboardData(result.data);
      }
    } catch (error) {
      console.error('Error loading dashboard:', error);
    }
  }, [account]);

  useEffect(() => {
    if (isConnected && account) {
      loadDashboardData();
      // Refresh dashboard every 10 seconds
      const interval = setInterval(loadDashboardData, 10000);
      return () => clearInterval(interval);
    } else {
      setDashboardData(null);
    }
  }, [isConnected, account, loadDashboardData]);

  return (
    <div className="min-h-screen w-full relative bg-black">
      {/* Aurora Midnight Glow Background */}
      <div
        className="absolute inset-0 z-0"
        style={{
          background: "radial-gradient(ellipse 80% 60% at 50% 0%, rgba(120, 180, 255, 0.25), transparent 70%), #000000",
        }}
      />
      <div className="container mx-auto px-4 py-8 relative z-10">
        {/* Header */}
        <header className="mb-12">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-bold text-white mb-2">
                Web3/Web2 Bridge
              </h1>
              <p className="text-indigo-200">
                Convert crypto payments to virtual cards instantly - Fast & Low Fees on Base
              </p>
            </div>
            <WalletConnect />
          </div>
        </header>

        {/* Main Content */}
        {!isConnected ? (
          <div className="max-w-2xl mx-auto">
            <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-12 text-center">
              <div className="w-20 h-20 bg-indigo-500 rounded-full flex items-center justify-center mx-auto mb-6">
                <svg
                  className="w-10 h-10 text-white"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                  />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-white mb-4">
                Connect Your Wallet
              </h2>
              <p className="text-indigo-200 mb-8">
                Connect your wallet to start purchasing virtual cards with cryptocurrency
              </p>
              <div className="flex justify-center">
                <WalletConnect />
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Purchase Card Section */}
            <div className="lg:col-span-1">
              <PurchaseCard
                account={account as string}
                onSuccess={loadDashboardData}
              />
            </div>

            {/* Dashboard Section */}
            <div className="lg:col-span-2">
              <Dashboard data={dashboardData} account={account as string} />
            </div>
          </div>
        )}

        {/* Footer */}
        <footer className="mt-16 text-center text-indigo-300 text-sm">
          <p>Web3/Web2 Bridge - Powered by Base Network & Stripe Issuing</p>
          <p className="mt-2">Smart Contract Security: Multi-sig, Reentrancy Guard, Access Control</p>
        </footer>
      </div>
    </div>
  );
}

export default App;
