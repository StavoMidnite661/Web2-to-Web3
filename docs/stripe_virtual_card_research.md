# Stripe Virtual Card APIs: Capabilities, Integration Patterns, Controls, Webhooks, Security, Compliance, and Pricing

## Executive Summary

Stripe Issuing enables businesses to create and manage virtual cards programmatically, apply granular spending controls, and make real-time authorization decisions via webhooks. This report is a technical research and implementation guide for engineering leaders, backend developers, platform product managers, and compliance and security teams building virtual card programs on Stripe. It synthesizes capabilities across card lifecycle management, spending controls, webhook-driven authorization, security and PCI considerations, Connect-based platform architectures, and pricing. The intended use is twofold: to design robust integrations and to reduce operational and compliance risk.

Four architectural patterns recur across successful implementations. First, direct issuance where a single business主体 issues cards to its own cardholders. Second, platform issuance with Stripe Connect, where the platform creates and manages cards on behalf of connected accounts that hold the program liability and funding. Third, secure card detail display using Issuing Elements, which renders PAN, CVC, expiry, and PIN in Stripe-hosted iframes backed by short-lived Ephemeral Keys. Fourth, a webhook-first design for real-time authorizations and asynchronous lifecycle events, with strong signature verification and idempotent processing.

Top actionable takeaways for engineering and compliance are straightforward. Use the Create a Card API with status=active to issue usable virtual cards immediately. Express spending controls as allowed or blocked categories, merchant country allow or block lists, and spending_limits per authorization or per interval; by default, Stripe applies a per-authorization cap and a daily cap if no limits are configured, and the most restrictive rule wins when limits overlap. Configure a synchronous webhook to respond to issuing_authorization.request within two seconds to approve or decline, optionally controlling the hold amount when the network indicates the amount is controllable. Minimize PCI scope by displaying sensitive card data via Issuing Elements or the Dashboard rather than retrieving PAN/CVC via API; if you must retrieve full data, use explicit API expansion in live mode and store it encrypted. Finally, test end-to-end in Stripe’s sandbox using test top-ups or funding instructions and simulate authorizations and capture behaviors before going live.[^1][^2][^3][^4]

## Methodology and Source Scope

This research relies primarily on Stripe’s official documentation and API references for Issuing, complemented by Stripe’s pricing, integration security guidance, and webhook materials. Where platform distribution is in scope, Stripe Connect documentation for Issuing is included. The baseline for currency and feature descriptions is the set of sources current as of October 31, 2025.

Verification involved cross-referencing multiple Stripe documents to triangulate lifecycle semantics, control application, webhook behaviors, and security/PCI guidance. Limitations include private preview features (for example, Merchant ID controls), regional variations (for example, wallet approvals), and potential pricing changes that must be validated at implementation time. Information gaps to monitor are listed explicitly later in the report.[^1][^2][^3][^4]

## Issuing Virtual Cards: Concepts and Capabilities

Stripe Issuing supports fully virtual cards that are generated instantly upon creation and are ready for online transactions. Virtual cards integrate with major digital wallets, and Stripe offers three secure pathways for card detail access: the Dashboard, Issuing Elements, and the API. Program capabilities include managing the card lifecycle (create, activate, block, reactivate), applying spending controls, handling real-time authorizations, monitoring transactions, and supporting dispute workflows. For platforms, Issuing pairs with Stripe Connect to issue cards on behalf of connected accounts with distinct funding and liability.[^1][^8][^10]

To illustrate core capabilities and constraints, the following table summarizes lifecycle states, actions, and operational notes.

### Table 1. Virtual Card Lifecycle States and Allowed Transitions

