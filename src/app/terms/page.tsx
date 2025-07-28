import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service - Harmonia Suite",
  description:
    "Terms of Service for Harmonia Suite - Comprehensive terms covering social media management, blockchain payments, and campaign features.",
};

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white shadow-lg rounded-lg p-8">
          <header className="mb-8">
            <h1 className="text-4xl font-bold text-gray-900 mb-4">
              Terms of Service for Harmonia Suite
            </h1>
            <div className="text-gray-600">
              <p>
                <strong>Effective Date:</strong> January 1, 2025
              </p>
              <p>
                <strong>Last Updated:</strong> June 28, 2025
              </p>
            </div>
          </header>

          <div className="prose prose-lg max-w-none">
            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                1. Acceptance of Terms
              </h2>
              <p className="text-gray-700 leading-relaxed">
                By accessing and using Harmonia Suite ("Service," "we," "our,"
                or "us"), you accept and agree to be bound by the terms and
                provision of this agreement. If you do not agree to abide by the
                above, please do not use this service.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                2. Description of Service
              </h2>
              <p className="text-gray-700 mb-4">
                Harmonia Suite is a comprehensive social media content
                management platform that provides:
              </p>
              <ul className="list-disc ml-6 text-gray-700 space-y-2">
                <li>
                  Multi-platform social media account management (Twitter,
                  LinkedIn, TikTok, Instagram)
                </li>
                <li>Content creation, scheduling, and publishing tools</li>
                <li>Team collaboration and content approval workflows</li>
                <li>Campaign management and creator marketplace</li>
                <li>Blockchain-based payment processing using Solana</li>
                <li>Analytics and engagement tracking</li>
                <li>Content auction and bidding systems</li>
                <li>Automated content optimization and AI-powered features</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                3. User Accounts and Registration
              </h2>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  3.1 Account Creation
                </h3>
                <p className="text-gray-700 mb-3">
                  To use our Service, you must:
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    Be at least 13 years of age (or the minimum age in your
                    jurisdiction)
                  </li>
                  <li>
                    Register with a valid email address and Google account
                  </li>
                  <li>Provide accurate, current, and complete information</li>
                  <li>Maintain the security of your account credentials</li>
                  <li>
                    Accept responsibility for all activities under your account
                  </li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  3.2 Social Media Account Integration
                </h3>
                <p className="text-gray-700 mb-3">
                  Our Service allows you to connect multiple social media
                  accounts:
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    Each social account maintains its own content and
                    preferences
                  </li>
                  <li>OAuth tokens are securely stored and encrypted</li>
                  <li>
                    You retain full control over your social media accounts
                  </li>
                  <li>You can disconnect accounts at any time</li>
                  <li>
                    Team collaboration features are available for connected
                    accounts
                  </li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  3.3 Account Security
                </h3>
                <p className="text-gray-700 mb-3">You are responsible for:</p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    Maintaining the confidentiality of your account credentials
                  </li>
                  <li>Notifying us immediately of any unauthorized use</li>
                  <li>
                    Ensuring your social media accounts comply with platform
                    terms
                  </li>
                  <li>Keeping your blockchain wallet credentials secure</li>
                </ul>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                4. Content and Intellectual Property
              </h2>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  4.1 User-Generated Content
                </h3>
                <p className="text-gray-700 mb-3">
                  You retain ownership of all content you create, upload, or
                  publish through our Service. By using our Service, you grant
                  us a limited license to:
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>Store and process your content for service delivery</li>
                  <li>Display your content within the platform</li>
                  <li>Provide analytics and insights on your content</li>
                  <li>Enable team collaboration features</li>
                  <li>Generate AI-powered content suggestions</li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  4.2 Content Guidelines
                </h3>
                <p className="text-gray-700 mb-3">
                  You agree not to create, upload, or publish content that:
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>Violates any applicable laws or regulations</li>
                  <li>Infringes on intellectual property rights</li>
                  <li>Contains hate speech, harassment, or discrimination</li>
                  <li>Is fraudulent, misleading, or deceptive</li>
                  <li>Contains malware, viruses, or harmful code</li>
                  <li>Violates social media platform terms of service</li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  4.3 Content Moderation
                </h3>
                <p className="text-gray-700 mb-3">We reserve the right to:</p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>Review and moderate content for compliance</li>
                  <li>Remove content that violates our terms</li>
                  <li>Suspend accounts for repeated violations</li>
                  <li>Report illegal content to appropriate authorities</li>
                </ul>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                5. Campaign and Creator Marketplace
              </h2>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  5.1 Campaign Creation
                </h3>
                <p className="text-gray-700 mb-3">
                  Brands and creators can participate in campaigns:
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    Campaign creators must provide clear guidelines and
                    requirements
                  </li>
                  <li>Payment terms must be clearly specified</li>
                  <li>Content approval processes must be defined</li>
                  <li>
                    Performance metrics and bonus structures must be transparent
                  </li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  5.2 Creator Responsibilities
                </h3>
                <p className="text-gray-700 mb-3">
                  Creators participating in campaigns must:
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>Deliver content according to campaign requirements</li>
                  <li>Meet specified deadlines and quality standards</li>
                  <li>Provide accurate engagement metrics</li>
                  <li>
                    Comply with disclosure requirements for sponsored content
                  </li>
                  <li>Maintain authenticity and avoid misleading practices</li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  5.3 Dispute Resolution
                </h3>
                <p className="text-gray-700 mb-3">For campaign disputes:</p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>Parties must attempt to resolve disputes amicably</li>
                  <li>Our platform provides mediation services</li>
                  <li>Blockchain escrow protects both parties</li>
                  <li>Arbitration may be required for unresolved disputes</li>
                </ul>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                6. Blockchain and Cryptocurrency Payments
              </h2>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  6.1 Solana Blockchain Integration
                </h3>
                <p className="text-gray-700 mb-3">
                  Our Service integrates with the Solana blockchain for
                  payments:
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>Payments are processed using USDC stablecoin</li>
                  <li>
                    Smart contracts manage escrow and payment distribution
                  </li>
                  <li>All transactions are recorded on the blockchain</li>
                  <li>Wallet addresses are required for payment processing</li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  6.2 Payment Terms
                </h3>
                <p className="text-gray-700 mb-3">
                  Payment processing is subject to:
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>Blockchain network conditions and fees</li>
                  <li>Smart contract execution requirements</li>
                  <li>Platform fees and processing charges</li>
                  <li>Regulatory compliance requirements</li>
                  <li>Tax obligations in your jurisdiction</li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  6.3 Risk Disclosure
                </h3>
                <p className="text-gray-700 mb-3">
                  Cryptocurrency transactions involve risks:
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>Volatility in cryptocurrency values</li>
                  <li>Network congestion and transaction delays</li>
                  <li>Irreversible nature of blockchain transactions</li>
                  <li>Regulatory changes affecting cryptocurrency use</li>
                  <li>Technical risks associated with blockchain technology</li>
                </ul>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                7. Subscription and Billing
              </h2>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  7.1 Subscription Plans
                </h3>
                <p className="text-gray-700 mb-3">
                  We offer various subscription tiers with different features
                  and limits:
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>Free tier with basic features and usage limits</li>
                  <li>Paid plans with enhanced features and higher limits</li>
                  <li>Enterprise plans for large organizations</li>
                  <li>Usage-based billing for additional features</li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  7.2 Payment Processing
                </h3>
                <p className="text-gray-700 mb-3">
                  Subscription payments are processed through:
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    Traditional payment processors (credit cards, bank
                    transfers)
                  </li>
                  <li>Cryptocurrency payments via Solana blockchain</li>
                  <li>Automatic recurring billing for active subscriptions</li>
                  <li>Prorated billing for plan changes</li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  7.3 Cancellation and Refunds
                </h3>
                <p className="text-gray-700 mb-3">Subscription terms:</p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>You may cancel your subscription at any time</li>
                  <li>Refunds are provided according to our refund policy</li>
                  <li>
                    Service access continues until the end of the billing period
                  </li>
                  <li>Data retention policies apply after cancellation</li>
                </ul>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                8. Privacy and Data Protection
              </h2>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  8.1 GDPR Compliance
                </h3>
                <p className="text-gray-700 mb-3">
                  We comply with the General Data Protection Regulation (GDPR):
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>Lawful basis for data processing is clearly defined</li>
                  <li>Data minimization and purpose limitation principles</li>
                  <li>
                    User rights including access, rectification, and erasure
                  </li>
                  <li>Data portability and automated decision-making rights</li>
                  <li>Breach notification procedures</li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  8.2 Data Processing
                </h3>
                <p className="text-gray-700 mb-3">We process your data for:</p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>Service delivery and account management</li>
                  <li>Content creation and publishing</li>
                  <li>Analytics and performance insights</li>
                  <li>Payment processing and financial transactions</li>
                  <li>Customer support and communication</li>
                  <li>Legal compliance and security</li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  8.3 Data Sharing
                </h3>
                <p className="text-gray-700 mb-3">
                  We may share your data with:
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>Social media platforms for content publishing</li>
                  <li>Payment processors for transaction processing</li>
                  <li>Service providers for platform functionality</li>
                  <li>Legal authorities when required by law</li>
                  <li>Business partners with your explicit consent</li>
                </ul>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                9. Prohibited Activities
              </h2>
              <p className="text-gray-700 mb-4">
                You agree not to use our Service to:
              </p>
              <ul className="list-disc ml-6 text-gray-700 space-y-2">
                <li>
                  Violate any applicable laws, regulations, or third-party
                  rights
                </li>
                <li>
                  Engage in fraudulent, deceptive, or misleading practices
                </li>
                <li>
                  Attempt to gain unauthorized access to our systems or other
                  users' accounts
                </li>
                <li>Interfere with or disrupt the Service or servers</li>
                <li>
                  Use automated systems to access the Service without permission
                </li>
                <li>Engage in spam, phishing, or other malicious activities</li>
                <li>Violate intellectual property rights or privacy rights</li>
                <li>
                  Use the Service for illegal gambling or money laundering
                </li>
                <li>Manipulate engagement metrics or analytics data</li>
                <li>Create fake accounts or impersonate others</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                10. Service Availability and Modifications
              </h2>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  10.1 Service Availability
                </h3>
                <p className="text-gray-700 mb-3">
                  We strive to maintain high service availability but cannot
                  guarantee:
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>Uninterrupted or error-free service</li>
                  <li>Compatibility with all devices or browsers</li>
                  <li>Availability of third-party integrations</li>
                  <li>Performance during peak usage periods</li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  10.2 Service Updates
                </h3>
                <p className="text-gray-700 mb-3">
                  We may update the Service to:
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>Add new features and functionality</li>
                  <li>Improve security and performance</li>
                  <li>Fix bugs and technical issues</li>
                  <li>Comply with legal requirements</li>
                  <li>Enhance user experience</li>
                </ul>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                11. Limitation of Liability
              </h2>
              <p className="text-gray-700 mb-4">
                To the maximum extent permitted by law:
              </p>
              <ul className="list-disc ml-6 text-gray-700 space-y-2">
                <li>
                  We are not liable for indirect, incidental, or consequential
                  damages
                </li>
                <li>
                  Our total liability is limited to the amount you paid for the
                  Service
                </li>
                <li>
                  We are not responsible for third-party actions or content
                </li>
                <li>
                  Blockchain transactions are irreversible and at your own risk
                </li>
                <li>We disclaim warranties for third-party integrations</li>
                <li>Force majeure events may affect service availability</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                12. Indemnification
              </h2>
              <p className="text-gray-700 mb-4">
                You agree to indemnify and hold harmless Harmonia Suite, its
                officers, directors, employees, and agents from any claims,
                damages, or expenses arising from:
              </p>
              <ul className="list-disc ml-6 text-gray-700 space-y-2">
                <li>Your use of the Service</li>
                <li>Your violation of these Terms</li>
                <li>Your content or activities on the platform</li>
                <li>Your interactions with other users</li>
                <li>Your blockchain transactions and payments</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                13. Termination
              </h2>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  13.1 Termination by You
                </h3>
                <p className="text-gray-700 mb-3">
                  You may terminate your account at any time by:
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>Contacting our support team</li>
                  <li>Using the account deletion feature in settings</li>
                  <li>Providing written notice of termination</li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  13.2 Termination by Us
                </h3>
                <p className="text-gray-700 mb-3">
                  We may terminate your account for:
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>Violation of these Terms of Service</li>
                  <li>Fraudulent or illegal activities</li>
                  <li>Non-payment of fees</li>
                  <li>Extended periods of inactivity</li>
                  <li>Security concerns or abuse</li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  13.3 Effect of Termination
                </h3>
                <p className="text-gray-700 mb-3">Upon termination:</p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    Your access to the Service will be immediately suspended
                  </li>
                  <li>
                    Your data will be retained according to our data retention
                    policy
                  </li>
                  <li>Outstanding payments must be settled</li>
                  <li>Active campaigns and transactions may be affected</li>
                </ul>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                14. Governing Law and Dispute Resolution
              </h2>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  14.1 Governing Law
                </h3>
                <p className="text-gray-700">
                  These Terms are governed by the laws of Nigeria, without
                  regard to conflict of law principles. For EU users, GDPR
                  rights are preserved regardless of governing law.
                </p>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  14.2 Dispute Resolution
                </h3>
                <p className="text-gray-700 mb-3">
                  Disputes will be resolved through:
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>Good faith negotiation between parties</li>
                  <li>Mediation services provided by our platform</li>
                  <li>Binding arbitration for unresolved disputes</li>
                  <li>Small claims court for amounts under $10,000</li>
                </ul>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                15. Changes to Terms
              </h2>
              <p className="text-gray-700 mb-4">
                We may update these Terms from time to time. When we make
                changes:
              </p>
              <ul className="list-disc ml-6 text-gray-700 space-y-2">
                <li>
                  We will notify you of significant changes via email or
                  platform notification
                </li>
                <li>
                  The updated terms will be posted on our website with a new
                  effective date
                </li>
                <li>
                  Your continued use of the Service constitutes acceptance of
                  the updated terms
                </li>
                <li>
                  You may terminate your account if you do not agree to the
                  changes
                </li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                16. Contact Information
              </h2>
              <p className="text-gray-700 mb-4">
                If you have questions about these Terms of Service, please
                contact us:
              </p>
              <div className="bg-gray-100 p-4 rounded-lg">
                <p className="text-gray-700">
                  <strong>Email:</strong> legal@useharmonia.com
                </p>
                <p className="text-gray-700">
                  <strong>Address:</strong> 123 Victoria Island, Lagos, Nigeria
                </p>
                <p className="text-gray-700">
                  <strong>Support:</strong> support@useharmonia.com
                </p>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                17. Additional Terms for Specific Features
              </h2>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  17.1 AI-Powered Features
                </h3>
                <p className="text-gray-700 mb-3">
                  Our AI features are provided "as is" and:
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>May generate content that requires human review</li>
                  <li>
                    Should not be used for critical decision-making without
                    verification
                  </li>
                  <li>
                    Are subject to accuracy limitations and potential errors
                  </li>
                  <li>May be updated or discontinued without notice</li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  17.2 Team Collaboration Features
                </h3>
                <p className="text-gray-700 mb-3">
                  Team features are subject to:
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>Team owner responsibility for member management</li>
                  <li>Role-based access controls and permissions</li>
                  <li>Shared responsibility for team content and activities</li>
                  <li>Notification requirements for team changes</li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  17.3 Analytics and Data Insights
                </h3>
                <p className="text-gray-700 mb-3">Analytics features:</p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>Provide estimates based on available data</li>
                  <li>
                    May have accuracy limitations due to platform restrictions
                  </li>
                  <li>Are subject to social media platform API changes</li>
                  <li>
                    Should not be used as the sole basis for business decisions
                  </li>
                </ul>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                18. Severability
              </h2>
              <p className="text-gray-700">
                If any provision of these Terms is found to be unenforceable or
                invalid, the remaining provisions will continue to be valid and
                enforceable. The unenforceable provision will be modified to the
                minimum extent necessary to make it enforceable.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                19. Entire Agreement
              </h2>
              <p className="text-gray-700">
                These Terms of Service, together with our Privacy Policy and any
                other agreements referenced herein, constitute the entire
                agreement between you and Harmonia Suite regarding the use of
                our Service.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                20. Acknowledgment
              </h2>
              <p className="text-gray-700">
                By using Harmonia Suite, you acknowledge that you have read,
                understood, and agree to be bound by these Terms of Service. If
                you do not agree to these terms, please do not use our Service.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
