# Coinbase Bridge for Base: Feasibility and Implementation Paths for Converting SOVR to ETH

## Executive Summary

The objective is straightforward: convert holdings on Base (a Coinbase-aligned Ethereum layer 2) from a token referred to as “SOVR” into ETH, while preserving compliance and minimizing cost. At the outset, the most material blocker is identity. Based on public data sources, “SOVR” maps most plausibly to Sovryn’s SOV token on Ethereum mainnet and Rootstock (RSK), with no authoritative evidence of a Base network deployment. If SOVR exists only on other networks, a Base-native conversion is not possible; the legal and technical path must begin with token verification on Base and a liquidity check.

On the “how,” there is no public “Bridge API” from Coinbase that directly converts arbitrary tokens on Base to ETH. Instead, Coinbase’s developer ecosystem offers three building blocks that can be combined to reach the goal: (1) Base network connectivity via Coinbase Node (RPC), (2) onchain bridging UX patterns using OnchainKit to move assets into or out of Base/appchains, and (3) programmatic conversion or trading via Coinbase App APIs, Advanced Trade APIs, or decentralized exchange (DEX) aggregators when central conversion endpoints are unavailable. The appropriate conversion pathway depends on whether SOVR is available on Base, whether it trades on centralized venues, and how large the monthly volume is expected to be.[^15][^16][^9][^11][^1]

On the “so what,” two integration tracks cover the plausible scenarios:
- If SOVR is on Base and tradeable: prefer a DEX aggregator swap (e.g., 1inch or Uniswap) directly on Base to minimize custody, routing complexity, and operational friction; alternatively, use Advanced Trade APIs if centralized listings and internal custody are preferred.[^23][^24][^25][^5][^3]
- If SOVR is not on Base: operational steps shift to bridging. First, verify token existence on Base; if absent, bridge to a network where it exists, then convert; if present but illiquid, bridge to a network with liquidity and complete the conversion.[^16]

Three realities must frame expectations. First, Coinbase’s public fees are dynamic and jurisdiction-sensitive; spreads apply to simple conversions, and stablecoin processing fees exist for USDC (net conversions above $5 million in a 30-day window). A precise “SOVR→ETH” fee cannot be stated without a live quote and venue selection. Second, exchange API and node rate limits require careful throughput planning. Third, compliance is not optional. Coinbase requires know-your-customer (KYC) verification to unlock full functionality, and accounts may be subject to periodic reviews. For $9,000 monthly conversions, KYC will likely be necessary; any higher limits or unusual patterns can trigger additional checks.[^4][^2][^6][^12]

To ensure execution readiness, we recommend a two-phase plan:
- Phase 1 (Foundations & Verification): Confirm the SOVR token contract(s) on Base; verify liquidity and available venues; provision Coinbase Node and App API credentials; set governance policies (allowlists/denylists, value caps).
- Phase 2 (Integration & Go-Live): Implement DEX-first swaps on Base for direct SOVR→ETH or SOVR→USDC→ETH, with fallbacks to bridging if necessary; integrate Advanced Trade APIs for centralized routing when preferred; instrument monitoring and idempotent retries; scale to batch conversions.

Where information is missing (e.g., SOVR’s canonical Base address, exact processing times, and real-time conversion quotes), this report calls out the gaps and prescribes validation steps before implementation.

![User holdings context (1,000,000 SOVR) provided for conversion planning.](user_input_files/image.png)

## Problem Framing & Asset Identity Clarification (“SOVR” on Base)

SOVR must be treated as an unidentified asset until a verifiable contract address on Base is found. The public record shows Sovryn’s SOV token on Ethereum and Rootstock, but not on Base. If the intended asset is a different “SOVR” (e.g., a stablecoin variant, a wrapped token, or a newly issued token), it will not be convertible on Base unless a canonical contract address is identified.

To move forward, the immediate task is asset verification: confirm whether SOVR exists on Base, obtain the contract address, decimals, and symbol, and validate liquidity. If SOVR is absent on Base, onchain conversion to ETH is impossible; the route becomes cross-network (bridge) or offchain (exchange sell). If SOVR exists on Base, the conversion path can proceed natively on Base through DEX aggregation or centralized trading, subject to liquidity.