| State     | Description                                                                 | Typical Trigger                                           | Allowed Actions                                     | Operational Notes                                                                                 |
|-----------|------------------------------------------------------------------------------|-----------------------------------------------------------|-----------------------------------------------------|---------------------------------------------------------------------------------------------------|
| inactive  | Card exists but authorizations are blocked                                   | Default on creation unless status=active; past-due requirements | Activate via API or Dashboard                       | Activation can be blocked if associated cardholder has past-due requirements                     |
| active    | Card is usable for authorizations                                            | status set to active on creation or later via update      | Block, update controls, view details                | Cards are immediately usable after activation                                                     |
| blocked   | Card is deactivated; authorizations are declined                             | Security event, compliance action, programmatic block     | Reactivate via API or Dashboard                     | Reactivation is permitted; monitor reasons and approvals                                          |

Activation constraints typically relate to cardholder requirements. Cards cannot be activated if the cardholder has unmet identity or terms acceptance requirements, and in Company programs, tax ID and corporate details must be valid. The operational implication is to gate activation on the server side by checking cardholder requirements before attempting to set status=active.[^8]

A cross-walk of detail access methods clarifies PCI scope and security posture.

### Table 2. Card Detail Access Methods vs. PCI Scope and Security Posture

| Method              | What You See                                     | PCI Scope                                | Security Posture and Use Case                                                                                 |
|---------------------|---------------------------------------------------|-------------------------------------------|---------------------------------------------------------------------------------------------------------------|
| Dashboard           | Full card details in Stripe-hosted UI             | Minimal (Stripe hosts the data)           | Recommended for ad hoc operations and support workflows                                                      |
| Issuing Elements    | PAN, CVC, expiry, PIN rendered in Stripe iframes | Minimal (Stripe hosts iframes; ephemeral keys) | Recommended for production web UIs; sensitive fields never touch your servers; requires server-side Ephemeral Keys |
| API retrieval       | Programmatic access to card attributes            | Higher (your servers handle response)     | Use sparingly; full PAN/CVC available only in live mode via explicit expansion; encrypt and restrict access   |

Issuing Elements should be the default choice for cardholder-facing experiences to keep sensitive data off your infrastructure and minimize PCI obligations. Where the API is necessary, ensure strong encryption at rest and strict access controls, and prefer tokenization and vaulting strategies that align with your compliance program.[^1][^6][^5]

### Card Detail Display Options

Issuing Elements render sensitive card data in Stripe-hosted iframes and never pass those fields through your servers. The integration uses Ephemeral Keys with a short validity window (15 minutes) and requires your backend to authenticate the user and authorize issuance of the key before returning it to the client. In practice, you create a nonce client-side, send it to your backend, exchange it for an Ephemeral Key using the Stripe API with a secret key, and pass the resulting secret to the browser element. The elements can render the card number (for virtual cards), CVC, expiry, and PIN, with styling options and standard element lifecycle methods such as mount, update, unmount, and destroy. PIN display requires two-factor authentication on the viewing user’s session to prevent casual exposure.[^6]

### Digital Wallets Integration

Stripe Issuing supports adding virtual cards to Apple Pay, Google Pay, and Samsung Pay. Two provisioning methods are available. Manual provisioning requires the cardholder to enter card details in the wallet app; Stripe sends a one-time verification code to the cardholder’s email or phone, and provisioning fails if neither is present. Push provisioning enables an “add to wallet” flow inside your app. In the US, manual provisioning must be completed before enabling push provisioning. In EU/UK, wallet integrations require approvals from Stripe and sometimes Apple; eligibility and approval status are visible in the Stripe dashboard. Network tokens are provisioned when a card is added to a wallet, improving authorization rates and security.[^7][^6]

Apple Pay push provisioning requires entitlement access, iOS SDK integration, and eligibility checks. You must validate that the card is eligible, confirm the secure element capability for the primary account identifier, and then present the add pass flow. Your backend creates the Ephemeral Key using the SDK-required API version header, and your app implements the provisioning delegate methods. Samsung Pay push provisioning is not supported via Stripe SDKs in the documented sample.[^7]

## API Reference: Card and Cardholder Management

Stripe’s API surface for Issuing follows consistent authentication and error semantics. Requests use Basic Authentication with a Stripe secret key and must be made over HTTPS. HTTP status codes signal success and failure types, and the API provides structured error objects with type, code, message, and param fields. Idempotency keys prevent duplicate writes across retries.[^15][^2][^5]

