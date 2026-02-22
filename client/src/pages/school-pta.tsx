import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { ArrowLeft, Mail, Users, Target, Trophy, Brain } from "lucide-react";

export default function SchoolPTA() {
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
            Bulk Licensing for Schools and PTAs
          </h1>
          <p className="text-gray-600 dark:text-gray-300 mt-2">
            Affordable SAT prep solutions for educational institutions
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Introduction */}
        <section className="mb-8">
          <p className="text-lg text-gray-700 dark:text-gray-300 mb-6">
            If you are a school administrator, teacher, or PTA leader looking to prepare your students for the SAT, The Grind offers discounted bulk licensing designed for classrooms, schools, and community groups.
          </p>
          
          <p className="text-gray-700 dark:text-gray-300 mb-8">
            Our AI-powered, mobile-first platform delivers daily, adaptive SAT practice tailored to each student's skill level. With bulk licensing, your students can access the full suite of The Grind's features, including:
          </p>
        </section>

        {/* Features Grid */}
        <section className="mb-8">
          <div className="grid md:grid-cols-2 gap-6 mb-8">
            <div className="bg-gray-50 dark:bg-gray-800 p-6 rounded-lg">
              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Target className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
                    Personalized Diagnostic Test
                  </h3>
                  <p className="text-gray-600 dark:text-gray-300 text-sm">
                    A comprehensive assessment to pinpoint each student's strengths and growth areas across all SAT skill areas.
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 dark:bg-gray-800 p-6 rounded-lg">
              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 bg-green-100 dark:bg-green-900 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Brain className="h-5 w-5 text-green-600 dark:text-green-400" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
                    Daily Question Drops
                  </h3>
                  <p className="text-gray-600 dark:text-gray-300 text-sm">
                    Consistent daily practice that builds skills over time with targeted questions matched to each student's level.
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 dark:bg-gray-800 p-6 rounded-lg">
              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Trophy className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
                    Gamified Learning
                  </h3>
                  <p className="text-gray-600 dark:text-gray-300 text-sm">
                    Streaks, points, and leaderboards keep student motivation high while making SAT prep engaging.
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 dark:bg-gray-800 p-6 rounded-lg">
              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 bg-orange-100 dark:bg-orange-900 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Users className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
                    Group Study & Progress Tracking
                  </h3>
                  <p className="text-gray-600 dark:text-gray-300 text-sm">
                    Classes and teams can study together while educators track progress across all students.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-blue-50 dark:bg-blue-900/20 p-6 rounded-lg">
            <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
              AI-Generated, SAT-Like Questions
            </h3>
            <p className="text-gray-700 dark:text-gray-300">
              Our platform uses advanced AI to generate practice questions that closely match real exam formats and difficulty levels, ensuring students are well-prepared for test day.
            </p>
          </div>
        </section>

        {/* Pricing & Contact */}
        <section className="mb-8">
          <div className="bg-gray-900 dark:bg-gray-800 text-white p-8 rounded-lg">
            <h2 className="text-2xl font-bold mb-4">
              Flexible Pricing for Every Need
            </h2>
            <p className="text-gray-300 mb-6">
              We work with schools and PTAs to make SAT prep affordable and accessible. Whether you need licenses for a single class or your entire school, we can tailor a plan that meets your needs and budget.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 items-start">
              <div className="flex items-center space-x-2">
                <Mail className="h-5 w-5 text-blue-400" />
                <span className="text-gray-300">Contact us for a custom quote</span>
              </div>
            </div>
          </div>
        </section>

        {/* Call to Action */}
        <section className="text-center bg-blue-600 dark:bg-blue-700 text-white p-8 rounded-lg">
          <h2 className="text-2xl font-bold mb-4">
            Ready to Get Started?
          </h2>
          <p className="text-blue-100 mb-6 max-w-2xl mx-auto">
            To learn more about bulk licensing options or request a custom quote for your school or PTA, reach out to our team.
          </p>
          
          <a 
            href="mailto:info@grindtestprep.com"
            className="inline-flex items-center bg-white text-blue-600 px-6 py-3 rounded-lg font-semibold hover:bg-blue-50 transition-colors"
            data-testid="button-contact-email"
          >
            <Mail className="h-5 w-5 mr-2" />
            Email us at info@grindtestprep.com
          </a>
        </section>
      </div>
    </div>
  );
}