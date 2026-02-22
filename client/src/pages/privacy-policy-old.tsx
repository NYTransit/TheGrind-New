import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

export default function PrivacyPolicy() {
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
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Privacy Policy</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">Effective Date: July 29, 2025</p>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="prose prose-gray dark:prose-invert max-w-none">
          <p className="text-lg text-gray-700 dark:text-gray-300 mb-8">
            The Grind ("we," "us," "our") respects your privacy. This Privacy Policy explains how we collect, use, and protect your information when you use our website, mobile app, content, products, and services (collectively, the "Platform").
          </p>
          
          <p className="text-gray-700 dark:text-gray-300 mb-8">
            By using The Grind, you agree to the terms of this Privacy Policy.
          </p>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">1. Information We Collect</h2>
            <p className="text-gray-700 dark:text-gray-300 mb-4">We collect the following types of information:</p>
            <ul className="list-disc list-inside space-y-2 text-gray-700 dark:text-gray-300">
              <li><strong>Account Information:</strong> First name, last name, email address, test date, grade level, and school.</li>
              <li><strong>Usage Data:</strong> Information about your interactions with the Platform, such as practice question responses, streaks, XP, and progress metrics.</li>
              <li><strong>Device and Technical Data:</strong> IP address, browser type, device information, and operating system.</li>
              <li><strong>Payment Information:</strong> Processed by secure third-party payment processors; we do not store your full credit card number.</li>
            </ul>
          </section>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">2. How We Use Your Information</h2>
            <p className="text-gray-700 dark:text-gray-300 mb-4">We use your information to:</p>
            <ul className="list-disc list-inside space-y-2 text-gray-700 dark:text-gray-300">
              <li>Provide, maintain, and improve the Platform</li>
              <li>Personalize your learning experience</li>
              <li>Process payments and manage subscriptions</li>
              <li>Send you account updates and important notices</li>
              <li>Monitor usage for security, quality control, and analytics</li>
            </ul>
          </section>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">3. Sharing of Information</h2>
            <p className="text-gray-700 dark:text-gray-300 mb-4">We do not sell your personal information. We may share data:</p>
            <ul className="list-disc list-inside space-y-2 text-gray-700 dark:text-gray-300">
              <li>With service providers who help operate the Platform (such as payment processors and hosting providers)</li>
              <li>If required by law or legal process</li>
              <li>To protect the safety, rights, or property of The Grind, our users, or the public</li>
            </ul>
          </section>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">4. Data Retention</h2>
            <p className="text-gray-700 dark:text-gray-300">
              We keep your personal information only for as long as necessary to provide the Platform and comply with legal obligations.
            </p>
          </section>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">5. Your Rights</h2>
            <p className="text-gray-700 dark:text-gray-300">
              You may request access to, correction of, or deletion of your personal information by emailing{" "}
              <a href="mailto:info@grindtestprep.com" className="text-blue-600 dark:text-blue-400 hover:underline">
                info@grindtestprep.com
              </a>
              . We will respond within a reasonable timeframe.
            </p>
          </section>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">6. Security</h2>
            <p className="text-gray-700 dark:text-gray-300">
              We use reasonable administrative, technical, and physical measures to protect your information. However, no system is 100% secure.
            </p>
          </section>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">7. Children's Privacy</h2>
            <p className="text-gray-700 dark:text-gray-300">
              The Grind is intended for users age 15 and older. We do not knowingly collect personal information from anyone under 15. If we learn that we have collected personal information from a child under 15, we will delete it.
            </p>
          </section>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">8. International Users</h2>
            <p className="text-gray-700 dark:text-gray-300">
              If you access the Platform from outside the United States, you consent to the transfer and processing of your information in the United States.
            </p>
          </section>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">9. Changes to this Privacy Policy</h2>
            <p className="text-gray-700 dark:text-gray-300">
              We may update this Privacy Policy from time to time. If we make material changes, we will notify you by posting the updated policy on our site. Your continued use of the Platform after changes are posted means you accept those changes.
            </p>
          </section>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">10. Contact Us</h2>
            <p className="text-gray-700 dark:text-gray-300">
              If you have any questions about this Privacy Policy, email:{" "}
              <a href="mailto:info@grindtestprep.com" className="text-blue-600 dark:text-blue-400 hover:underline">
                info@grindtestprep.com
              </a>
            </p>
          </section>

          <hr className="my-8 border-gray-200 dark:border-gray-700" />

          <div className="text-center text-gray-600 dark:text-gray-400 mt-12">
            <p>© 2025 The Grind Inc. All Rights Reserved.</p>
          </div>
        </div>
      </div>
    </div>
  );
}