Cardholders must be created first. They can represent individuals or companies and require billing addresses; digital wallets require contact information such as email and phone. Company cardholders require a legal name and tax ID. Cards are then created with the Create a Card endpoint, specifying type=virtual, currency, and the cardholder ID; you may activate on creation by setting status=active. You can update cards later to change status or controls. In Connect contexts, include the Stripe-Account header with the connected account ID to act on behalf of that account.[^2][^16][^17][^8]

To make the parameters concrete, Table 3 summarizes the key fields for card creation.

### Table 3. Create a Card Parameters (Selected)

| Name                   | Type      | Required | Description                                                                                           |
|------------------------|-----------|----------|-------------------------------------------------------------------------------------------------------|
| type                   | enum      | Yes      | Card type: physical or virtual                                                                        |
| currency               | string    | Yes      | Three-letter currency code                                                                            |
| cardholder             | string    | Yes      | Cardholder object ID                                                                                  |
| status                 | enum      | No       | active or inactive; defaults to inactive                                                              |
| exp_month              | integer   | No       | Expiration month (1–12) if setting a custom expiry                                                    |
| exp_year               | integer   | No       | Expiration year (four-digit) if setting a custom expiry                                               |
| metadata               | object    | No       | Key-value pairs for custom attributes                                                                 |
| spending_controls      | object    | No       | Controls object with allowed/blocked categories, merchant countries, and spending_limits              |
| shipping               | object    | No       | Shipping details (typically for physical cards)                                                       |
| personalization_design | string    | No       | Design identifier (varies by program)                                                                 |
| pin                    | object    | No       | PIN settings (varies by program)                                                                      |
| replacement_for        | string    | No       | ID of card being replaced                                                                             |
| replacement_reason     | enum      | No       | Reason for replacement (lost, stolen, damaged, etc.)                                                  |
| second_line            | string    | No       | Optional second line text on physical cards                                                           |

Error handling follows standard HTTP semantics. Table 4 maps common status codes to error types and developer guidance.

### Table 4. HTTP Status Codes and Error Types with Recommended Handling

| HTTP Code | Error Type                 | Typical Cause                                        | Recommended Handling                                                                 |
|-----------|----------------------------|------------------------------------------------------|---------------------------------------------------------------------------------------|
| 200       | —                          | Success                                              | Proceed                                                                               |
| 400       | invalid_request_error      | Missing or invalid parameters                        | Validate inputs; correct and retry                                                    |
| 401       | api_error or auth error    | Missing or invalid API key                           | Check credentials; rotate keys                                                        |
| 402       | card_error                 | Card-level issue (e.g., cannot charge)               | Surface user-friendly message; consider controls or card status changes               |
| 403       | invalid_request_error      | Insufficient permissions                             | Verify API key permissions; check Connect header                                      |
| 404       | invalid_request_error      | Resource not found                                   | Verify IDs; handle race conditions                                                    |
| 409       | idempotency_error          | Conflicting request due to idempotency key reuse     | Review idempotency usage; align parameters                                            |
| 424       | api_error                  | Dependency failure                                   | Retry with backoff; inspect upstream dependencies                                     |
| 429       | invalid_request_error      | Rate limit exceeded                                  | Exponential backoff; queue requests                                                   |
| 5xx       | api_error                  | Stripe-side failure                                  | Retry with backoff; monitor for sustained errors                                      |

Idempotency keys should be used for create and update calls to protect against duplicate operations under retry. On 5xx errors, implement exponential backoff and circuit-breaking to prevent cascading failures.[^2][^15]

### Card Lifecycle Activation and Reactivation

Activation occurs when you set status=active at creation or later via update. If a card is blocked due to a security event or compliance action, you can reactivate by setting status=active again after resolving the root cause. Activation may be blocked if the cardholder has past-due requirements; your integration should check cardholder requirements before activating cards and surface remediation steps to operators.[^8]

### Platform Issuing with Connect

