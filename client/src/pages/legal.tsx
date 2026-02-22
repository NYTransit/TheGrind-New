import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";

export default function Legal() {
  return (
    <div className="min-h-screen bg-white dark:bg-gray-900">
      {/* Header */}
      <div className="border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <Link to="/">
            <Button variant="ghost" size="sm" className="mb-4" data-testid="button-back">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Home
            </Button>
          </Link>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            Legal
          </h1>
          <p className="text-gray-600 dark:text-gray-300 mt-2">
            Effective Date: August 1, 2025
          </p>
          <p className="text-gray-600 dark:text-gray-300">
            Contact: info@grindtestprep.com
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Terms of Service */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
            Terms of Service
          </h2>
          
          <div className="prose prose-gray dark:prose-invert max-w-none">
            <p className="text-gray-700 dark:text-gray-300 mb-6">
              Welcome to The Grind, an AI-powered SAT prep platform. By using The Grind's website, mobile application, or services, you agree to the following terms:
            </p>

            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">1. Eligibility</h3>
                <p className="text-gray-700 dark:text-gray-300">
                  You must be at least 15 years old to create an account and use The Grind.
                </p>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">2. Account Registration</h3>
                <p className="text-gray-700 dark:text-gray-300">
                  You agree to provide accurate and complete information during registration and to keep your account secure. You are responsible for all activity under your account.
                </p>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">3. License & Use</h3>
                <p className="text-gray-700 dark:text-gray-300">
                  We grant you a limited, non-exclusive, non-transferable license to use The Grind for personal, non-commercial SAT preparation.
                </p>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">4. Prohibited Conduct</h3>
                <p className="text-gray-700 dark:text-gray-300 mb-2">You may not:</p>
                <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-1">
                  <li>Share or resell your account</li>
                  <li>Attempt to copy, scrape, or reverse-engineer our platform or questions</li>
                  <li>Use The Grind for any unlawful purpose</li>
                </ul>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">5. AI-Generated Content</h3>
                <p className="text-gray-700 dark:text-gray-300">
                  Our platform uses AI to generate practice questions. While we strive for accuracy, we make no guarantees as to completeness or error-free content.
                </p>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">6. Payments & Subscriptions</h3>
                <p className="text-gray-700 dark:text-gray-300">
                  Subscription fees are billed as disclosed at purchase. All fees are non-refundable unless required by law.
                </p>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">7. Disclaimer</h3>
                <p className="text-gray-700 dark:text-gray-300">
                  The Grind is not affiliated with the College Board or any official SAT program. All trademarks remain the property of their respective owners.
                </p>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">8. Limitation of Liability</h3>
                <p className="text-gray-700 dark:text-gray-300">
                  The Grind is provided "as-is" without warranties. We are not liable for damages arising from use or inability to use the service.
                </p>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">9. Termination</h3>
                <p className="text-gray-700 dark:text-gray-300">
                  We reserve the right to suspend or terminate your account for violations of these terms.
                </p>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">10. Changes</h3>
                <p className="text-gray-700 dark:text-gray-300">
                  We may update these terms at any time, with updates posted on this page. Continued use after changes means you accept them.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Privacy Policy */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
            Privacy Policy
          </h2>
          
          <div className="prose prose-gray dark:prose-invert max-w-none">
            <p className="text-gray-700 dark:text-gray-300 mb-6">
              This policy explains how The Grind collects, uses, and protects your information.
            </p>

            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">1. Information We Collect</h3>
                <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-1">
                  <li>Name, email, school, SAT test date, and grade level when you register</li>
                  <li>SAT practice data and responses to questions</li>
                  <li>Basic device and browser information for security and analytics</li>
                </ul>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">2. Minors</h3>
                <p className="text-gray-700 dark:text-gray-300">
                  The Grind is designed for users 15 and older and does not knowingly collect personal information from children under 15 in compliance with COPPA.
                </p>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">3. How We Use Your Information</h3>
                <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-1">
                  <li>To personalize your learning experience</li>
                  <li>To track your progress and performance</li>
                  <li>To communicate with you about your account and services</li>
                </ul>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">4. Data Sharing</h3>
                <p className="text-gray-700 dark:text-gray-300">
                  We do not sell your personal information. We may share it with trusted service providers who help operate The Grind, under confidentiality agreements.
                </p>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">5. Data Security</h3>
                <p className="text-gray-700 dark:text-gray-300">
                  We use industry-standard measures to protect your information, but no method is 100% secure.
                </p>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">6. Cookies & Analytics</h3>
                <p className="text-gray-700 dark:text-gray-300">
                  We use cookies and analytics tools to improve the platform experience. You can disable cookies in your browser settings.
                </p>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">7. Your Rights</h3>
                <p className="text-gray-700 dark:text-gray-300">
                  You may request to view, update, or delete your account and data by contacting info@grindtestprep.com.
                </p>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">8. Changes to this Policy</h3>
                <p className="text-gray-700 dark:text-gray-300">
                  We may update this Privacy Policy at any time. Updates will be posted on this page with a new effective date.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Footer */}
        <div className="border-t border-gray-200 dark:border-gray-700 pt-8 text-center">
          <p className="text-gray-500 dark:text-gray-400 text-sm">
            © 2025 The Grind Inc. All rights reserved. Not affiliated with the College Board.
          </p>
        </div>
      </div>
    </div>
  );
}