The table below compiles the publicly discoverable “SOVR”-related assets for clarity, including the absence of a Base listing in available sources. This is not an exhaustive market survey; it is a conservative baseline to frame decisions.

To illustrate the current state of publicly visible references, the following table summarizes key candidates:

| Asset label | Network | Contract address | Token standard | Known liquidity venues | Source |
|---|---|---|---|---|---|
| Sovryn (SOV) | Ethereum | 0xbdab72602e9ad40fc6a6852caf43258113b8f7a5 | ERC-20 (inferred) | DEXes on Ethereum (exact pools unverified) | CoinGecko listing reference[^26] |
| Sovryn (SOV) | Rootstock (RSK) | 0xEfC78FC7D48B64958315949279bA181C2114abbD | ERC-20-like on RSK | RSK-native venues | Sovryn documentation[^27] |
| SOVR (assumed stablecoin) | Base | Not identified | Unknown | Unknown | Information gap (no authoritative source found) |

The absence of a Base contract address for SOVR in public sources means no automated conversion to ETH can be built on Base until that gap is closed. Conversely, if a Base-native SOVR exists, onchain conversion becomes feasible via DEX routes.

### Asset Verification on Base

Verification requires three steps:

- Confirm token existence. Obtain the official contract address for SOVR on Base, verify its symbol/decimals, and confirm on an explorer. Use Coinbase Node (RPC) for Base connectivity, which provides production-grade RPC access without running self-managed infrastructure.[^9]
- Check liquidity. Identify token pairs on Base and on connected networks. Determine whether the path SOVR→ETH is directly available or if an intermediate asset (e.g., USDC) is required.
- Route selection. If SOVR exists on Base with healthy liquidity, prefer a direct DEX swap to minimize custody risk and operational steps. If liquidity is thin or absent, consider bridging to a network where liquidity is robust and performing the conversion there (with fees and slippage trade-offs).

## Coinbase “Bridge”: What Exists and How It Applies

Coinbase does not offer a public “Bridge API” that converts arbitrary tokens on Base into ETH. The Coinbase ecosystem does provide a “Bridge” consumer product inside Coinbase web properties, but it is not positioned as an open API for programmatic token-to-ETH conversion. For developers, the available capabilities are:

- OnchainKit and appchains bridging guidance. OnchainKit’s Bridge component patterns show how to move assets between Base and custom appchains using Viem/Wagmi configurations. These are integration guides and UX flows—not general token conversion APIs.[^16]
- Base network RPC via Coinbase Node. Node provides instant RPC access to Base mainnet and Sepolia testnet and offers a free tier with billing units (BU) model for usage. This is the transport layer for any onchain conversion workflow.[^9][^10][^11]
- Trading and conversion APIs. Coinbase App APIs and Advanced Trade APIs support programmatic trading where assets and venues are supported, but they are centralized exchanges with their own listing constraints and custody requirements.[^19][^5][^3]

To make these distinctions concrete, the following table maps the applicable product families:

| Coinbase product | Purpose | API type | Network scope | Typical use-cases | Relevance to SOVR→ETH |
|---|---|---|---|---|---|
| OnchainKit Bridge component | User-facing bridging UX patterns between Base and appchains | Client-side component integration | Base + custom appchains | Build a bridge page in your app | Useful if SOVR must be bridged across networks before conversion[^16] |
| Coinbase Node | RPC access to Base and Sepolia | JSON-RPC | Base (Mainnet, Sepolia) | Submit transactions, query chain state | Required transport for onchain swaps[^9][^11] |
| Coinbase App APIs | Trade, transfer, track accounts programmatically | REST | Centralized exchange accounts | Programmatic trading and balance tracking | Alternative if SOVR is listed and custody is on Coinbase[^19][^18] |
| Advanced Trade API | Programmatic trading via REST and WebSocket | REST + WebSocket | Centralized exchange accounts | Order book trading, real-time data | Centralized path for conversion if SOVR is listed[^5] |

### OnchainKit Bridge Component

The OnchainKit Bridge component is designed to embed bridging flows into your application, supporting Base and custom appchains. Integrating the Bridge component involves configuring Viem chain definitions, Wagmi connectors (including Coinbase Wallet), and declaring bridgeable tokens with metadata such as addresses, symbols, decimals, and whether the token is a custom gas token. These components can be combined with server-side policy and monitoring controls to provide a robust UX while maintaining governance.[^16]