Platforms issuing cards for third parties use Stripe Connect. Create Custom connected accounts and request card_issuing and transfers capabilities. The platform acts as the controller: fees payer, loss liability, and requirement collection are set to application. Identity verification requires company information (legal name, address, tax ID, MCC, business type) and representative/beneficial owner details (legal name, DOB, residential address, email, title, and US tax ID or SSN). If identity verification fails, the capability remains inactive; after extended inactivity, Issuing may be disabled. Platforms manage cards and cardholders on behalf of connected accounts, and funding for card transactions is held in a dedicated Issuing balance, separate from the main account balance. Webhooks should be configured to listen for capability and requirement changes.[^11][^12][^13]

## Spending Limits and Controls

Stripe Issuing spending controls let you govern where and how much cardholders can spend. You can explicitly allow or block merchant categories, allow or block merchant countries, and impose amount-based spending_limits per authorization or per interval. Controls run before real-time authorization decisions and can pre-decline transactions. If overlapping limits exist across card and cardholder levels, the most restrictive rule applies. Spending limits are best-effort; additional amounts (for example, tips and fees) may post later and exceed configured limits. Merchant ID controls are currently in private preview, and availability should be confirmed with Stripe.[^3]

Controls can be set on creation or updated later. The scope of spending limits is important: a card’s limits apply to replacement cards, and a cardholder’s limits apply across all of their cards. All date-based intervals reset at midnight UTC. Stripe applies a default per-authorization cap and, if no spending_limits are set, a default daily cap per card; the default daily cap can be disabled by contacting support.[^3]

Table 5 summarizes control parameters and their effects.

### Table 5. Spending Controls Parameters Matrix

| Parameter                 | Type      | Effect                                                                                           | Example                                     |
|---------------------------|-----------|--------------------------------------------------------------------------------------------------|---------------------------------------------|
| allowed_categories        | array     | Only these merchant categories are allowed; all others blocked                                   | ["groceries", "gas_stations"]               |
| blocked_categories        | array     | These merchant categories are blocked; all others allowed                                        | ["gambling"]                                |
| allowed_merchant_countries| array     | Only merchants in these countries are allowed                                                    | ["US", "CA"]                                |
| blocked_merchant_countries| array     | Merchants in these countries are blocked                                                         | ["RU"]                                      |
| spending_limits           | array     | Amount caps per interval; optional categories; amounts in smallest currency unit                 | [{"amount":5000,"interval":"day"}]          |

Table 6 clarifies default limits and aggregation timing.

### Table 6. Default Limits and Aggregation Timing

| Default Limit                         | Amount      | Interval      | Notes                                                                                           |
|---------------------------------------|-------------|---------------|-------------------------------------------------------------------------------------------------|
| Per-authorization cap                 | 10,000      | per auth      | Unconfigurable network-level cap                                                                |
| Daily card default (if no limits set) | 500         | day           | Can be disabled by contacting support; amounts in smallest currency unit                        |
| Aggregation delay                     | up to ~30s  | best-effort   | Spend may be reflected after a short delay; authorizations can precede posted transactions     |

Controls should be modeled as policy documents and encoded as structured data in spending_controls at the card and cardholder levels. Your webhook handlers and reconciliation logic should treat aggregation delays as normal and ensure that capture flows align with business rules.[^3]

## Webhook Architecture and Event Handling

Stripe webhooks deliver asynchronous events that drive state changes and operational workflows. General best practices apply: verify signatures using the raw request body and the Stripe-Signature header, enforce timestamp tolerance to prevent replay, serve endpoints over HTTPS with TLS 1.2+, listen only to required event types to reduce load, return a 2xx response quickly, and process work asynchronously via a queue. Stripe retries failed deliveries in live mode for up to three days and in sandbox several times over a few hours; manual retries are available via Dashboard and CLI. Ordering is not guaranteed; handlers should be idempotent and fetch current state from the API when needed.[^4]

For Issuing, two event categories matter most. Asynchronous events such as issuing_authorization.created, issuing_card.created, and verification events signal lifecycle changes. Real-time authorization requests use the issuing_authorization.request synchronous webhook, which expects an immediate decision in the response body. Insufficient funding causes automatic declines and does not trigger the synchronous request.[^10][^14][^9]

