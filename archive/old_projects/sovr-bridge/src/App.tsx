import { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { supabase } from './lib/supabase';
import { sovrBridgeABI, sovrTokenABI } from './lib/contractABI';
import './App.css';

// Contract addresses on Base Network
const SOVR_TOKEN_ADDRESS = '0x65e75d0fc656a2e81ef17e9a2a8da58d82390422';
// Note: Update this after deploying SOVRBridge contract
const BRIDGE_CONTRACT_ADDRESS = '0x0000000000000000000000000000000000000000';

function App() {
  const [account, setAccount] = useState<string | null>(null);
  const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
  const [sovrBalance, setSovrBalance] = useState('0');
  const [ethBalance, setEthBalance] = useState('0');
  const [convertAmount, setConvertAmount] = useState('');
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [schedule, setSchedule] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    checkConnection();
  }, []);

  useEffect(() => {
    if (account) {
      loadBalances();
      loadDashboard();
      const interval = setInterval(() => {
        loadBalances();
        loadDashboard();
      }, 15000);
      return () => clearInterval(interval);
    }
  }, [account]);

  const checkConnection = async () => {
    if (typeof window.ethereum !== 'undefined') {
      try {
        const accounts = await window.ethereum.request({ method: 'eth_accounts' });
        if (accounts.length > 0) {
          await connectWallet();
        }
      } catch (error) {
        console.error('Error checking connection:', error);
      }
    }
  };

  const connectWallet = async () => {
    if (typeof window.ethereum === 'undefined') {
      setError('Please install MetaMask to use this application');
      return;
    }

    try {
      setLoading(true);
      setError('');
      const web3Provider = new ethers.BrowserProvider(window.ethereum);
      const accounts = await web3Provider.send('eth_requestAccounts', []);
      setAccount(accounts[0]);
      setProvider(web3Provider);

      const network = await web3Provider.getNetwork();
      if (network.chainId !== 8453n) {
        const shouldSwitch = confirm(
          'This app works on Base Network (Chain ID: 8453). Would you like to switch?'
        );
        if (shouldSwitch) {
          try {
            await window.ethereum.request({
              method: 'wallet_switchEthereumChain',
              params: [{ chainId: '0x2105' }],
            });
            window.location.reload();
          } catch (switchError: any) {
            if (switchError.code === 4902) {
              await window.ethereum.request({
                method: 'wallet_addEthereumChain',
                params: [{
                  chainId: '0x2105',
                  chainName: 'Base',
                  nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
                  rpcUrls: ['https://mainnet.base.org'],
                  blockExplorerUrls: ['https://basescan.org'],
                }],
              });
              window.location.reload();
            }
          }
        }
      }
    } catch (err: any) {
      setError('Failed to connect wallet: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadBalances = async () => {
    if (!account || !provider) return;

    try {
      const signer = await provider.getSigner();
      
      const ethBal = await provider.getBalance(account);
      setEthBalance(ethers.formatEther(ethBal));

      const sovrContract = new ethers.Contract(SOVR_TOKEN_ADDRESS, sovrTokenABI, signer);
      const sovrBal = await sovrContract.balanceOf(account);
      setSovrBalance(ethers.formatEther(sovrBal));
    } catch (error) {
      console.error('Error loading balances:', error);
    }
  };

  const loadDashboard = async () => {
    if (!account) return;

    try {
      const response = await fetch(
        `https://xdhlobkjomilnwjhoucx.supabase.co/functions/v1/get-sovr-dashboard?wallet=${account}`,
        {
          headers: {
            'Authorization': `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhkaGxvYmtqb21pbG53amhvdWN4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMxNzU3MDYsImV4cCI6MjA3ODc1MTcwNn0.TvoSAP0KPdSkR0AtYImJ_SWpX94BjWrzLRnns8ItyUc`
          }
        }
      );
      const result = await response.json();
      if (result?.data) {
        setDashboardData(result.data);
        setSchedule(result.data.schedule);
      }
    } catch (error) {
      console.error('Error loading dashboard:', error);
    }
  };

  const handleConvert = async () => {
    if (!provider || !account || !convertAmount) {
      setError('Please connect wallet and enter amount');
      return;
    }

    if (BRIDGE_CONTRACT_ADDRESS === '0x0000000000000000000000000000000000000000') {
      setError('Bridge contract not deployed yet. Please deploy the SOVRBridge contract first.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      const signer = await provider.getSigner();
      
      const sovrContract = new ethers.Contract(SOVR_TOKEN_ADDRESS, sovrTokenABI, signer);
      const bridgeContract = new ethers.Contract(BRIDGE_CONTRACT_ADDRESS, sovrBridgeABI, signer);
      
      const amount = ethers.parseEther(convertAmount);
      
      const approveTx = await sovrContract.approve(BRIDGE_CONTRACT_ADDRESS, amount);
      await approveTx.wait();
      
      const minEthAmount = ethers.parseEther('0.001');
      const deadline = Math.floor(Date.now() / 1000) + 3600;
      
      const convertTx = await bridgeContract.convertSOVRToETH(amount, minEthAmount, deadline);
      const receipt = await convertTx.wait();
      
      await fetch('https://xdhlobkjomilnwjhoucx.supabase.co/functions/v1/track-conversion', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhkaGxvYmtqb21pbG53amhvdWN4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMxNzU3MDYsImV4cCI6MjA3ODc1MTcwNn0.TvoSAP0KPdSkR0AtYImJ_SWpX94BjWrzLRnns8ItyUc`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          wallet: account,
          sovrAmount: convertAmount,
          ethAmount: '0',
          txHash: receipt.hash,
          conversionType: 'manual'
        })
      });
      
      alert('Conversion successful!');
      setConvertAmount('');
      await loadBalances();
      await loadDashboard();
    } catch (err: any) {
      setError('Conversion failed: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const createSchedule = async () => {
    if (!account) return;

    const targetAmount = prompt('Enter monthly conversion amount (USD):');
    if (!targetAmount) return;

    try {
      const nextMonth = new Date();
      nextMonth.setMonth(nextMonth.getMonth() + 1);
      nextMonth.setDate(1);

      const { error } = await supabase.from('conversion_schedules').insert({
        user_wallet: account,
        target_amount_usd: parseFloat(targetAmount),
        frequency: 'monthly',
        next_execution: nextMonth.toISOString(),
        is_active: true,
        max_slippage: 1.0
      });

      if (error) throw error;
      
      alert('Schedule created successfully!');
      await loadDashboard();
    } catch (err: any) {
      setError('Failed to create schedule: ' + err.message);
    }
  };

  return (
    <div className="min-h-screen w-full relative bg-black">
      <div
        className="absolute inset-0 z-0"
        style={{
          background: "radial-gradient(ellipse 80% 60% at 50% 0%, rgba(79, 70, 229, 0.3), transparent 70%), #000000",
        }}
      />
      <div className="container mx-auto px-4 py-8 relative z-10">
        <header className="mb-12">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-bold text-white mb-2">
                SOVR to ETH Bridge
              </h1>
              <p className="text-indigo-200">
                Convert SOVR tokens to ETH on Base Network - $9K Monthly Target
              </p>
            </div>
            <button
              onClick={account ? () => setAccount(null) : connectWallet}
              disabled={loading}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 px-6 rounded-lg disabled:opacity-50"
            >
              {account ? `${account.slice(0, 6)}...${account.slice(-4)}` : loading ? 'Connecting...' : 'Connect Wallet'}
            </button>
          </div>
        </header>

        {error && (
          <div className="bg-red-500/20 border border-red-500 rounded-lg p-4 mb-6">
            <p className="text-red-300">{error}</p>
          </div>
        )}

        {!account ? (
          <div className="max-w-2xl mx-auto">
            <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-12 text-center">
              <div className="w-20 h-20 bg-indigo-500 rounded-full flex items-center justify-center mx-auto mb-6">
                <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-white mb-4">Connect Your Wallet</h2>
              <p className="text-indigo-200 mb-8">Connect MetaMask to start converting SOVR to ETH on Base Network</p>
              <button onClick={connectWallet} disabled={loading} className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 px-8 rounded-lg disabled:opacity-50">
                {loading ? 'Connecting...' : 'Connect MetaMask'}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-1 space-y-6">
              <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6">
                <h3 className="text-xl font-bold text-white mb-4">Convert SOVR to ETH</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm text-indigo-200 mb-2">SOVR Balance</label>
                    <div className="bg-black/30 rounded-lg p-3">
                      <p className="text-2xl font-bold text-white">{parseFloat(sovrBalance).toFixed(2)}</p>
                      <p className="text-sm text-gray-400">SOVR</p>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm text-indigo-200 mb-2">Amount to Convert</label>
                    <input type="number" value={convertAmount} onChange={(e) => setConvertAmount(e.target.value)} placeholder="0.00" className="w-full bg-black/30 rounded-lg p-3 text-white border border-indigo-500/30 focus:border-indigo-500 outline-none" />
                  </div>
                  <button onClick={handleConvert} disabled={loading || !convertAmount} className="w-full bg-indigo-600 hover:bg-indigo-700 py-3 rounded-lg font-semibold text-white disabled:opacity-50">
                    {loading ? 'Converting...' : 'Convert Now'}
                  </button>
                </div>
              </div>

              <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6">
                <h3 className="text-xl font-bold text-white mb-4">Monthly Schedule</h3>
                {schedule ? (
                  <div className="space-y-2">
                    <p className="text-sm text-indigo-200">Target Amount</p>
                    <p className="text-2xl font-bold text-white">${schedule.target_amount_usd}</p>
                    <p className="text-sm text-gray-400">Next: {new Date(schedule.next_execution).toLocaleDateString()}</p>
                    <p className="text-sm text-gray-400">Status: {schedule.is_active ? 'Active' : 'Inactive'}</p>
                  </div>
                ) : (
                  <div>
                    <p className="text-gray-400 mb-4">No schedule set</p>
                    <button onClick={createSchedule} className="w-full bg-purple-600 hover:bg-purple-700 py-2 rounded-lg text-white font-semibold">Create Schedule</button>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-2">
              <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 mb-6">
                <h3 className="text-xl font-bold text-white mb-6">Statistics</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-black/30 rounded-lg p-4">
                    <p className="text-sm text-gray-400">Total Converted</p>
                    <p className="text-2xl font-bold text-white">{dashboardData?.stats?.totalConverted || '0'}</p>
                    <p className="text-xs text-gray-500">SOVR</p>
                  </div>
                  <div className="bg-black/30 rounded-lg p-4">
                    <p className="text-sm text-gray-400">ETH Received</p>
                    <p className="text-2xl font-bold text-white">{dashboardData?.stats?.totalEthReceived || '0'}</p>
                    <p className="text-xs text-gray-500">ETH</p>
                  </div>
                  <div className="bg-black/30 rounded-lg p-4">
                    <p className="text-sm text-gray-400">This Month</p>
                    <p className="text-2xl font-bold text-white">{dashboardData?.stats?.monthlyConversions || 0}</p>
                    <p className="text-xs text-gray-500">Conversions</p>
                  </div>
                  <div className="bg-black/30 rounded-lg p-4">
                    <p className="text-sm text-gray-400">ETH Balance</p>
                    <p className="text-2xl font-bold text-white">{parseFloat(ethBalance).toFixed(4)}</p>
                    <p className="text-xs text-gray-500">ETH</p>
                  </div>
                </div>
              </div>

              <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6">
                <h3 className="text-xl font-bold text-white mb-4">Conversion History</h3>
                <div className="space-y-3">
                  {dashboardData?.conversions?.slice(0, 5).map((conv: any) => (
                    <div key={conv.id} className="bg-black/30 rounded-lg p-4 flex justify-between items-center">
                      <div>
                        <p className="font-semibold text-white">{parseFloat(conv.sovr_amount).toFixed(2)} SOVR</p>
                        <p className="text-sm text-gray-400">{new Date(conv.created_at).toLocaleDateString()}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-green-400">{parseFloat(conv.eth_amount).toFixed(6)} ETH</p>
                        <p className="text-xs text-gray-500">{conv.status}</p>
                      </div>
                    </div>
                  )) || (
                    <div className="text-center py-8 text-gray-400">
                      <p>No conversions yet</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        <footer className="mt-16 text-center text-indigo-300 text-sm">
          <p>SOVR Bridge - Powered by Base Network & Uniswap V3</p>
          <p className="mt-2">Smart Contract: Pausable, ReentrancyGuard, Monthly Limits</p>
        </footer>
      </div>
    </div>
  );
}

export default App;