### Coinbase Node (RPC)

Coinbase Node exposes Base mainnet and Sepolia with a generous free tier (10 million billing units per month) and a pay-as-you-go model beyond that. Rate limits are approximately 7,500 billing units every five seconds (roughly 50 requests per second), with each JSON-RPC call consuming billing units based on computational complexity. Starting January 2026, a payment method is required for the CDP Node API.[^9][^11]

The table below summarizes the Node integration profile:

| Environment | Chain ID | RPC endpoint | Rate limits (BU) | Pricing |
|---|---|---|---|---|
| Base Mainnet | 8453 | Provided via CDP Node | 7,500 BU per 5 seconds; ~50 rps | Free tier: 10M BU/month; $0.50 per additional million BU |
| Base Sepolia (Testnet) | 84532 | Provided via CDP Node | Same model; testing throughput | Same pricing model; test usage typically below free tier[^9][^11] |

## Base Network Integration Requirements and RPC Endpoints

Base is an Ethereum layer 2 with EVM equivalence, enabling standard Ethereum tooling (e.g., ethers.js, viem) and common wallet connectors (MetaMask, Coinbase Wallet). Public RPC endpoints are rate limited and explicitly discouraged for production; developers should use a managed provider like Coinbase Node for reliable throughput, monitoring, and scale.[^7][^9][^10][^11]

Base network configuration values are well known. Base mainnet uses Chain ID 8453 and the native asset symbol ETH, while Base Sepolia testnet uses Chain ID 84532. Block explorers, addresses, and balances can be queried via standard EVM methods once connectivity is established.[^7]

To support environment setup, the following table consolidates the minimal configuration details:

| Network | Chain ID | Currency symbol | RPC endpoint (public) | Notes |
|---|---|---|---|---|
| Base Mainnet | 8453 | ETH | Public endpoints exist but are rate limited | Use Coinbase Node for production |
| Base Sepolia (Testnet) | 84532 | ETH | Public endpoints exist but are rate limited | Use Coinbase Node for testing[^7][^9] |

### Production Readiness

Three themes drive production readiness:

- Avoid public RPC for production. Public endpoints are rate limited and lack service-level assurances. Coinbase Node provides throughput limits and billing transparency required for scale.[^9]
- Implement retries and backoff. Use exponential backoff and idempotency keys for write operations; design queues that respect rate limits.
- Plan for observability. Instrument RPC call success rates, latency, and failure modes. Maintain operational dashboards and alerts that reflect rate-limit windows and billing unit consumption.

## Conversion Pathways: SOVR → ETH on Base

With Base connectivity established, conversion strategy depends on whether SOVR is Base-native and whether it is liquid enough to swap directly. The most practical options are:

- DEX aggregation on Base (preferred when token is on Base and sufficiently liquid).
- Centralized trade via Advanced Trade APIs (when assets are listed and custody is on Coinbase).
- Multi-hop conversions via intermediates (e.g., SOVR→USDC→ETH) when direct liquidity is not available.

A comparative decision lens is helpful before committing to an integration path.

The table below frames trade-offs:

| Path | Availability prerequisites | Pros | Cons | Operational complexity |
|---|---|---|---|---|
| DEX aggregation on Base | SOVR exists on Base; sufficient liquidity | Onchain transparency; no custody; flexible routing | Slippage; pool depth; MEV exposure | Medium (smart contract + RPC) |
| Centralized trade via Advanced Trade | SOVR listed; custody on Coinbase | Order book execution; auditability; support | Listing required; custody trade-off; KYC | Medium (API integration + KYC) |
| Multi-hop DEX (SOVR→USDC→ETH) | SOVR on Base; USDC liquidity | Simplifies routing; deeper USDC pools | Extra fees and slippage; two transactions | Medium-high |
| Bridging then conversion | SOVR absent or illiquid on Base | Access to deeper liquidity venues | Bridging fees/time; added steps | High (UX + monitoring) |

### DEX Aggregation on Base

Aggregators like 1inch and the Uniswap protocol dominate onchain swaps. They provide routing across pools, handle multi-hop paths, and expose quotes and execution endpoints with slippage controls. If SOVR is on Base, a DEX-first approach minimizes custody risk and maximizes flexibility: you retain control of private keys and can validate transactions onchain.[^23][^24][^25]