### Synchronous Authorization Decisioning

The synchronous authorization webhook is the primary control point for approval or decline. Stripe calls your endpoint with issuing_authorization.request; you must respond within two seconds. The recommended method is to reply directly to the webhook with a JSON body that sets approved (boolean), optionally amount (when the network indicates the amount is controllable), metadata, and fraud challenges. If your endpoint does not respond in time, Stripe applies configured timeout rules. Autopilot features can define fallback policies for system outages or unresponsiveness and may require dedicated BINs and support configuration.[^9]

Table 7 lists the request and response fields that matter most for correct decisioning.

### Table 7. Real-Time Authorization: Request and Response Fields

| Field                               | Direction | Type     | Purpose                                                                                              |
|-------------------------------------|----------:|----------|------------------------------------------------------------------------------------------------------|
| id                                  | request   | string   | Authorization identifier; use to correlate and log                                                   |
| pending_request.amount              | request   | integer  | Requested amount; use to decide approval and optional control                                        |
| pending_request.is_amount_controllable| request   | boolean  | If true, you may set amount in response                                                              |
| approved                            | response  | boolean  | Required; true to approve, false to decline                                                          |
| amount                              | response  | integer  | Optional; set to control the hold amount when controllable                                           |
| metadata                            | response  | object   | Optional; structured info for audit and downstream workflows                                         |
| send_fraud_challenges               | response  | array    | Optional; trigger challenges (for example, sms) when declining                                       |
| request_history.reason              | event     | string   | In created event, may indicate network_fallback if dedicated BINs are involved                       |

Insufficient funds are a common source of confusion. When the Issuing balance lacks sufficient funds, Stripe denies the authorization automatically and does not send the synchronous request to your webhook. Your handler should treat any absence of issuing_authorization.request for a transaction as a potential funds issue and alert operators or reconcile against the balance. Testing guidance for local development includes the Stripe CLI to listen and trigger events.[^9][^10][^14][^4]

## Security Requirements and Best Practices

Stripe’s integration security guidance emphasizes shared responsibility for PCI compliance, minimizing scope via hosted or iframe-based data collection, and enforcing TLS 1.2+ across all endpoints. Your public webhook endpoints must use HTTPS with valid certificates; mixed content must be avoided on pages that load Stripe resources. Content Security Policy (CSP) directives should whitelist Stripe domains for frame, script, and connect sources. Webhook security requires signature verification, source IP checks, and periodic secret rotation. Key management should follow Stripe’s best practices: protect secret keys, restrict access, and rotate regularly.[^5][^4]

Card data handling warrants particular attention. Issuing Elements and the Dashboard are the preferred paths for displaying sensitive fields because they keep data off your servers. If you retrieve full PAN/CVC via API, do so only in live mode and with explicit expansion; treat the data as highly sensitive, encrypt at rest, enforce role-based access, and consider time-bounded access and audit logs. Ephemeral Keys used with Elements expire after 15 minutes and must be created server-side after authenticating the requestor’s right to view the card.[^1][^6][^5]

Table 8 maps security controls to enforcement layers.

### Table 8. Security Controls Matrix

| Control Area                     | Enforced At                      | Required Practice                                                                                   |
|----------------------------------|----------------------------------|------------------------------------------------------------------------------------------------------|
| TLS/HTTPS                        | Server and CDN                   | TLS 1.2+; valid CA certificate; avoid mixed content                                                  |
| Webhook signature verification   | Backend handler                  | Verify Stripe-Signature with raw body and endpoint secret; enforce timestamp tolerance               |
| CSP directives                   | Browser                          | Whitelist Stripe domains for frame, script, and connect sources                                       |
| Key management                   | Backend and secrets store        | Protect secret keys; restrict access; rotate periodically                                             |
| Card data display                | Frontend via Elements            | Render PAN/CVC/expiry/PIN in Stripe-hosted iframes; never touch your servers                         |
| API retrieval of PAN/CVC         | Backend                          | Use explicit expansion in live mode; encrypt at rest; strict RBAC; time-bound access                 |
| Ephemeral Keys                   | Backend and client               | Create server-side after auth; 15-minute validity; refresh during long sessions                      |
| PIN display                      | Frontend with 2FA                | Require two-factor authentication for PIN viewing                                                     |

