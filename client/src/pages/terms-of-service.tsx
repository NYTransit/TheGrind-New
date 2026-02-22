import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

export default function TermsOfService() {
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
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Terms of Service</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">Last Updated: August 2025</p>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="prose prose-gray dark:prose-invert max-w-none">
          
          {/* Summary Box */}
          <div className="bg-blue-50 dark:bg-blue-900/20 border-l-4 border-blue-400 p-6 mb-8 rounded-r-lg">
            <h3 className="text-lg font-semibold text-blue-800 dark:text-blue-200 mb-3">Summary of Key Payment Terms</h3>
            <p className="text-blue-700 dark:text-blue-300 text-sm leading-relaxed">
              Subscriptions renew automatically each billing cycle (monthly or annually) until canceled. Free trials convert to paid subscriptions at the end of the trial unless canceled beforehand. Cancellations take effect at the end of the current billing period, and access continues until then. All payments are non-refundable. We do not prorate for partial months or unused time, except where required by law. Subscription changes (upgrades or downgrades) take effect at the start of the next billing cycle.
            </p>
          </div>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Eligibility</h2>
            <p className="text-gray-700 dark:text-gray-300">
              You must be at least 15 years old to use the Services. By using the Services, you represent that you meet this requirement.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Accounts</h2>
            <p className="text-gray-700 dark:text-gray-300">
              You are responsible for maintaining the confidentiality of your account and for all activities under it. You agree to provide accurate information and keep it up to date.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Use of the Services</h2>
            <p className="text-gray-700 dark:text-gray-300">
              You may use the Services only for lawful purposes and in accordance with these Terms. You agree not to misuse, copy, or reverse engineer any part of the Services.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Intellectual Property</h2>
            <p className="text-gray-700 dark:text-gray-300">
              All content and software associated with The Grind is owned by or licensed to us and is protected by applicable laws. You may not use our trademarks or materials without our prior written consent.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Billing and Payments</h2>
            <p className="text-gray-700 dark:text-gray-300">
              By purchasing a subscription to The Grind, you agree to pay the fees displayed at checkout. Subscriptions are billed automatically in advance on a recurring basis (monthly or annually, depending on the plan selected) until canceled. You authorize us and our payment processor (Stripe) to charge your designated payment method on a recurring basis for all applicable fees and taxes.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Free Trials</h2>
            <p className="text-gray-700 dark:text-gray-300">
              If you begin with a free trial, your subscription will automatically convert to a paid plan at the end of the trial period unless you cancel before the trial ends. You will be charged at the start of the paid subscription term using the payment method on file.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Cancellations</h2>
            <p className="text-gray-700 dark:text-gray-300">
              You may cancel your subscription at any time by using the "Manage" link in your account settings. Cancellations take effect at the end of the current billing cycle. You will retain access through the paid period you have already completed.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Refunds</h2>
            <p className="text-gray-700 dark:text-gray-300">
              All payments are non-refundable. We do not provide partial or pro-rated refunds for unused time, downgrades, or cancellations, except where required by law.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Subscription Changes</h2>
            <p className="text-gray-700 dark:text-gray-300">
              You may upgrade or downgrade your subscription at any time through your account settings. Changes take effect at the start of the next billing cycle. We do not prorate charges or credits for partial months.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Failure to Pay</h2>
            <p className="text-gray-700 dark:text-gray-300">
              If we are unable to process payment when due, your account may be suspended or terminated. You remain responsible for all amounts owed until payment is received.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">School and Volume Licenses</h2>
            <p className="text-gray-700 dark:text-gray-300">
              If you access The Grind through a school or other organization that has purchased a volume license, the billing, payment, cancellation, and refund provisions above do not apply. Your access is governed by the agreement between The Grind and the purchasing organization.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Termination</h2>
            <p className="text-gray-700 dark:text-gray-300">
              We may suspend or terminate your account if you violate these Terms. You may stop using the Services at any time.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Disclaimers</h2>
            <p className="text-gray-700 dark:text-gray-300">
              The Services are provided "as is" without warranties of any kind. We do not guarantee score improvements or admission outcomes.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Limitation of Liability</h2>
            <p className="text-gray-700 dark:text-gray-300">
              To the fullest extent permitted by law, we are not liable for indirect, incidental, or consequential damages arising from your use of the Services.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Governing Law</h2>
            <p className="text-gray-700 dark:text-gray-300">
              These Terms are governed by the laws of the State of New York, without regard to conflict of law provisions.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Changes to Terms</h2>
            <p className="text-gray-700 dark:text-gray-300">
              We may update these Terms from time to time. We will notify you of changes by posting the new Terms on this page and updating the date above. Continued use of the Services after changes take effect constitutes acceptance.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Contact Us</h2>
            <p className="text-gray-700 dark:text-gray-300">
              If you have questions about these Terms, please contact us at:
            </p>
            <p className="mt-4 text-gray-700 dark:text-gray-300">
              <strong>Email:</strong> support@grindtestprep.com
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}