Integration typically involves:
- Quote acquisition and slippage configuration.
- Transaction construction and signing.
- Submission via RPC and status tracking until confirmation.

When liquidity is fragmented, aggregators can split orders across pools to reduce price impact. For larger trades, consider splitting into smaller chunks over time to reduce slippage exposure.

### Centralized Conversion via Coinbase Advanced Trade

If SOVR is listed on Coinbase centralized markets and you prefer to maintain custody within Coinbase, Advanced Trade APIs provide REST and WebSocket interfaces for programmatic trading. The trade-off is listing dependency, account custody, and KYC obligations. Fees are dynamic and can include spreads for simple conversions on retail interfaces; Advanced Trade interfaces are designed for order book interactions and typically reduce spread complexity compared to simple convert flows.[^5][^3][^4]

## Fees, Rates, and Processing Times

Coinbase’s pricing is dynamic and depends on payment method, order size, market conditions, jurisdiction, and asset. Simple buy/sell/convert orders include a spread that temporarily locks in price during processing; Coinbase may retain any excess spread. Network fees apply to off-platform transfers and are disclosed at the time of transaction. For stablecoins, Coinbase applies a USDC processing fee of 0.10% to any net conversion amount above $5 million within a rolling 30-day period. For decentralized trades, DEX trading fees and slippage apply and should be factored into execution.[^4][^3]

To illustrate the fee landscape relevant to this use case, the following table consolidates Coinbase’s fee components:

| Fee component | Conditions | Rate/threshold | Notes |
|---|---|---|---|
| Spread on simple conversions | Simple buy/sell/convert | Included in quoted price | Locks price temporarily; amount retained by Coinbase can vary[^4] |
| USDC processing fee | Net conversions to USDC > $5M (30-day rolling) | 0.10% | Net conversion volume calculation applies[^4] |
| Network transaction fees | Transfers off Coinbase | Based on network fees | Disclosed at time of transaction[^4] |
| DEX trading fees | Onchain swaps | Variable pool fees | Slippage and gas costs apply[^3] |

The unavoidable limitation is that exact rates for SOVR→ETH cannot be stated without a live quote, venue selection, and jurisdiction. Processing times for onchain swaps are bounded by block time on Base and mempool/sequencer conditions; centralized conversions on Advanced Trade are bounded by order book execution and withdrawal policies.

### What We Can and Cannot Know

- Without a verified SOVR contract on Base and real-time quotes, we cannot provide an exact conversion rate or total cost for SOVR→ETH.
- Gas fees on Base vary with network conditions; always preview before signing transactions.
- Centralized conversion timelines depend on listing status, order book depth, and withdrawal policies.

Information gaps:
- Authoritative SOVR token contract(s) on Base and symbol mapping.
- Live quotes and fee schedules for SOVR→ETH at the time of execution.
- Definitive SOVR support on Advanced Trade and listing status.
- Concrete processing times for the exact conversion path.

These gaps must be closed before a production integration is committed.

## Card Funding Mechanisms and Requirements

If the intent is to fund card spending rather than perform an onchain conversion, the Coinbase Card is a Visa prepaid debit card that allows US customers to spend USD or USDC without immediate tax implications, and to spend other crypto with automatic conversion (a taxable event). The card is issued by Pathward, N.A., Member FDIC, powered by Marqeta, and can be funded via bank accounts and direct deposit. There are zero spending fees; spreads apply when buying/selling crypto to fund the card.[^13]

If the intent is to convert crypto to ETH, card funding is orthogonal to the conversion process. Card balances can be funded with USD or USDC, and crypto spending triggers conversions internally within Coinbase. For onchain ETH acquisition, card funding does not replace swap or trade flows.

## KYC/AML Requirements for $9,000 Monthly Conversions

Coinbase requires KYC verification to comply with anti-money laundering (AML) laws and to unlock full service usage, including trading, staking, and sending/receiving funds. The KYC process collects identity information and may vary by country; a fraud detection engine assesses risk, and accounts are subject to periodic reviews where additional information may be requested. The Individual User Agreement reinforces the obligation to identify users to remain in compliance.[^6][^12]