These measures reduce risk and simplify compliance. They also align with operational guardrails that prevent accidental exposure during routine support and development workflows.[^5][^6][^4]

## Compliance Considerations (PCI DSS) for Virtual Cards

PCI DSS (Payment Card Industry Data Security Standard) applies to organizations that store, process, or transmit cardholder data or sensitive authentication data. Stripe is a PCI Level 1 Service Provider and provides features to reduce merchants’ PCI burden, but businesses remain responsible for annual attestation and for accepting payments in a compliant manner. Stripe offers guidance and tooling (for example, its PCI wizard) to map integration methods to Self-Assessment Questionnaires (SAQs). For Issuing virtual cards, however, official documentation focuses primarily on payment acceptance; PCI guidance specific to card issuance programs is less explicit and may require consultation with a Qualified Security Assessor (QSA) depending on scope and role.[^18][^5]

Using Issuing Elements to display sensitive card data keeps data out of your infrastructure and minimizes scope. If you export card data from the Dashboard or retrieve full PAN/CVC via API, you must implement encryption, access controls, and logging consistent with PCI expectations. Your compliance obligations vary by business role (for example, merchant of record, service provider) and transaction volume; Stripe’s documentation for acceptance integrations covers SAQ types such as SAQ A (hosted inputs via iframes), SAQ A-EP (merchant-hosted forms with Stripe.js), SAQ C (Terminal), and SAQ D (direct API). Entities building Issuing programs should treat the issuance and display of card data as in-scope activities and engage a QSA if their role extends beyond low-risk integrations.[^18][^6][^1]

Table 9 links common implementation patterns to expected PCI scope and recommended SAQ types.

### Table 9. PCI DSS Obligations by Implementation Pattern

| Pattern                                    | PCI Scope Touched                      | Recommended SAQ Type (Illustrative)          | Notes                                                                                         |
|--------------------------------------------|----------------------------------------|----------------------------------------------|-----------------------------------------------------------------------------------------------|
| Issuing Elements for card display           | Minimal (Stripe-hosted iframes)        | SAQ A                                        | Sensitive fields never touch your servers                                                     |
| Dashboard-only operations                   | Minimal                                | SAQ A                                        | Stripe hosts all sensitive presentation                                                      |
| API retrieval of PAN/CVC                    | Higher                                 | SAQ D                                        | Encrypt at rest; restrict access; audit logs; consider migrating to Elements                  |
| Merchant-hosted forms with Stripe.js        | Moderate                               | SAQ A-EP                                     | Card data collected on your site but transmitted directly to Stripe                           |
| Terminal (in-person)                        | Moderate                               | SAQ C                                        | Stripe manages card input hardware                                                            |
| Direct API card data handling               | Highest                                | SAQ D                                        | Avoid if possible; migrate to client-side tokenization/hosted components                      |

Because official, granular PCI guidance specific to Issuing programs is limited, teams should document their data flows and confirm obligations with a QSA where needed.[^18][^5][^6]

## Implementation Patterns and Examples

Direct issuance suits organizations that issue cards to their own users or employees. The server creates a cardholder, issues a virtual card with status=active, attaches spending_controls, and uses Issuing Elements to present details to the cardholder. A webhook-first design processes issuing_card.created and other lifecycle events, and the synchronous authorization handler approves or declines transactions with real-time policy evaluation.[^8][^2][^6][^9]

Platform issuance with Connect suits marketplaces and platforms that must issue cards for many third-party entities. The platform creates Custom accounts, collects verification data, enables card_issuing and transfers capabilities, and acts as controller for fees and losses. Cards and cardholders are created with the Stripe-Account header, and funding is maintained in a dedicated Issuing balance. Connect webhooks handle capability changes and verification status. This pattern enables programmatic distribution and individualized program control without giving connected accounts direct dashboard access.[^11][^12][^13]

