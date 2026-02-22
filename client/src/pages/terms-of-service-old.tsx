import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

export default function TermsOfService() {
  const { isAuthenticated } = useAuth();
  const backPath = isAuthenticated ? "/" : "/auth/signup";
  const backLabel = isAuthenticated ? "Back to Home" : "Back to Signup";

  return (
    <div className="min-h-screen bg-white dark:bg-gray-900">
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
          <p className="text-gray-600 dark:text-gray-400 mt-2">Effective Date: July 29, 2025</p>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="prose prose-gray dark:prose-invert max-w-none">
          <p className="text-lg text-gray-700 dark:text-gray-300 mb-8">
            Welcome to The Grind ("we," "us," "our"). These Terms of Service ("Terms") govern your access to and use of our website, mobile app, content, products, and services (collectively, "The Grind" or the "Platform"). By accessing or using The Grind, you agree to be bound by these Terms. If you do not agree, do not use the Platform.
          </p>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">1. Eligibility</h2>
            <p className="text-gray-700 dark:text-gray-300">
              The Grind is intended for users age 15 and older. By using the Platform, you represent and warrant that you meet this age requirement.
            </p>
          </section>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">2. User Accounts and Access</h2>
            <p className="text-gray-700 dark:text-gray-300">
              To use certain features of The Grind, you must create an account. You agree to provide accurate information and to keep it updated. You are responsible for safeguarding your login credentials and for all activity under your account.
            </p>
          </section>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">3. Subscription and Billing</h2>
            <p className="text-gray-700 dark:text-gray-300">
              We offer monthly and annual subscriptions. Fees are billed at the start of each billing cycle. All payments are non-refundable. We may offer a free trial, and continued use after the trial converts to a paid plan unless canceled beforehand.
            </p>
          </section>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">4. Content and License</h2>
            <p className="text-gray-700 dark:text-gray-300">
              All content on The Grind—including AI-generated questions, graphics, gamification systems, baselines, and software—is owned by The Grind Inc. or its licensors. You are granted a limited, non-transferable, non-exclusive license to use the Platform for personal, non-commercial purposes only. You may not copy, distribute, modify, reverse-engineer, or create derivative works from any content without our written permission.
            </p>
          </section>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">5. Prohibited Uses</h2>
            <p className="text-gray-700 dark:text-gray-300 mb-4">You agree not to:</p>
            <ul className="list-disc list-inside space-y-2 text-gray-700 dark:text-gray-300">
              <li>Use the Platform for any unlawful purpose</li>
              <li>Interfere with the operation of the Platform</li>
              <li>Share, resell, or attempt to gain unauthorized access to other accounts</li>
              <li>Use bots, scrapers, or other automated tools to access the Platform</li>
              <li>Impersonate another person or entity</li>
            </ul>
          </section>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">6. AI Content Disclaimer</h2>
            <p className="text-gray-700 dark:text-gray-300">
              The Grind uses artificial intelligence to generate SAT-style questions and personalized learning experiences. While we strive for accuracy, we do not guarantee that all content is free from errors or fully aligned with College Board SAT specifications.
            </p>
          </section>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">7. Termination</h2>
            <p className="text-gray-700 dark:text-gray-300">
              We reserve the right to suspend or terminate your account at any time for violation of these Terms or for any reason we determine necessary to protect our users or business.
            </p>
          </section>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">8. Limitation of Liability</h2>
            <p className="text-gray-700 dark:text-gray-300">
              To the fullest extent permitted by law, The Grind Inc. shall not be liable for any indirect, incidental, consequential, or punitive damages arising out of your use or inability to use the Platform. Our total liability shall not exceed the amount you paid us in the past twelve months.
            </p>
          </section>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">9. No Educational Guarantees</h2>
            <p className="text-gray-700 dark:text-gray-300">
              The Grind does not guarantee any particular SAT score improvement or college admission outcome. Use of the Platform is at your own risk.
            </p>
          </section>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">10. Modification of Terms</h2>
            <p className="text-gray-700 dark:text-gray-300">
              We may update these Terms from time to time. Continued use of The Grind after changes are posted means you accept the revised Terms.
            </p>
          </section>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">11. Governing Law</h2>
            <p className="text-gray-700 dark:text-gray-300">
              These Terms are governed by the laws of the State of New York, without regard to conflict-of-law principles.
            </p>
          </section>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">12. No Affiliation with College Board</h2>
            <p className="text-gray-700 dark:text-gray-300">
              The Grind is an independent test preparation platform. It is not affiliated with, endorsed by, or sponsored by the College Board, which owns the SAT®, PSAT/NMSQT®, and related trademarks. All trademarks are the property of their respective owners.
            </p>
          </section>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">13. Contact Us</h2>
            <p className="text-gray-700 dark:text-gray-300">
              For questions about these Terms, email:{" "}
              <a href="mailto:info@grindtestprep.com" className="text-blue-600 dark:text-blue-400 hover:underline">
                info@grindtestprep.com
              </a>
            </p>
          </section>

          <div className="text-center text-gray-600 dark:text-gray-400 mt-12">
            <p>© 2025 The Grind Inc. All Rights Reserved.</p>
          </div>
        </div>
      </div>
    </div>
  );
}