For a $9,000 monthly conversion pattern, KYC is likely required to trade or convert on centralized venues. Higher volumes or atypical behavior (e.g., large bursts, structured patterns) can trigger enhanced due diligence or operational reviews. The precise thresholds for additional checks are not publicly specified.

To clarify obligations, the table below outlines KYC/AML touchpoints:

| Activity | Documentation | Verification triggers | Notes |
|---|---|---|---|
| Account onboarding | Name, address, DOB, SSN (US), ID document, proof of address | Country-specific KYC; risk scoring | Required to unlock full functionality[^6] |
| Trading and conversions | KYC-complete account | Volume, pattern anomalies | Periodic reviews may request more info[^6] |
| Sending/receiving funds | KYC-complete account | Sanctions screening | Ongoing compliance obligations[^12] |

## Rate Limits and Conversion Constraints

Rate limits must inform system design at two layers: exchange APIs and node RPC. On Coinbase Exchange APIs, public endpoints are rate limited by IP (10 requests per second, bursts up to 15), and private endpoints are rate limited by profile (15 requests per second, bursts up to 30). Some endpoints (e.g., fills) have custom limits. When limits are exceeded, the API returns HTTP 429. The model is a lazy-fill token bucket, requiring client-side backoff and orderly request pacing.[^2]

Coinbase Node applies a billing unit model with roughly 7,500 billing units per five seconds, approximately 50 requests per second. Each JSON-RPC method consumes a specific number of billing units based on computational complexity; an average call might consume around 30 units. Exceeding limits triggers throttling.[^9]

The matrix below consolidates the constraints relevant to this use case:

| Layer | Endpoint family | Limit | Burst | Throttling key | Implication |
|---|---|---|---|---|---|
| Exchange REST (public) | Market data | 10 rps | 15 rps | IP | Cache quotes; avoid polling storms[^2] |
| Exchange REST (private) | Account/trade | 15 rps | 30 rps | Profile ID | Queue order submissions; backoff on 429[^2] |
| Exchange REST (fills) | Fills endpoint | 10 rps | 20 rps | Profile ID | Pace fill queries[^2] |
| Coinbase Node | JSON-RPC | ~50 rps | BU model | Project | Pre-view gas, batch reads, retry writes[^9] |

## Alternatives to Coinbase Bridge

If SOVR is on Base, a DEX-first approach on Base is typically optimal: you preserve custody, minimize dependencies on listing status, and benefit from transparent onchain execution. If SOVR is not on Base or is illiquid, two alternative routes emerge: (1) bridging to a network where SOVR exists and then converting, or (2) offchain exchange sell if centralized listing is available and custody is acceptable.

Aggregators and protocols to consider include:
- 1inch APIs with Base support, providing swap, orderbook, and transaction construction endpoints.
- Uniswap SDK v3 and routing APIs for direct contract interactions and programmatic routing.
- Alternative RPC providers for Base (Quicknode, OnFinality, Chainstack) to diversify connectivity and improve resilience.[^23][^24][^25][^34][^35][^36]

The comparison table below positions these options:

| Option | Networks | Custody model | Fee model | Complexity |
|---|---|---|---|---|
| 1inch API | Multi-chain incl. Base | Self-custody onchain | Pool fees + gas | Medium (API + signing)[^23] |
| Uniswap SDK v3 | EVM chains incl. Base | Self-custody onchain | Pool fees + gas | Medium (contract calls)[^24][^25] |
| Centralized Exchange | Coinbase | Custody on exchange | Dynamic fees/spread | Medium (API + KYC)[^3][^5] |
| Alternative RPC (Quicknode/OnFinality/Chainstack) | Base | N/A (connectivity only) | Subscription | Low-medium (provider integration)[^34][^35][^36] |

### Decision Framework

A practical decision heuristic is:

- Prefer DEX aggregation on Base if SOVR exists on Base and liquidity is sufficient. This path avoids custody trade-offs and listing dependencies.
- Use centralized trading via Advanced Trade when custody on Coinbase is acceptable and SOVR is listed, especially if internal controls, auditability, and support are prioritized.
- Bridge when SOVR is absent or illiquid on Base; complete conversion on a network with depth, then bridge back if necessary.