Digital wallet flows begin with manual provisioning and evolve to push provisioning where supported. Apple’s requirements and eligibility checks must be integrated to avoid App Review rejections, and backend Ephemeral Keys must specify the SDK-required API version. Eligibility flags on the issued card and secure element checks guide when to show add-to-wallet UI. In the EU/UK, approvals from Stripe and Apple may be required and should be planned into the go-live timeline.[^7]

Testing patterns rely on Stripe’s sandbox. You can create virtual cards and simulate purchases by forcing authorizations or transactions from the dashboard. In the US, pull funding via top-ups allows you to add test funds to the Issuing balance; in the UK/euro area, push funding via funding instructions provides test funds. Real-time authorizations can be tested by listening to and triggering issuing_authorization.request events locally with the Stripe CLI. Capture flows can be simulated with partial, over, and multiple captures to verify accounting and reconciliation logic.[^19][^14][^9]

## Pricing and Cost Considerations

Stripe’s pricing for Issuing includes card creation fees, dispute fees, and international transaction costs. Virtual cards cost a flat fee per card issued; physical cards have a higher fee, and custom physical cards may incur additional costs. Disputes carry a per-dispute fee. Cross-border transactions and currency conversion add percentage-based fees. Table 10 summarizes the headline numbers; you should confirm exact pricing in the Stripe Dashboard at the time of implementation and contract signature.[^20]

### Table 10. Stripe Issuing Pricing Summary

| Item                                 | Fee                         | Notes                                                                                 |
|--------------------------------------|-----------------------------|---------------------------------------------------------------------------------------|
| Virtual card creation                | $0.10 per card              | Region-specific variants apply                                                        |
| Standard physical card creation      | $3.50 per card              | Shipping rates not included; custom cards may cost more                               |
| Disputes                             | $15.00 per dispute          | Exclusions apply; Connect platforms may not pass fee to connected accounts            |
| Cross-border transactions            | 1% + $0.30                  | Applies when merchant or issuer is in different countries                             |
| Currency conversion (if required)    | +1%                         | Additional fee when currency conversion occurs                                        |

Cost modeling for programs should incorporate issuance volume, expected dispute rates, international usage, and wallet provisioning approvals where applicable. Pricing updates occur periodically, and regional variations may apply; treat this as a planning parameter rather than a fixed invariant.[^20]

## Risks, Limitations, and Operational Considerations

Several limitations and operational risks should shape design decisions. Merchant ID controls are in private preview and may not be generally available; rely on category and country controls until GA. Wallet push provisioning requires approvals and eligibility checks, especially for Apple Pay in the EU/UK, and Samsung Pay push provisioning is not supported via Stripe SDKs in the referenced sample; plan for manual provisioning and staged rollouts. Fraud challenges and Autopilot for real-time authorizations are in public preview with limited availability; consult Stripe support to enable and test these features.[^3][^7][^9]

Authorization timing is strict: responses are required within two seconds. Your handler should make a locally deterministic decision using preloaded policy, cache recent state to minimize API calls, and queue heavy work for after returning 2xx. Aggregation delays and capture flexibility (partial, over, multiple captures) can create temporary misalignment between authorizations and settled transactions; design reconciliation to accommodate post-capture adjustments and tips.[^9][^19]

Platform inactivity can disable Issuing capabilities. If a connected account fails identity verification within the required period, or if there is no card transaction for 395 days and the Treasury balance is de minimis, Issuing can be set inactive with rejection due to inactivity; this risk should be mitigated with periodic use and proactive verification. Operational monitoring must include capability status, webhook delivery health, and funding balances.[^11]

Ordering guarantees do not apply to webhook events. Always design idempotent handlers keyed by event ID and object ID, and fetch current state from the API to resolve out-of-order deliveries. Test with the Stripe CLI and sandbox funding to ensure handlers and queues behave under realistic conditions.[^4][^19][^14]

