import { useState } from 'react';
import { ethers } from 'ethers';
import { useAccount, useWriteContract, usePublicClient } from 'wagmi';
import { supabase } from '../lib/supabase';
import { contractABI } from '../lib/contractABI';

interface PurchaseCardProps {
  account: string;
  onSuccess: () => void;
}

export function PurchaseCard({ account, onSuccess }: PurchaseCardProps) {
  const [amount, setAmount] = useState('0.001');
  const [currency, setCurrency] = useState<'ETH' | 'SOVR' | 'usdSOVR'>('ETH');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [txHash, setTxHash] = useState('');

  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();

  // Token addresses
  const SOVR_ADDRESS = '0xeadec4b261da230822ddb184ad7a74024384f1e6'; // SOVR token address
  const USD_SOVR_ADDRESS = '0x65e75d0fc656a2e81ef17e9a2a8da58d82390422'; // USDStablecoinSOVR contract address
  const CONTRACT_ADDRESS = '0x0989794a018c76db9244578dc3154e3a5d8154ff'; // VirtualCardBridge contract address
  
  const MIN_AMOUNTS = {
    ETH: '0.0001',     // $0.25 minimum - accessible for emergency use
    SOVR: '1',         // $1 minimum
    usdSOVR: '1'       // $1 minimum - 1:1 USD peg
  };

  const handlePurchase = async () => {
    if (!publicClient) {
      alert('Network client not initialized');
      return;
    }

    const minAmount = MIN_AMOUNTS[currency];
    if (parseFloat(amount) < parseFloat(minAmount)) {
      alert(`Minimum amount is ${minAmount} ${currency}`);
      return;
    }

    try {
      setLoading(true);
      setStatus('Initiating transaction...');
      setTxHash('');

      let hash: `0x${string}`;

      if (currency === 'ETH') {
        // Send ETH transaction
        hash = await writeContractAsync({
          address: CONTRACT_ADDRESS,
          abi: contractABI,
          functionName: 'purchaseCard',
          value: ethers.parseEther(amount),
        });
      } else if (currency === 'SOVR') {
        const sovAmount = ethers.parseUnits(amount, 18);
        
        // Approval logic using publicClient
        const allowance = await publicClient.readContract({
          address: SOVR_ADDRESS,
          abi: [
            {
              name: 'allowance',
              type: 'function',
              stateMutability: 'view',
              inputs: [{ name: 'owner', type: 'address' }, { name: 'spender', type: 'address' }],
              outputs: [{ type: 'uint256' }],
            },
          ],
          functionName: 'allowance',
          args: [account as `0x${string}`, CONTRACT_ADDRESS],
        }) as bigint;

        if (allowance < sovAmount) {
          setStatus('Approving SOVR token allowance...');
          const approveHash = await writeContractAsync({
            address: SOVR_ADDRESS,
            abi: [{
              name: 'approve',
              type: 'function',
              stateMutability: 'nonpayable',
              inputs: [{ name: 'spender', type: 'address' }, { name: 'amount', type: 'uint256' }],
              outputs: [{ type: 'bool' }],
            }],
            functionName: 'approve',
            args: [CONTRACT_ADDRESS, sovAmount],
          });
          await publicClient.waitForTransactionReceipt({ hash: approveHash });
        }

        setStatus('Initiating SOVR payment...');
        hash = await writeContractAsync({
          address: CONTRACT_ADDRESS,
          abi: contractABI,
          functionName: 'purchaseCardWithSovr',
          args: [sovAmount],
        });
      } else { // usdSOVR
        const usdSovAmount = ethers.parseUnits(amount, 18);

        // Approval logic
        const allowance = await publicClient.readContract({
          address: USD_SOVR_ADDRESS,
          abi: [
            {
              name: 'allowance',
              type: 'function',
              stateMutability: 'view',
              inputs: [{ name: 'owner', type: 'address' }, { name: 'spender', type: 'address' }],
              outputs: [{ type: 'uint256' }],
            },
          ],
          functionName: 'allowance',
          args: [account as `0x${string}`, CONTRACT_ADDRESS],
        }) as bigint;

        if (allowance < usdSovAmount) {
          setStatus('Approving usdSOVR token allowance...');
          const approveHash = await writeContractAsync({
            address: USD_SOVR_ADDRESS,
            abi: [{
              name: 'approve',
              type: 'function',
              stateMutability: 'nonpayable',
              inputs: [{ name: 'spender', type: 'address' }, { name: 'amount', type: 'uint256' }],
              outputs: [{ type: 'bool' }],
            }],
            functionName: 'approve',
            args: [CONTRACT_ADDRESS, usdSovAmount],
          });
          await publicClient.waitForTransactionReceipt({ hash: approveHash });
        }

        setStatus('Initiating usdSOVR payment...');
        hash = await writeContractAsync({
          address: USD_SOVR_ADDRESS,
          abi: [{
            name: 'transferWithDescription',
            type: 'function',
            stateMutability: 'nonpayable',
            inputs: [
              { name: 'to', type: 'address' },
              { name: 'amount', type: 'uint256' },
              { name: 'description', type: 'string' }
            ],
            outputs: [{ type: 'bool' }],
          }],
          functionName: 'transferWithDescription',
          args: [CONTRACT_ADDRESS, usdSovAmount, "Virtual Card Purchase"],
        });
      }

      setStatus('Transaction sent, waiting for confirmation...');
      setTxHash(hash);

      const receipt = await publicClient.waitForTransactionReceipt({ hash });

      setStatus('Transaction confirmed, generating virtual card...');

      // Call Edge Function to generate Stripe card
      const payload = {
        walletAddress: account,
        blockchainTxHash: hash,
        amountWei: currency === 'ETH' ? ethers.parseEther(amount).toString() : ethers.parseUnits(amount, 18).toString(),
        currency: currency,
        nonce: 0 // In a real app, we'd extract the nonce from the event if needed
      };
      
      const { data, error } = await supabase.functions.invoke('generate-card', {
        body: payload
      });

      if (error) throw error;

      setStatus('Virtual card generated successfully!');
      onSuccess();

      setTimeout(() => {
        setStatus('');
        setTxHash('');
      }, 3000);
    } catch (error: any) {
      console.error('Purchase error:', error);
      setStatus(`Error: ${error.message || 'Transaction failed'}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6">
      <h2 className="text-2xl font-bold text-white mb-6">Purchase Virtual Card</h2>

      <div className="space-y-4">
        {/* Currency Selection */}
        <div>
          <label className="block text-sm font-medium text-indigo-200 mb-2">
            Payment Currency
          </label>
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => {
                setCurrency('ETH');
                setAmount(MIN_AMOUNTS.ETH);
              }}
              disabled={loading}
              className={`px-4 py-3 rounded-lg border transition-colors disabled:opacity-50 ${
                currency === 'ETH'
                  ? 'bg-indigo-600 border-indigo-500 text-white'
                  : 'bg-white/5 border-white/10 text-indigo-200 hover:bg-white/10'
              }`}
            >
              <div className="text-center">
                <div className="font-semibold">ETH</div>
                <div className="text-xs opacity-75">Ethereum</div>
              </div>
            </button>
            <button
              onClick={() => {
                setCurrency('SOVR');
                setAmount(MIN_AMOUNTS.SOVR);
              }}
              disabled={loading}
              className={`px-4 py-3 rounded-lg border transition-colors disabled:opacity-50 ${
                currency === 'SOVR'
                  ? 'bg-indigo-600 border-indigo-500 text-white'
                  : 'bg-white/5 border-white/10 text-indigo-200 hover:bg-white/10'
              }`}
            >
              <div className="text-center">
                <div className="font-semibold">SOVR</div>
                <div className="text-xs opacity-75">Token</div>
              </div>
            </button>
            <button
              onClick={() => {
                setCurrency('usdSOVR');
                setAmount(MIN_AMOUNTS.usdSOVR);
              }}
              disabled={loading}
              className={`px-4 py-3 rounded-lg border transition-colors disabled:opacity-50 ${
                currency === 'usdSOVR'
                  ? 'bg-indigo-600 border-indigo-500 text-white'
                  : 'bg-white/5 border-white/10 text-indigo-200 hover:bg-white/10'
              }`}
            >
              <div className="text-center">
                <div className="font-semibold">usdSOVR</div>
                <div className="text-xs opacity-75">USD Stable</div>
              </div>
            </button>
          </div>
        </div>

        {/* Amount Input */}
        <div>
          <label className="block text-sm font-medium text-indigo-200 mb-2">
            Amount ({currency})
          </label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            min={MIN_AMOUNTS[currency]}
            step={currency === 'ETH' ? '0.01' : '1'}
            disabled={loading}
            className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:border-indigo-500 disabled:opacity-50"
            placeholder={MIN_AMOUNTS[currency]}
          />
        </div>

        <button
          onClick={handlePurchase}
          disabled={loading || parseFloat(amount) < parseFloat(MIN_AMOUNTS[currency])}
          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? 'Processing...' : `Purchase Card with ${currency}`}
        </button>

        {status && (
          <div className={`p-4 rounded-lg ${
            status.includes('Error') ? 'bg-red-500/20 text-red-200' : 'bg-green-500/20 text-green-200'
          }`}>
            <p className="text-sm">{status}</p>
            {txHash && (
              <a
                href={`https://basescan.org/tx/${txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs underline mt-2 block"
              >
                View on BaseScan
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
