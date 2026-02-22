import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

export default function PrivacyPolicy() {
  const { isAuthenticated } = useAuth();
  const backPath = isAuthenticated ? "/" : "/auth/signup";
  const backLabel = isAuthenticated ? "Back to Home" : "Back to Signup";

  return (
    <div className="min-h-screen bg-white dark:bg-gray-900 pb-24">
      {/* Header */}
      <div className="border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <Link to={backPath}>
            <Button variant="ghost" size="sm" className="mb-4" data-testid="button-back">
              <ArrowLeft className="h-4 w-4 mr-2" />
              {backLabel}
            </Button>
          </Link>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Privacy Policy</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">Last Updated: August 2025</p>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="prose prose-gray dark:prose-invert max-w-none">
          
          {/* Summary Box */}
          <div className="bg-green-50 dark:bg-green-900/20 border-l-4 border-green-400 p-6 mb-8 rounded-r-lg">
            <h3 className="text-lg font-semibold text-green-800 dark:text-green-200 mb-3">Summary of Key Privacy Practices</h3>
            <p className="text-green-700 dark:text-green-300 text-sm leading-relaxed mb-4">
              We collect basic account information, usage data, and subscription details to operate The Grind. Payment processing is handled by Stripe; we do not store full credit card numbers. Billing records are retained only as needed for account management, accounting, and legal compliance. We do not knowingly collect personal data from anyone under age 15. If you use The Grind through a school or other organization, data collection may be managed by that organization.
            </p>
            <h4 className="text-md font-semibold text-green-800 dark:text-green-200 mb-2">What This Means for Parents & Students</h4>
            <p className="text-green-700 dark:text-green-300 text-sm leading-relaxed">
              We only collect what we need to run The Grind—your login details, study progress, and subscription status. Payments are handled securely by Stripe, and we never store your full card number. We keep billing records only as long as needed for receipts, taxes, and legal requirements. Students under 15 cannot create accounts. If your school provides access, the school manages billing instead of you. You can update or delete your account anytime.
            </p>
          </div>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Information We Collect</h2>
            <ul className="list-disc list-inside space-y-3 text-gray-700 dark:text-gray-300">
              <li><strong>Account Information:</strong> When you sign up, we collect your name, email, school, and other account details you provide.</li>
              <li><strong>Usage Data:</strong> We collect information about how you use the Services (e.g., baseline test results, practice activity, device/browser type).</li>
              <li><strong>Payment Information:</strong> When you subscribe, payments are processed securely by Stripe. We do not store your full credit card details. Stripe may provide us with limited information such as the last four digits of your card, expiration date, and billing ZIP code. We also collect billing address, transaction history, and subscription status to manage your account.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">How We Use Information</h2>
            <p className="text-gray-700 dark:text-gray-300 mb-4">We use the information we collect to:</p>
            <ul className="list-disc list-inside space-y-2 text-gray-700 dark:text-gray-300">
              <li>Provide and personalize the Services.</li>
              <li>Process subscriptions, billing, and payments.</li>
              <li>Send important notices such as account updates and subscription renewals.</li>
              <li>Improve our Services through analytics and feedback.</li>
              <li>Comply with legal, tax, and accounting obligations.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Sharing of Information</h2>
            <p className="text-gray-700 dark:text-gray-300 mb-4">We share information only as needed:</p>
            <ul className="list-disc list-inside space-y-2 text-gray-700 dark:text-gray-300">
              <li><strong>Payment Processing:</strong> With Stripe to process your payments securely.</li>
              <li><strong>Service Providers:</strong> With trusted vendors that support operations (hosting, email, analytics).</li>
              <li><strong>Legal Compliance:</strong> When required by law or to protect the rights and safety of The Grind and our users.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Data Retention</h2>
            <ul className="list-disc list-inside space-y-2 text-gray-700 dark:text-gray-300">
              <li>We keep account and usage data as long as you maintain an account.</li>
              <li>Billing and payment records are retained only as long as necessary for accounting, tax, and legal purposes.</li>
              <li>When data is no longer needed, it is securely deleted or anonymized.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Children's Privacy</h2>
            <p className="text-gray-700 dark:text-gray-300">
              The Grind is not available to anyone under the age of 15. We do not knowingly collect personal or payment information from children. If we learn we have inadvertently collected such information, we will delete it promptly.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">School and Volume Licenses</h2>
            <p className="text-gray-700 dark:text-gray-300">
              If you use The Grind through a school or other organization, your data collection and use may also be subject to that organization's policies. In such cases, billing and payment information are managed directly by the organization, not by you.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Your Choices</h2>
            <ul className="list-disc list-inside space-y-2 text-gray-700 dark:text-gray-300">
              <li>You may update your account information at any time through your profile.</li>
              <li>You may cancel your subscription at any time using the "Manage" link in your account settings.</li>
              <li>You may request deletion of your account and associated data by contacting info@grindtestprep.com.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Security</h2>
            <p className="text-gray-700 dark:text-gray-300">
              We use industry-standard measures to protect your information, including encryption, secure data storage, and access controls.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">U.S. State Privacy Rights</h2>
            <p className="text-gray-700 dark:text-gray-300 mb-4">
              Certain U.S. states provide their residents with specific rights regarding personal information. These include the California Consumer Privacy Act (CCPA/CPRA), Virginia Consumer Data Protection Act (VCDPA), Colorado Privacy Act (CPA), Connecticut Data Privacy Act (CTDPA), Utah Consumer Privacy Act (UCPA), and Texas Data Privacy and Security Act (TDPSA).
            </p>
            <p className="text-gray-700 dark:text-gray-300 mb-4">
              If you are a resident of one of these states, you may have the following rights:
            </p>
            <ul className="list-disc list-inside space-y-2 text-gray-700 dark:text-gray-300 mb-4">
              <li><strong>Right to Know/Access:</strong> Request information about the categories of personal data we collect, the purposes for which it is used, and the third parties with whom it is shared.</li>
              <li><strong>Right to Delete:</strong> Request deletion of your personal data, subject to certain exceptions.</li>
              <li><strong>Right to Correct:</strong> Request correction of inaccurate personal data.</li>
              <li><strong>Right to Opt Out:</strong> Request to opt out of the sale or sharing of personal data (we do not sell personal data).</li>
              <li><strong>Right to Data Portability:</strong> Request a copy of your personal data in a portable format.</li>
              <li><strong>Right to Non-Discrimination:</strong> You will not be penalized for exercising your privacy rights.</li>
            </ul>
            <p className="text-gray-700 dark:text-gray-300">
              To exercise these rights, please contact us at info@grindtestprep.com. We may need to verify your identity before fulfilling your request.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">California Privacy Rights (CCPA/CPRA)</h2>
            <p className="text-gray-700 dark:text-gray-300 mb-4">
              If you are a California resident, you have additional rights under the California Consumer Privacy Act, as amended by the CPRA:
            </p>
            <ul className="list-disc list-inside space-y-3 text-gray-700 dark:text-gray-300 mb-4">
              <li><strong>Categories of Information Collected:</strong> Identifiers (name, email), commercial information (billing and subscription history), internet activity (usage data), and geolocation (if collected).</li>
              <li><strong>Purposes of Collection:</strong> To provide services, manage subscriptions, process payments, improve our Services, and comply with legal obligations.</li>
              <li><strong>Disclosure:</strong> We disclose data only to service providers such as Stripe for payment processing, hosting, and analytics.</li>
              <li><strong>Sale or Sharing:</strong> We do not sell personal information. We do not share personal information for cross-context behavioral advertising.</li>
              <li><strong>Children's Data:</strong> We do not knowingly collect or sell personal data of users under 16.</li>
            </ul>
            <p className="text-gray-700 dark:text-gray-300">
              California residents may designate an authorized agent to submit requests on their behalf. Requests can be submitted by emailing info@grindtestprep.com.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Changes to this Policy</h2>
            <p className="text-gray-700 dark:text-gray-300">
              We may update this Privacy Policy from time to time. We will post any changes on this page and update the date above. Continued use of the Services after changes take effect constitutes acceptance.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Contact Us</h2>
            <p className="text-gray-700 dark:text-gray-300">
              If you have any questions about this Privacy Policy or wish to exercise your state privacy rights, please contact us at:
            </p>
            <p className="mt-4 text-gray-700 dark:text-gray-300">
              <strong>Email:</strong> info@grindtestprep.com
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}