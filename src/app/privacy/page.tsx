import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy - Harmonia Suite",
  description:
    "Privacy Policy for Harmonia Suite - Learn how we collect, use, and protect your data.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white shadow-lg rounded-lg p-8">
          <header className="mb-8">
            <h1 className="text-4xl font-bold text-gray-900 mb-4">
              Privacy Policy for Harmonia Suite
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
                Introduction
              </h2>
              <p className="text-gray-700 leading-relaxed">
                Harmonia Suite ("we," "our," or "us") is committed to protecting
                your privacy. This Privacy Policy explains how we collect, use,
                share, and protect your information when you use our social
                media content management platform and related services.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                Information We Collect
              </h2>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  1. Personally Identifiable Information
                </h3>

                <h4 className="text-lg font-medium text-gray-700 mb-2">
                  Account Information
                </h4>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    <strong>Name and Display Name:</strong> Your Twitter display
                    name and full name for account identification
                  </li>
                  <li>
                    <strong>Email Address:</strong> For account verification,
                    notifications, and important communications
                  </li>
                  <li>
                    <strong>Username/Handle:</strong> Your Twitter username
                    (handle) for platform integration
                  </li>
                  <li>
                    <strong>Profile Information:</strong> Profile image URL,
                    verification status, and verification type
                  </li>
                  <li>
                    <strong>Wallet Address:</strong> Solana blockchain wallet
                    address for cryptocurrency transactions (optional)
                  </li>
                </ul>

                <h4 className="text-lg font-medium text-gray-700 mb-2 mt-4">
                  Contact Information
                </h4>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    <strong>Timezone:</strong> To display content and schedules
                    in your local time
                  </li>
                  <li>
                    <strong>Notification Preferences:</strong> Your
                    communication preferences for different types of
                    notifications
                  </li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  2. Authentication Information
                </h3>

                <h4 className="text-lg font-medium text-gray-700 mb-2">
                  Social Media Authentication
                </h4>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    <strong>OAuth Access Tokens:</strong> Twitter OAuth 1.0a and
                    2.0 tokens for API access
                  </li>
                  <li>
                    <strong>Refresh Tokens:</strong> To maintain your
                    authenticated session
                  </li>
                  <li>
                    <strong>Session Data:</strong> Temporary session information
                    stored in encrypted cookies
                  </li>
                  <li>
                    <strong>Authentication State:</strong> Verification codes
                    and authentication state data
                  </li>
                </ul>

                <h4 className="text-lg font-medium text-gray-700 mb-2 mt-4">
                  Security Information
                </h4>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    <strong>Login Sessions:</strong> Information about your
                    active sessions and devices
                  </li>
                  <li>
                    <strong>Verification Codes:</strong> Temporary email
                    verification codes (deleted after use)
                  </li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  3. Financial and Payment Information
                </h3>

                <h4 className="text-lg font-medium text-gray-700 mb-2">
                  Transaction Data
                </h4>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    <strong>Payment Methods:</strong> Credit card information
                    (processed by third-party payment processors)
                  </li>
                  <li>
                    <strong>Transaction History:</strong> Records of payments,
                    fees, and financial transactions
                  </li>
                  <li>
                    <strong>Billing Information:</strong> Invoices, payment
                    status, and financial records
                  </li>
                  <li>
                    <strong>Cryptocurrency Transactions:</strong> Blockchain
                    transaction records for Solana-based payments
                  </li>
                </ul>

                <h4 className="text-lg font-medium text-gray-700 mb-2 mt-4">
                  Campaign and Auction Financial Data
                </h4>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    <strong>Bid Information:</strong> Auction bids, slot
                    purchases, and related financial data
                  </li>
                  <li>
                    <strong>Revenue Data:</strong> Earnings from campaigns,
                    sponsorships, and content monetization
                  </li>
                  <li>
                    <strong>Payment Disputes:</strong> Records of disputed
                    transactions and resolutions
                  </li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  4. Personal Communications
                </h3>

                <h4 className="text-lg font-medium text-gray-700 mb-2">
                  Content Creation
                </h4>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    <strong>Draft Content:</strong> Tweet drafts, thread
                    content, and scheduled posts
                  </li>
                  <li>
                    <strong>Published Content:</strong> Posted tweets, threads,
                    and social media content
                  </li>
                  <li>
                    <strong>Media Files:</strong> Images, videos, and other
                    media uploaded to our platform
                  </li>
                  <li>
                    <strong>Content Comments:</strong> Comments on shared drafts
                    and collaboration feedback
                  </li>
                </ul>

                <h4 className="text-lg font-medium text-gray-700 mb-2 mt-4">
                  Team Communications
                </h4>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    <strong>Team Messages:</strong> Communications within team
                    accounts
                  </li>
                  <li>
                    <strong>Collaboration Data:</strong> Shared drafts,
                    feedback, and revision history
                  </li>
                  <li>
                    <strong>Notification Messages:</strong> In-app notifications
                    and alerts
                  </li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  5. User Activity and Engagement
                </h3>

                <h4 className="text-lg font-medium text-gray-700 mb-2">
                  Content Interaction Data
                </h4>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    <strong>Engagement Metrics:</strong> Likes, retweets,
                    replies, quotes, bookmarks on your content
                  </li>
                  <li>
                    <strong>Impression Data:</strong> Views, reach, and
                    impression counts
                  </li>
                  <li>
                    <strong>Click Data:</strong> URL clicks, profile clicks,
                    hashtag clicks, and media clicks
                  </li>
                  <li>
                    <strong>Video Metrics:</strong> Video views, completion
                    rates, and engagement data
                  </li>
                </ul>

                <h4 className="text-lg font-medium text-gray-700 mb-2 mt-4">
                  Platform Usage
                </h4>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    <strong>Navigation Data:</strong> Pages visited, time spent,
                    and feature usage
                  </li>
                  <li>
                    <strong>Draft Activity:</strong> Content creation, editing,
                    and publishing patterns
                  </li>
                  <li>
                    <strong>Calendar Usage:</strong> Slot scheduling, timeline
                    management, and posting schedules
                  </li>
                  <li>
                    <strong>Search Activity:</strong> Search queries and results
                    within the platform
                  </li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  6. Location Information
                </h3>

                <h4 className="text-lg font-medium text-gray-700 mb-2">
                  General Location Data
                </h4>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    <strong>IP Address:</strong> For security, fraud prevention,
                    and service optimization
                  </li>
                  <li>
                    <strong>Timezone Information:</strong> To display content
                    and schedules appropriately
                  </li>
                  <li>
                    <strong>Regional Settings:</strong> Language and locale
                    preferences
                  </li>
                </ul>

                <p className="text-gray-600 italic mt-3">
                  <em>
                    We do not collect precise GPS coordinates or device location
                    data.
                  </em>
                </p>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  7. Web History and Technical Data
                </h3>

                <h4 className="text-lg font-medium text-gray-700 mb-2">
                  Browser and Device Information
                </h4>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    <strong>Browser Type:</strong> Browser version, user agent,
                    and capabilities
                  </li>
                  <li>
                    <strong>Device Information:</strong> Device type, operating
                    system, and screen resolution
                  </li>
                  <li>
                    <strong>Cookies and Local Storage:</strong> Preference
                    settings, session data, and cached information
                  </li>
                  <li>
                    <strong>Performance Data:</strong> Load times, error rates,
                    and technical metrics
                  </li>
                </ul>

                <h4 className="text-lg font-medium text-gray-700 mb-2 mt-4">
                  API Usage Data
                </h4>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    <strong>Request Logs:</strong> API calls, response times,
                    and usage patterns
                  </li>
                  <li>
                    <strong>Error Logs:</strong> Technical errors and debugging
                    information
                  </li>
                  <li>
                    <strong>Integration Data:</strong> Third-party service
                    interactions and data exchanges
                  </li>
                </ul>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  8. Website Content and Media
                </h3>

                <h4 className="text-lg font-medium text-gray-700 mb-2">
                  User-Generated Content
                </h4>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    <strong>Text Content:</strong> Tweets, threads, captions,
                    and descriptions
                  </li>
                  <li>
                    <strong>Media Content:</strong> Photos, videos, GIFs, and
                    other uploaded media
                  </li>
                  <li>
                    <strong>Metadata:</strong> File information, upload
                    timestamps, and content descriptions
                  </li>
                  <li>
                    <strong>Content Tags:</strong> Hashtags, mentions, and
                    content categorization
                  </li>
                </ul>

                <h4 className="text-lg font-medium text-gray-700 mb-2 mt-4">
                  Content Analytics
                </h4>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    <strong>Performance Metrics:</strong> Content reach,
                    engagement, and effectiveness data
                  </li>
                  <li>
                    <strong>Audience Data:</strong> Follower demographics and
                    engagement patterns
                  </li>
                  <li>
                    <strong>Content Insights:</strong> Analytics on content
                    performance and trends
                  </li>
                </ul>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                How We Use Your Information
              </h2>

              <div className="space-y-4">
                <div>
                  <h3 className="text-xl font-medium text-gray-800 mb-2">
                    Core Platform Functions
                  </h3>
                  <ul className="list-disc ml-6 text-gray-700 space-y-1">
                    <li>
                      <strong>Account Management:</strong> Creating and
                      maintaining your user account
                    </li>
                    <li>
                      <strong>Content Management:</strong> Storing, organizing,
                      and publishing your social media content
                    </li>
                    <li>
                      <strong>Authentication:</strong> Verifying your identity
                      and maintaining secure access
                    </li>
                    <li>
                      <strong>Integration Services:</strong> Connecting with
                      Twitter and other social platforms
                    </li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-xl font-medium text-gray-800 mb-2">
                    Analytics and Insights
                  </h3>
                  <ul className="list-disc ml-6 text-gray-700 space-y-1">
                    <li>
                      <strong>Performance Analytics:</strong> Providing
                      engagement metrics and content insights
                    </li>
                    <li>
                      <strong>Usage Analytics:</strong> Understanding platform
                      usage to improve our services
                    </li>
                    <li>
                      <strong>Trend Analysis:</strong> Identifying content
                      trends and optimization opportunities
                    </li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-xl font-medium text-gray-800 mb-2">
                    Communication
                  </h3>
                  <ul className="list-disc ml-6 text-gray-700 space-y-1">
                    <li>
                      <strong>Service Communications:</strong> Sending important
                      updates about your account or our services
                    </li>
                    <li>
                      <strong>Notification Delivery:</strong> Providing
                      real-time notifications about your content and campaigns
                    </li>
                    <li>
                      <strong>Customer Support:</strong> Responding to your
                      questions and providing assistance
                    </li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-xl font-medium text-gray-800 mb-2">
                    Financial Services
                  </h3>
                  <ul className="list-disc ml-6 text-gray-700 space-y-1">
                    <li>
                      <strong>Payment Processing:</strong> Handling
                      transactions, payments, and financial operations
                    </li>
                    <li>
                      <strong>Campaign Management:</strong> Managing sponsored
                      content, auctions, and revenue sharing
                    </li>
                    <li>
                      <strong>Financial Reporting:</strong> Providing
                      transaction history and financial insights
                    </li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-xl font-medium text-gray-800 mb-2">
                    Platform Improvement
                  </h3>
                  <ul className="list-disc ml-6 text-gray-700 space-y-1">
                    <li>
                      <strong>Feature Development:</strong> Improving existing
                      features and developing new ones
                    </li>
                    <li>
                      <strong>Bug Fixes:</strong> Identifying and resolving
                      technical issues
                    </li>
                    <li>
                      <strong>Security Enhancement:</strong> Protecting against
                      fraud, abuse, and security threats
                    </li>
                  </ul>
                </div>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                Data Storage and Local Storage
              </h2>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  Client-Side Storage
                </h3>
                <p className="text-gray-700 mb-4">
                  We use several client-side storage mechanisms to improve your
                  experience:
                </p>

                <div className="space-y-4">
                  <div>
                    <h4 className="text-lg font-medium text-gray-700 mb-2">
                      Cookies
                    </h4>
                    <ul className="list-disc ml-6 text-gray-700 space-y-1">
                      <li>
                        <strong>Session Cookies:</strong> Maintain your login
                        state and preferences during your session
                      </li>
                      <li>
                        <strong>Authentication Cookies:</strong> Store encrypted
                        authentication tokens securely
                      </li>
                      <li>
                        <strong>Preference Cookies:</strong> Remember your
                        settings and customizations
                      </li>
                    </ul>
                  </div>

                  <div>
                    <h4 className="text-lg font-medium text-gray-700 mb-2">
                      Browser Local Storage
                    </h4>
                    <ul className="list-disc ml-6 text-gray-700 space-y-1">
                      <li>
                        <strong>Draft Content:</strong> Temporarily store draft
                        content to prevent data loss
                      </li>
                      <li>
                        <strong>User Preferences:</strong> Cache your settings
                        for faster loading
                      </li>
                      <li>
                        <strong>Performance Data:</strong> Store performance
                        metrics for analytics
                      </li>
                    </ul>
                  </div>

                  <div>
                    <h4 className="text-lg font-medium text-gray-700 mb-2">
                      IndexedDB
                    </h4>
                    <ul className="list-disc ml-6 text-gray-700 space-y-1">
                      <li>
                        <strong>Media Files:</strong> Temporarily cache uploaded
                        media files
                      </li>
                      <li>
                        <strong>Offline Content:</strong> Enable limited offline
                        functionality
                      </li>
                      <li>
                        <strong>User Data:</strong> Cache user profiles and
                        content for improved performance
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  Data Retention
                </h3>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    <strong>Active Data:</strong> Retained as long as your
                    account is active
                  </li>
                  <li>
                    <strong>Cached Data:</strong> Automatically cleared based on
                    storage limits and time periods
                  </li>
                  <li>
                    <strong>Backup Data:</strong> Retained for disaster recovery
                    and data integrity purposes
                  </li>
                </ul>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                Information Sharing and Disclosure
              </h2>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  Third-Party Service Providers
                </h3>
                <p className="text-gray-700 mb-4">
                  We share information with trusted service providers who help
                  us operate our platform:
                </p>

                <div className="space-y-4">
                  <div>
                    <h4 className="text-lg font-medium text-gray-700 mb-2">
                      Authentication Services
                    </h4>
                    <ul className="list-disc ml-6 text-gray-700 space-y-1">
                      <li>
                        <strong>Twitter API:</strong> For social media
                        integration and content publishing
                      </li>
                      <li>
                        <strong>OAuth Providers:</strong> For secure
                        authentication and authorization
                      </li>
                    </ul>
                  </div>

                  <div>
                    <h4 className="text-lg font-medium text-gray-700 mb-2">
                      Infrastructure Services
                    </h4>
                    <ul className="list-disc ml-6 text-gray-700 space-y-1">
                      <li>
                        <strong>AWS/Cloud Storage:</strong> For secure data
                        storage and file management
                      </li>
                      <li>
                        <strong>Database Services:</strong> For data persistence
                        and backup
                      </li>
                      <li>
                        <strong>CDN Services:</strong> For fast content delivery
                      </li>
                    </ul>
                  </div>

                  <div>
                    <h4 className="text-lg font-medium text-gray-700 mb-2">
                      Payment Processors
                    </h4>
                    <ul className="list-disc ml-6 text-gray-700 space-y-1">
                      <li>
                        <strong>Payment Gateways:</strong> For processing
                        financial transactions securely
                      </li>
                      <li>
                        <strong>Cryptocurrency Services:</strong> For blockchain
                        transaction processing
                      </li>
                    </ul>
                  </div>

                  <div>
                    <h4 className="text-lg font-medium text-gray-700 mb-2">
                      Analytics Services
                    </h4>
                    <ul className="list-disc ml-6 text-gray-700 space-y-1">
                      <li>
                        <strong>Performance Monitoring:</strong> For platform
                        performance and error tracking
                      </li>
                      <li>
                        <strong>Usage Analytics:</strong> For understanding user
                        behavior and improving services
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  Legal Requirements
                </h3>
                <p className="text-gray-700 mb-2">
                  We may disclose information when required by law or to:
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    Comply with legal obligations, court orders, or government
                    requests
                  </li>
                  <li>Protect our rights, property, or safety</li>
                  <li>
                    Investigate potential violations of our terms of service
                  </li>
                  <li>Prevent fraud, abuse, or security threats</li>
                </ul>
              </div>

              <div>
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  Business Transfers
                </h3>
                <p className="text-gray-700">
                  In the event of a merger, acquisition, or sale of assets, your
                  information may be transferred to the new entity, subject to
                  the same privacy protections.
                </p>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                Data Security
              </h2>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  Technical Safeguards
                </h3>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    <strong>Encryption:</strong> All sensitive data is encrypted
                    both in transit and at rest
                  </li>
                  <li>
                    <strong>Access Controls:</strong> Strict access controls
                    limit who can access your information
                  </li>
                  <li>
                    <strong>Secure Authentication:</strong> Multi-factor
                    authentication and secure session management
                  </li>
                  <li>
                    <strong>Regular Security Audits:</strong> Ongoing security
                    assessments and improvements
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  Operational Safeguards
                </h3>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    <strong>Employee Training:</strong> All staff are trained on
                    privacy and security best practices
                  </li>
                  <li>
                    <strong>Data Minimization:</strong> We collect and retain
                    only the information necessary for our services
                  </li>
                  <li>
                    <strong>Incident Response:</strong> Procedures in place to
                    respond to security incidents promptly
                  </li>
                </ul>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                Your Rights and Choices
              </h2>

              <div className="space-y-4">
                <div>
                  <h3 className="text-xl font-medium text-gray-800 mb-2">
                    Account Management
                  </h3>
                  <ul className="list-disc ml-6 text-gray-700 space-y-1">
                    <li>
                      <strong>Access:</strong> View and download your personal
                      data
                    </li>
                    <li>
                      <strong>Correction:</strong> Update or correct inaccurate
                      information
                    </li>
                    <li>
                      <strong>Deletion:</strong> Request deletion of your
                      account and associated data
                    </li>
                    <li>
                      <strong>Portability:</strong> Export your data in a
                      machine-readable format
                    </li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-xl font-medium text-gray-800 mb-2">
                    Communication Preferences
                  </h3>
                  <ul className="list-disc ml-6 text-gray-700 space-y-1">
                    <li>
                      <strong>Email Notifications:</strong> Opt out of marketing
                      communications
                    </li>
                    <li>
                      <strong>Push Notifications:</strong> Control in-app and
                      browser notifications
                    </li>
                    <li>
                      <strong>Data Processing:</strong> Opt out of certain data
                      processing activities where legally permitted
                    </li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-xl font-medium text-gray-800 mb-2">
                    Cookie Controls
                  </h3>
                  <ul className="list-disc ml-6 text-gray-700 space-y-1">
                    <li>
                      <strong>Browser Settings:</strong> Configure cookie
                      preferences in your browser
                    </li>
                    <li>
                      <strong>Opt-Out Tools:</strong> Use available opt-out
                      mechanisms for analytics and advertising
                    </li>
                    <li>
                      <strong>Local Storage:</strong> Clear local storage data
                      through your browser settings
                    </li>
                  </ul>
                </div>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                Children's Privacy
              </h2>
              <p className="text-gray-700">
                Our service is not intended for users under 13 years of age. We
                do not knowingly collect personal information from children
                under 13. If we become aware that we have collected such
                information, we will delete it promptly.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                International Data Transfers
              </h2>
              <p className="text-gray-700 mb-4">
                Your information may be processed and stored in countries other
                than your own. We ensure appropriate safeguards are in place to
                protect your information when transferred internationally,
                including:
              </p>
              <ul className="list-disc ml-6 text-gray-700 space-y-1">
                <li>
                  <strong>Adequacy Decisions:</strong> Relying on jurisdictions
                  deemed adequate by relevant authorities
                </li>
                <li>
                  <strong>Standard Contractual Clauses:</strong> Using approved
                  contractual protections
                </li>
                <li>
                  <strong>Certification Programs:</strong> Participating in
                  recognized privacy frameworks
                </li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                Changes to This Privacy Policy
              </h2>
              <p className="text-gray-700 mb-4">
                We may update this Privacy Policy from time to time. When we
                make changes:
              </p>
              <ul className="list-disc ml-6 text-gray-700 space-y-1">
                <li>
                  We will notify you of significant changes via email or
                  platform notification
                </li>
                <li>
                  The updated policy will be posted on our website with a new
                  effective date
                </li>
                <li>
                  Your continued use of the service constitutes acceptance of
                  the updated policy
                </li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                Contact Information
              </h2>
              <p className="text-gray-700 mb-4">
                If you have questions about this Privacy Policy or our privacy
                practices, please contact us:
              </p>
              <div className="bg-gray-100 p-4 rounded-lg">
                <p className="text-gray-700">
                  <strong>Email:</strong> privacy@useharmonia.com
                </p>
                <p className="text-gray-700">
                  <strong>Address:</strong> 123 Victoria Island, Lagos, Nigeria
                </p>
                <p className="text-gray-700">
                  <strong>Data Protection Officer:</strong> dpo@useharmonia.com
                </p>
              </div>
              <p className="text-gray-700 mt-4">
                For EU residents, you also have the right to contact your local
                data protection authority.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                Developer Program Policy Compliance
              </h2>
              <p className="text-gray-700 mb-4">We certify that:</p>
              <ol className="list-decimal ml-6 text-gray-700 space-y-2">
                <li>
                  <strong>
                    We do not sell or transfer user data to third parties
                  </strong>
                  , outside of the approved use cases outlined in this policy
                  (service providers, legal requirements, business transfers)
                </li>
                <li>
                  <strong>
                    We do not use or transfer user data for purposes that are
                    unrelated to our platform's core purpose
                  </strong>
                  of social media content management, analytics, and
                  monetization
                </li>
                <li>
                  <strong>
                    We do not use or transfer user data to determine
                    creditworthiness or for lending purposes
                  </strong>
                </li>
              </ol>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                Compliance Certifications
              </h2>

              <div className="mb-6">
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  Industry Standards
                </h3>
                <p className="text-gray-700 mb-2">
                  We comply with relevant privacy laws and regulations,
                  including:
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    <strong>GDPR</strong> (General Data Protection Regulation)
                    for EU residents
                  </li>
                  <li>
                    <strong>CCPA</strong> (California Consumer Privacy Act) for
                    California residents
                  </li>
                  <li>
                    <strong>PIPEDA</strong> (Personal Information Protection and
                    Electronic Documents Act) for Canadian residents
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="text-xl font-medium text-gray-800 mb-3">
                  Security Standards
                </h3>
                <p className="text-gray-700 mb-2">
                  Our platform implements industry-standard security measures:
                </p>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>
                    <strong>SOC 2 Type II</strong> compliance for operational
                    security
                  </li>
                  <li>
                    <strong>ISO 27001</strong> information security management
                    standards
                  </li>
                  <li>
                    <strong>OWASP</strong> security guidelines for web
                    application security
                  </li>
                </ul>
              </div>
            </section>

            <footer className="border-t pt-8 mt-12">
              <p className="text-gray-600 italic text-center">
                <em>
                  This privacy policy is designed to be comprehensive and
                  transparent about our data practices. We are committed to
                  protecting your privacy and maintaining your trust.
                </em>
              </p>
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
}