## Implementation Checklist and Go-Live Plan

A disciplined implementation checklist reduces integration and compliance risk:

1. Create cardholders with complete identity data and contact information; verify Company tax IDs for business programs.
2. Issue virtual cards with type=virtual, currency, and status=active; set spending_controls and metadata.
3. Design a webhook-first architecture with signature verification, HTTPS/TLS, and idempotency; listen only to required events.
4. Implement the synchronous authorization handler for issuing_authorization.request with a two-second SLA; set approved and optionally amount and metadata.
5. Integrate Issuing Elements for secure card detail display; implement server-side Ephemeral Keys with 15-minute expiry and refresh during long sessions.
6. Complete PCI DSS obligations: determine SAQ type, implement controls, encrypt sensitive data, and rotate endpoint secrets.
7. Run sandbox tests: create test cards, fund via top-ups or funding instructions, simulate authorization and capture flows, validate wallet provisioning.
8. Validate pricing and fees in the Dashboard; model costs for issuance, disputes, cross-border, and currency conversion.
9. Configure Connect onboarding for platforms; collect identity verification, set capabilities, and manage Issuing balances and funding.
10. Go live with monitoring for webhook health, authorization SLAs, capability status, and funding balances; set alerts for anomalies.

This checklist aligns technical integration, compliance, and operations for a robust launch.[^2][^3][^4][^5][^6][^11][^19]

## Known Information Gaps

Several areas require explicit validation during implementation. The official PCI DSS obligations for entities operating Issuing programs (rather than payment acceptance) are not fully detailed; consult a QSA. Full endpoint parameter catalogs for spending_controls and merchant ID controls beyond what is summarized here should be confirmed in the API reference. Pricing can change; confirm the latest fees and regional variations in the Stripe Dashboard. Fraud challenges and Autopilot features are in public preview with limited availability; confirm eligibility and configuration requirements with Stripe. Detailed SLAs for digital wallet approvals (for example, Apple Pay in EU/UK) may require coordination with Stripe’s partnership team and Apple.[^7][^3][^20][^18]

## References

[^1]: Virtual cards with Issuing. https://docs.stripe.com/issuing/cards/virtual  
[^2]: Create a card | Stripe API Reference. https://docs.stripe.com/api/issuing/cards/create  
[^3]: Issuing spending controls. https://docs.stripe.com/issuing/controls/spending-controls  
[^4]: Receive Stripe events in your webhook endpoint. https://docs.stripe.com/webhooks  
[^5]: Integration security guide. https://docs.stripe.com/security/guide  
[^6]: Using Issuing Elements. https://docs.stripe.com/issuing/elements  
[^7]: Use digital wallets with Issuing. https://docs.stripe.com/issuing/cards/digital-wallets  
[^8]: Create virtual cards. https://docs.stripe.com/issuing/cards/virtual/issue-cards  
[^9]: Issuing real-time authorizations. https://docs.stripe.com/issuing/controls/real-time-authorizations  
[^10]: Issuing authorizations. https://docs.stripe.com/issuing/purchases/authorizations  
[^11]: Set up an Issuing and Connect integration. https://docs.stripe.com/issuing/connect  
[^12]: Connected accounts, cardholders, and cards. https://docs.stripe.com/issuing/connect/cardholders-and-cards  
[^13]: Connect webhooks. https://docs.stripe.com/connect/webhooks  
[^14]: Testing Issuing. https://docs.stripe.com/issuing/testing  
[^15]: Authentication | Stripe API Reference. https://docs.stripe.com/api/authentication  
[^16]: Cards API Reference. https://docs.stripe.com/api/issuing/cards  
[^17]: Create a card | Stripe API Reference (object). https://docs.stripe.com/api/issuing/cards/object  
[^18]: What is PCI DSS compliance? https://stripe.com/guides/pci-compliance  
[^19]: Testing Issuing (dashboard simulation and capture). https://docs.stripe.com/issuing/testing?testing-method=with-code  
[^20]: Pricing & Fees. https://stripe.com/pricing