## Implementation Recommendations & Architecture

Two reference architectures cover the likely scenarios:

- Onchain swap on Base. Use Coinbase Node for RPC connectivity, an aggregator (1inch or Uniswap) to route SOVR→ETH or SOVR→USDC→ETH, and idempotent transaction submission with slippage controls. Implement policy controls at the signing layer to restrict destinations, token allowlists, and value caps.[^9][^23][^24]
- Centralized trade path. If SOVR is listed on Coinbase, integrate Advanced Trade APIs for programmatic orders and balances. Maintain KYC-compliant accounts and apply internal controls on who can initiate conversions and at what limits.[^5][^6]

In both paths, define policy guardrails: allowlists for target tokens, denylists for risky destinations, value caps per transaction and per day, and network restrictions to Base only. CDP Wallets’ policy engine provides a blueprint for enforcing controls at signing time.[^28][^29][^30]

Operational steps:
- Quote and slippage. Retrieve live quotes and configure slippage tolerances aligned with risk appetite.
- Signing and submission. Use idempotency keys for submits; handle 429s with backoff and resume queues.
- Monitoring and retries. Track confirmation status, reorgs, and failures; alert on abnormal latency or revert rates.

### Operational Runbook

- Pre-trade. Validate account KYC status, check rate-limit headroom, and confirm Node BU availability. Retrieve quotes and estimate gas.
- Trade. Submit transactions with controlled slippage; pace submissions to avoid 429s and BU exhaustion; record request IDs for audit.
- Post-trade. Reconcile fills or onchain receipts; update ledgers; generate audit logs; monitor for anomalies (e.g., price drift, delayed confirmations).

Governance checkpoints:
- Policy changes. Require approvals to update allowlists or value caps.
- Token onboarding. Verify SOVR contract details and liquidity before enabling trading.
- Incident response. Define halt conditions: repeated 429s, elevated slippage, or liquidity evaporation.

## Risk, Compliance, and Governance

Three risk categories warrant active management:

- Regulatory risk. Incomplete or lapsed KYC can halt operations. Maintain current documentation and monitor for periodic reviews. Ensure intended use aligns with Coinbase’s user agreement and AML obligations.[^6][^12]
- Technical risk. Rate-limit breaches, RPC failures, or liquidity shortfalls can cause partial executions or stuck transactions. Use backoff, retries, and diversified RPC providers where feasible.[^2][^9]
- Operational risk. Poorly governed policy changes or signing permissions can lead to losses. Enforce programmable policies at the signing layer (allowlists, denylists, value caps, network restrictions) and separate duties for policy updates versus execution.[^28][^29][^30]

## Appendix: Network and Endpoint Quick Reference

The following quick references consolidate Base configuration, Coinbase Node limits, and exchange rate APIs.

| Network | Chain ID | Currency | RPC endpoints | Notes |
|---|---|---|---|---|
| Base Mainnet | 8453 | ETH | Public RPC (rate limited); Coinbase Node recommended | Production should avoid public RPC[^7][^9] |
| Base Sepolia (Testnet) | 84532 | ETH | Public RPC (rate limited); Coinbase Node recommended | Use for integration testing[^7][^9] |

Coinbase Node limits and pricing:

| Metric | Value |
|---|---|
| Free tier | 10M BU/month |
| Rate limit | ~7,500 BU per 5 seconds (~50 rps) |
| Post-free cost | $0.50 per additional million BU |
| Payment method requirement | Starting January 2026[^9] |

Coinbase rate-limit quick reference (Exchange APIs):

| Endpoint class | RPS limit | Burst | Key |
|---|---|---|---|
| Public (market data) | 10 | 15 | IP |
| Private (account/trade) | 15 | 30 | Profile ID |
| Fills | 10 | 20 | Profile ID[^2] |

Exchange rate APIs:

| API | Use-case | Example usage | Notes |
|---|---|---|---|
| Prices API | Buy prices incl. standard fee | Retrieve buy price for a given asset | Excludes bank fees; jurisdiction-sensitive[^21] |
| Exchange Rates API | Current exchange rates | Fetch rates for currency pairs | Default base is USD[^22] |
| Currencies API | List supported currencies | Enumerate fiat and crypto codes | ISO 4217 where possible[^21] |

## References

