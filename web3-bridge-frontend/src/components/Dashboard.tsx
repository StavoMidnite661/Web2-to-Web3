interface DashboardProps {
  data: any;
  account: string;
}

export function Dashboard({ data, account }: DashboardProps) {
  if (!data) {
    return (
      <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-white/20 rounded w-1/4"></div>
          <div className="h-32 bg-white/20 rounded"></div>
          <div className="h-32 bg-white/20 rounded"></div>
        </div>
      </div>
    );
  }

  const transactions = Array.isArray(data.transactions) ? data.transactions : [];
  const cards = Array.isArray(data.cards) ? data.cards : [];
  const events = Array.isArray(data.events) ? data.events : [];
  const stats = data.stats || {};

  return (
    <div className="space-y-6">
      {/* Statistics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white/10 backdrop-blur-lg rounded-xl p-4">
          <p className="text-indigo-200 text-sm">Total Transactions</p>
          <p className="text-3xl font-bold text-white mt-2">{stats.totalTransactions || 0}</p>
        </div>
        <div className="bg-white/10 backdrop-blur-lg rounded-xl p-4">
          <p className="text-indigo-200 text-sm">Cards Generated</p>
          <p className="text-3xl font-bold text-white mt-2">{stats.totalCardsGenerated || 0}</p>
        </div>
        <div className="bg-white/10 backdrop-blur-lg rounded-xl p-4">
          <p className="text-indigo-200 text-sm">Total Amount</p>
          <p className="text-3xl font-bold text-white mt-2">${stats.totalAmountUsd?.toFixed(2) || '0.00'}</p>
        </div>
        <div className="bg-white/10 backdrop-blur-lg rounded-xl p-4">
          <p className="text-indigo-200 text-sm">Success Rate</p>
          <p className="text-3xl font-bold text-white mt-2">{stats.successRate || 0}%</p>
        </div>
      </div>

      {/* Virtual Cards */}
      <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6">
        <h2 className="text-2xl font-bold text-white mb-4">Virtual Cards</h2>
        {cards.length === 0 ? (
          <p className="text-indigo-200 text-center py-8">No virtual cards yet. Purchase your first card to get started!</p>
        ) : (
          <div className="space-y-4">
            {cards.map((card: any) => (
              <div key={card.id} className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl p-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <p className="text-indigo-200 text-sm">Virtual Card</p>
                    <p className="text-white font-mono text-lg mt-1">
                      **** **** **** {card.stripe_card_id.slice(-4)}
                    </p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    card.status === 'active' ? 'bg-green-500/30 text-green-200' : 'bg-gray-500/30 text-gray-200'
                  }`}>
                    {card.status}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <div>
                    <p className="text-indigo-200">Spending Limit</p>
                    <p className="text-white font-semibold">${card.amount_usd}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-indigo-200">Created</p>
                    <p className="text-white font-semibold">
                      {new Date(card.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Transactions */}
      <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6">
        <h2 className="text-2xl font-bold text-white mb-4">Transaction History</h2>
        {transactions.length === 0 ? (
          <p className="text-indigo-200 text-center py-8">No transactions yet</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="text-left text-indigo-200 text-sm font-medium py-3">TX Hash</th>
                  <th className="text-right text-indigo-200 text-sm font-medium py-3">Amount</th>
                  <th className="text-right text-indigo-200 text-sm font-medium py-3">Status</th>
                  <th className="text-right text-indigo-200 text-sm font-medium py-3">Date</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx: any) => (
                  <tr key={tx.id} className="border-b border-white/5">
                    <td className="py-3">
                      <a
                        href={`https://basescan.org/tx/${tx.blockchain_tx_hash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-indigo-300 hover:text-indigo-200 font-mono text-sm"
                      >
                        {tx.blockchain_tx_hash.slice(0, 10)}...
                      </a>
                    </td>
                    <td className="text-right text-white">${tx.amount_usd}</td>
                    <td className="text-right">
                      <span className={`px-2 py-1 rounded-full text-xs ${
                        tx.status === 'completed' ? 'bg-green-500/30 text-green-200' :
                        tx.status === 'processing' ? 'bg-yellow-500/30 text-yellow-200' :
                        'bg-red-500/30 text-red-200'
                      }`}>
                        {tx.status}
                      </span>
                    </td>
                    <td className="text-right text-white text-sm">
                      {new Date(tx.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Events Timeline */}
      <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6">
        <h2 className="text-2xl font-bold text-white mb-4">Event Timeline</h2>
        {events.length === 0 ? (
          <p className="text-indigo-200 text-center py-8">No events yet</p>
        ) : (
          <div className="space-y-3">
            {events.slice(0, 10).map((event: any) => (
              <div key={event.id} className="flex items-start gap-3 bg-white/5 rounded-lg p-3">
                <div className={`w-2 h-2 rounded-full mt-2 ${
                  event.status === 'success' ? 'bg-green-500' :
                  event.status === 'processing' ? 'bg-yellow-500' :
                  'bg-red-500'
                }`}></div>
                <div className="flex-1">
                  <p className="text-white text-sm font-medium">{event.event_type}</p>
                  <p className="text-indigo-200 text-xs mt-1">
                    {new Date(event.created_at).toLocaleString()}
                  </p>
                  {event.error_message && (
                    <p className="text-red-300 text-xs mt-1">{event.error_message}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