[^15]: Coinbase Developer Documentation — Coinbase Developer Docs. https://docs.cdp.coinbase.com/
[^16]: Base Appchains Guide — Bridge Assets Using OnchainKit. https://docs.cdp.coinbase.com/base-appchains/guides/bridge-assets
[^9]: Coinbase Node — Overview (Base RPC). https://docs.cdp.coinbase.com/data/node/overview
[^11]: Base Node — Product Page. https://www.coinbase.com/developer-platform/products/base-node
[^1]: Bridge — Onchain App (Swap) — Coinbase. https://www.coinbase.com/web3/dapps/bridge
[^23]: 1inch Developer Portal — APIs. https://portal.1inch.dev/documentation
[^24]: Uniswap SDK v3 — Overview. https://docs.uniswap.org/sdk/v3/overview
[^25]: Uniswap Routing API — GitHub. https://github.com/Uniswap/routing-api
[^5]: Advanced Trade API — Overview. https://docs.cdp.coinbase.com/coinbase-app/advanced-trade-apis/overview
[^3]: CDP Pricing — Trade API fees. https://www.coinbase.com/developer-platform/pricing
[^4]: Coinbase Pricing and Fees Disclosures. https://help.coinbase.com/en/coinbase/trading-and-funding/pricing-and-fees/fees
[^2]: Exchange REST API Rate Limits — Coinbase Developer Documentation. https://docs.cdp.coinbase.com/exchange/rest-api/rate-limits
[^6]: Know-your-customer (KYC) Verification — Coinbase Blog. https://www.coinbase.com/en-gb/blog/know-your-customer-kyc-verification
[^12]: Individual User Agreement — Coinbase (United States). https://www.coinbase.com/legal/user_agreement/united_states
[^26]: Sovryn (SOV) — CoinGecko Listing. https://www.coingecko.com/en/coins/sovryn
[^27]: Sovryn — Mainnet Contract Addresses. https://wiki.sovryn.com/en/technical-documents/mainnet-contract-addresses
[^7]: Base Docs — Connecting to Base. https://docs.base.org/base-chain/quickstart/connecting-to-base
[^10]: Base Docs — Node Providers. https://docs.base.org/base-chain/tools/node-providers
[^19]: Welcome to Coinbase App APIs. https://docs.cdp.coinbase.com/coinbase-app/introduction/welcome
[^18]: Welcome to Exchange APIs — Coinbase Developer Documentation. https://docs.cdp.coinbase.com/exchange/introduction/welcome
[^21]: Data API — Prices (Coinbase Business). https://docs.cdp.coinbase.com/coinbase-business/track-apis/prices
[^22]: Data API — Exchange Rates (Coinbase App). https://docs.cdp.coinbase.com/coinbase-app/track-apis/exchange-rates
[^34]: Quicknode — Top 10 Base RPC Providers. https://www.quicknode.com/builders-guide/best/top-10-base-rpc-providers
[^35]: OnFinality — Base Network. https://onfinality.io/en/networks/base
[^36]: Chainstack — How to Get Base Public RPC Endpoint. https://chainstack.com/how-to-get-base-public-rpc-endpoint/
[^28]: Server Wallets v2 — Accounts. https://docs.cdp.coinbase.com/server-wallets/v2/introduction/accounts
[^29]: Server Wallets v2 — Policies Overview. https://docs.cdp.coinbase.com/server-wallets/v2/using-the-wallet-api/policies/overview
[^30]: CDP Wallet Policies — Policy Engine (Launch). https://www.coinbase.com/developer-platform/discover/launches/policy-engine

---

### Information Gaps Acknowledged

- No authoritative SOVR token contract address on Base was found in publicly available sources.
- No definitive “Coinbase Bridge API” converting arbitrary Base tokens to ETH exists in public documentation.
- Exact conversion rate, total fees, and processing time for SOVR→ETH depend on live quotes and the selected venue.
- Whether SOVR is supported on Coinbase Advanced Trade and/or listed on centralized markets is unclear from public docs.
- Precise monthly thresholds triggering enhanced due diligence above $9,000 are not published.
- Concrete minimum/maximum SOVR conversion constraints, if SOVR is a custom token, are unknown.

These gaps must be resolved during Phase 1 discovery before integration and go-live.