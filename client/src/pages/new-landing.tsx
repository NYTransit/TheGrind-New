import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import { 
  Brain, 
  Target, 
  Zap, 
  Trophy, 
  CheckCircle, 
  Clock,
  TrendingUp,
  Users,
  BarChart3,
  Star,
  Smartphone,
  BookOpen,
  ArrowRight,
  ExternalLink,
  Shield,
  Play,
  Lightbulb,
  Calendar,
  Award
} from "lucide-react";
import { SiInstagram, SiTiktok, SiX } from "react-icons/si";

// Import the logo
// Logo removed during cleanup - using placeholder
const logoImage = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='12' fill='%236366f1'/%3E%3Ctext x='32' y='40' text-anchor='middle' fill='white' font-size='24' font-weight='bold'%3ETG%3C/text%3E%3C/svg%3E";

// Logo component
const LogoComponent = () => (
  <div className="flex items-center space-x-3">
    <img 
      src="/square-logo.png" 
      alt="The Grind Logo" 
      className="h-10 w-auto"
      data-testid="img-logo"
    />
    <span className="text-xl font-bold text-gray-900 dark:text-white">The Grind</span>
  </div>
);

export default function NewLanding() {
  return (
    <div className="min-h-screen bg-white dark:bg-gray-900">
      {/* Navigation */}
      <nav className="border-b border-gray-200 dark:border-gray-700 bg-white/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <LogoComponent />
            <div className="flex items-center space-x-3">
              <Link to="/auth/signin">
                <Button variant="ghost" size="sm" data-testid="button-log-back-in">
                  Log Back In
                </Button>
              </Link>
              <Link to="/auth/signup">
                <Button 
                  size="sm" 
                  className="bg-primary hover:bg-primary/90 text-white"
                  data-testid="button-start-practice"
                >
                  Start Free Practice
                </Button>
              </Link>
              <a href="https://grindtestprep.com/auth/signup-subscription?plan=discount">
                <Button 
                  size="sm" 
                  className="bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-semibold px-3 py-2 animate-pulse shadow-lg border-2 border-orange-300"
                  data-testid="button-get-50-off"
                  style={{
                    animation: 'flash 1.5s infinite'
                  }}
                >
                  <span>Get 50% Off Now</span>
                  <span className="ml-1 font-bold">$49</span>
                </Button>
              </a>
            </div>
          </div>
        </div>
      </nav>



      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-white via-blue-50/30 to-orange-50/20 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            {/* Left Column - Text Content */}
            <div className="text-center lg:text-left">
              <h1 
                className="text-4xl sm:text-5xl lg:text-6xl font-bold text-gray-900 dark:text-white mb-4 leading-tight"
                data-testid="text-headline"
              >
                Slay the SAT,<br />
                <span className="text-primary">Your Way</span>
              </h1>
              
              <p 
                className="text-xl text-gray-600 dark:text-gray-300 mb-6 max-w-2xl"
                data-testid="text-subheadline"
              >
                AI-powered, gamified, and built for your schedule—so you can crush your target score, earn serious bragging rights, and get into the school you've been dreaming about.
              </p>

              <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start mb-8">
                <Link to="/auth/signup">
                  <Button 
                    size="lg" 
                    className="bg-primary hover:bg-primary/90 text-white px-8 py-4 text-lg font-semibold"
                    data-testid="button-start-free-practice"
                  >
                    Start Free Practice
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </Button>
                </Link>
                <Button 
                  variant="outline" 
                  size="lg"
                  className="px-8 py-4 text-lg"
                  data-testid="button-see-how-it-works"
                  onClick={() => {
                    const section = document.getElementById('how-it-works');
                    section?.scrollIntoView({ behavior: 'smooth' });
                  }}
                >
                  <Play className="mr-2 h-5 w-5" />
                  See How It Works
                </Button>
              </div>
            </div>

            {/* Right Column - Product Mockup */}
            <div className="relative">
              <div className="relative z-10">
                {/* Desktop Mockup */}
                <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 p-6 mb-8">
                  <div className="flex items-center space-x-2 mb-4">
                    <div className="w-3 h-3 bg-red-400 rounded-full"></div>
                    <div className="w-3 h-3 bg-yellow-400 rounded-full"></div>
                    <div className="w-3 h-3 bg-green-400 rounded-full"></div>
                  </div>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-bold text-gray-900 dark:text-white">Diagnostic</h3>
                      <Badge className="bg-primary/10 text-primary">Session 1</Badge>
                    </div>
                    <div className="text-center py-8">
                      <div className="text-4xl font-bold text-primary mb-2">1320</div>
                      <div className="text-sm text-gray-600 dark:text-gray-400">Projected Score</div>
                      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 mt-4">
                        <div className="bg-primary h-2 rounded-full w-3/4"></div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Mobile Mockup - Leaderboard */}
                <div className="absolute -bottom-4 -right-4 bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700 p-4 w-48">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-gray-900 dark:text-white">Leaderboard</span>
                      <Trophy className="h-4 w-4 text-secondary" />
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-gray-600 dark:text-gray-400">🔥 RedBoard</span>
                        <span className="font-semibold text-secondary">918</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-gray-600 dark:text-gray-400">⚡ Melissa</span>
                        <span className="font-semibold">1021</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-gray-600 dark:text-gray-400">🎯 Landisa</span>
                        <span className="font-semibold">844</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Proof Strip - horizontal layout */}
              <div className="mt-6 grid grid-cols-2 gap-3">
                <div className="flex items-center text-sm font-medium text-gray-700 dark:text-gray-300">
                  <CheckCircle className="h-4 w-4 text-accent mr-2 flex-shrink-0" />
                  <span>10,000+ practice questions</span>
                </div>
                <div className="flex items-center text-sm font-medium text-gray-700 dark:text-gray-300">
                  <CheckCircle className="h-4 w-4 text-accent mr-2 flex-shrink-0" />
                  <span>Digital SAT aligned</span>
                </div>
                <div className="flex items-center text-sm font-medium text-gray-700 dark:text-gray-300">
                  <CheckCircle className="h-4 w-4 text-accent mr-2 flex-shrink-0" />
                  <span>20 SAT subcategories</span>
                </div>
                <div className="flex items-center text-sm font-medium text-gray-700 dark:text-gray-300">
                  <CheckCircle className="h-4 w-4 text-accent mr-2 flex-shrink-0" />
                  <span>No tutors required</span>
                </div>
              </div>

              {/* Background decorations */}
              <div className="absolute -top-4 -left-4 w-24 h-24 bg-secondary/20 rounded-full blur-xl"></div>
              <div className="absolute -bottom-8 -left-8 w-32 h-32 bg-accent/20 rounded-full blur-xl"></div>
            </div>
          </div>
        </div>
      </section>

      {/* Social Proof Band - moved up higher */}
      <section className="bg-secondary text-white py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p className="text-xl font-bold" data-testid="text-social-proof">
            🎯 Early users improved an average of 120+ points in 4 weeks
          </p>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-8 bg-white dark:bg-gray-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-6">
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-3">
              How It Works
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
              Three simple steps to SAT success
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
            {/* Step 1 */}
            <div className="text-center group relative">
              <div className="w-24 h-24 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-3 group-hover:scale-105 transition-all duration-200 shadow-lg">
                <Clock className="h-12 w-12 text-blue-600 dark:text-blue-400" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                Determine Your Baseline
              </h3>
              <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed">
                12-minute quiz finds your baseline and areas for growth.
              </p>
              
              {/* Arrow after step 1 */}
              <div className="hidden md:block absolute top-12 -right-4 z-10">
                <ArrowRight className="h-6 w-6 text-gray-400 dark:text-gray-500" />
              </div>
            </div>

            {/* Step 2 */}
            <div className="text-center group relative">
              <div className="w-24 h-24 bg-orange-100 dark:bg-orange-900/30 rounded-full flex items-center justify-center mx-auto mb-3 group-hover:scale-105 transition-all duration-200 shadow-lg">
                <Zap className="h-12 w-12 text-orange-600 dark:text-orange-400" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                Train Smarter
              </h3>
              <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed">
                Daily Drop gives 5-minute drills at your level.
              </p>
              
              {/* Arrow after step 2 */}
              <div className="hidden md:block absolute top-12 -right-4 z-10">
                <ArrowRight className="h-6 w-6 text-gray-400 dark:text-gray-500" />
              </div>
            </div>

            {/* Step 3 */}
            <div className="text-center group">
              <div className="w-24 h-24 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-3 group-hover:scale-105 transition-all duration-200 shadow-lg">
                <Trophy className="h-12 w-12 text-green-600 dark:text-green-400" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                Win the SAT
              </h3>
              <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed">
                Track streaks, points, and your projected score.
              </p>
            </div>
          </div>

          {/* CTA after How It Works */}
          <div className="text-center mt-8">
            <Link to="/auth/signup">
              <Button 
                size="lg" 
                className="bg-primary hover:bg-primary/90 text-white px-8 py-4 text-lg font-semibold"
                data-testid="button-start-practice-after-steps"
              >
                Start Free Practice
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="py-10 bg-muted/30 dark:bg-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-4">
              Everything You Need to Succeed
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {/* Feature 1 */}
            <Card className="group hover:shadow-lg transition-shadow">
              <CardContent className="p-6">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center mb-4 shadow-lg">
                  <Brain className="h-7 w-7 text-white" />
                </div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                  Adaptive Practice
                </h3>
                <p className="text-gray-600 dark:text-gray-300">
                  Levels tuned from 500 to 760
                </p>
              </CardContent>
            </Card>

            {/* Feature 2 */}
            <Card className="group hover:shadow-lg transition-shadow">
              <CardContent className="p-6">
                <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl flex items-center justify-center mb-4 shadow-lg">
                  <Calendar className="h-7 w-7 text-white" />
                </div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                  Daily Drops
                </h3>
                <p className="text-gray-600 dark:text-gray-300">
                  Fresh, AI-generated sets every day
                </p>
              </CardContent>
            </Card>

            {/* Feature 3 */}
            <Card className="group hover:shadow-lg transition-shadow">
              <CardContent className="p-6">
                <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-green-600 rounded-xl flex items-center justify-center mb-4 shadow-lg">
                  <BarChart3 className="h-7 w-7 text-white" />
                </div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                  Progress Tracking
                </h3>
                <p className="text-gray-600 dark:text-gray-300">
                  Projected score, streaks, and XP
                </p>
              </CardContent>
            </Card>

            {/* Feature 4 */}
            <Card className="group hover:shadow-lg transition-shadow">
              <CardContent className="p-6">
                <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center mb-4 shadow-lg">
                  <Award className="h-7 w-7 text-white" />
                </div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                  Streaks & XP
                </h3>
                <p className="text-gray-600 dark:text-gray-300">
                  Stay consistent, earn perks
                </p>
              </CardContent>
            </Card>

            {/* Feature 5 */}
            <Card className="group hover:shadow-lg transition-shadow">
              <CardContent className="p-6">
                <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-xl flex items-center justify-center mb-4 shadow-lg">
                  <Users className="h-7 w-7 text-white" />
                </div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                  Friends & Leaderboard
                </h3>
                <p className="text-gray-600 dark:text-gray-300">
                  Compete with study buddies
                </p>
              </CardContent>
            </Card>

            {/* Feature 6 */}
            <Card className="group hover:shadow-lg transition-shadow">
              <CardContent className="p-6">
                <div className="w-12 h-12 bg-gradient-to-br from-yellow-500 to-yellow-600 rounded-xl flex items-center justify-center mb-4 shadow-lg">
                  <Lightbulb className="h-7 w-7 text-white" />
                </div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                  Explanations
                </h3>
                <p className="text-gray-600 dark:text-gray-300">
                  Every question includes a "why"
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>



      {/* Pricing */}
      <section className="py-16 bg-white dark:bg-gray-900">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="text-center mb-8">
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-4">
              Choose your plan
            </h2>
            <p className="text-xl text-slate-600 dark:text-slate-400">
              Start free. Upgrade anytime.
            </p>
          </div>

          {/* Special Offer Banner */}
          <div className="mb-12 relative overflow-hidden">
            <div className="bg-gradient-to-r from-[#F59E0B] via-[#F97316] to-[#F59E0B] rounded-2xl p-8 cursor-pointer group hover:shadow-2xl transition-all duration-300 relative">
              {/* Animated background pattern */}
              <div className="absolute inset-0 opacity-10">
                <div className="absolute top-4 left-4 w-8 h-8 bg-white rounded-full animate-pulse"></div>
                <div className="absolute top-12 right-8 w-6 h-6 bg-white rounded-full animate-pulse delay-1000"></div>
                <div className="absolute bottom-8 left-12 w-4 h-4 bg-white rounded-full animate-pulse delay-2000"></div>
              </div>
              
              {/* 50% OFF Badge */}
              <div className="absolute -top-3 -right-3 bg-red-600 text-white px-6 py-3 rounded-full font-bold text-lg transform rotate-12 shadow-xl">
                <div className="relative">
                  <span className="relative z-10">50% OFF</span>
                  <div className="absolute inset-0 bg-red-600 rounded-full animate-ping opacity-75"></div>
                </div>
              </div>

              <div className="text-center text-white relative z-10">
                {/* Main headline */}
                <h3 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2">
                  Get 12 Months for Just 
                  <span className="text-6xl sm:text-7xl lg:text-8xl font-black block text-yellow-200 drop-shadow-lg">
                    $49
                  </span>
                </h3>
                
                {/* Subheading */}
                <p className="text-lg sm:text-xl mb-4 font-semibold">
                  Save 50% and lock in your best SAT prep deal
                </p>
                
                {/* Countdown Timer */}
                <div className="flex items-center justify-center gap-2 mb-6">
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                  </svg>
                  <span className="text-sm font-semibold">Ends in 14 days</span>
                </div>

                {/* Price comparison */}
                <div className="flex items-center justify-center gap-4 mb-6">
                  <span className="text-white/70 line-through text-xl font-semibold">
                    $99
                  </span>
                  <span className="text-2xl font-bold">
                    →
                  </span>
                  <span className="text-yellow-200 font-bold text-2xl">
                    $49
                  </span>
                </div>

                {/* CTA Button */}
                <Link to="/auth/signup-subscription?plan=discount">
                  <Button 
                    className="bg-white hover:bg-gray-100 text-[#F59E0B] px-8 py-4 rounded-xl font-bold text-lg transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105 animate-pulse"
                    data-testid="button-special-offer"
                  >
                    Get 50% Off Now
                  </Button>
                </Link>
              </div>
            </div>
          </div>

          {/* Pricing Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            {/* Free Trial Card */}
            <div 
              className="bg-[#F6F8FF] dark:bg-gray-800 rounded-2xl p-8 text-center transition-all duration-200 hover:transform hover:-translate-y-1 hover:shadow-lg group flex flex-col"
              data-testid="card-free-trial"
            >
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
                Free Trial
              </h3>
              <p className="text-slate-600 dark:text-slate-300 mb-6 leading-relaxed flex-grow">
                Get started today. No credit card required.
              </p>
              <Link to="/auth/signup">
                <Button 
                  className="w-full bg-[#1E40AF] hover:bg-[#1E40AF]/90 text-white py-3 px-6 rounded-xl font-semibold transition-all duration-200 group-hover:bg-[#1E40AF]/95"
                  data-testid="button-start-free"
                >
                  Start free
                </Button>
              </Link>
            </div>

            {/* Monthly Card */}
            <div 
              className="bg-[#F6F8FF] dark:bg-gray-800 rounded-2xl p-8 text-center transition-all duration-200 hover:transform hover:-translate-y-1 hover:shadow-lg group flex flex-col"
              data-testid="card-monthly"
            >
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
                $24.99 / month
              </h3>
              <p className="text-slate-600 dark:text-slate-300 mb-6 leading-relaxed flex-grow">
                Full access to questions, daily drops, and baselines. Cancel anytime.
              </p>
              <Link to="/auth/signup-subscription?plan=monthly">
                <Button 
                  className="w-full bg-[#1E40AF] hover:bg-[#1E40AF]/90 text-white py-3 px-6 rounded-xl font-semibold transition-all duration-200 group-hover:bg-[#1E40AF]/95"
                  data-testid="button-choose-monthly"
                >
                  Choose monthly
                </Button>
              </Link>
            </div>

            {/* Annual Card - Hero */}
            <div 
              className="bg-white dark:bg-gray-900 border-2 border-[#1E40AF] rounded-2xl p-8 text-center relative transition-all duration-200 hover:transform hover:-translate-y-1 hover:shadow-2xl group shadow-lg shadow-blue-500/20 flex flex-col"
              data-testid="card-annual"
            >
              {/* Best Value Badge */}
              <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                <Badge className="bg-[#1E40AF] text-white px-4 py-1 text-sm font-semibold">
                  Best value
                </Badge>
              </div>
              
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4 mt-2">
                $99 / year
              </h3>
              <p className="text-slate-600 dark:text-slate-300 mb-6 leading-relaxed flex-grow">
                Save 67% vs. monthly. One payment for 12 months of access.
              </p>
              <Link to="/auth/signup-subscription?plan=annual">
                <Button 
                  className="w-full bg-[#1E40AF] hover:bg-[#1E40AF]/90 text-white py-3 px-6 rounded-xl font-semibold transition-all duration-200 group-hover:bg-[#1E40AF]/95"
                  data-testid="button-choose-annual"
                >
                  Choose annual
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Parents Section */}
      <section className="py-16 bg-white dark:bg-gray-900">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
            Peace of Mind for Parents
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-xl flex items-center justify-center mb-3 shadow-lg">
                <Shield className="h-7 w-7 text-white" />
              </div>
              <span className="text-sm text-gray-600 dark:text-gray-300">Safe for teens 15+</span>
            </div>
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 bg-gradient-to-br from-red-500 to-red-600 rounded-xl flex items-center justify-center mb-3 shadow-lg">
                <ExternalLink className="h-7 w-7 text-white" />
              </div>
              <span className="text-sm text-gray-600 dark:text-gray-300">No ads</span>
            </div>
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center mb-3 shadow-lg">
                <Shield className="h-7 w-7 text-white" />
              </div>
              <span className="text-sm text-gray-600 dark:text-gray-300">No data resale</span>
            </div>
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 bg-gradient-to-br from-violet-500 to-violet-600 rounded-xl flex items-center justify-center mb-3 shadow-lg">
                <Clock className="h-7 w-7 text-white" />
              </div>
              <span className="text-sm text-gray-600 dark:text-gray-300">Study time controls</span>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Preview */}
      <section className="py-14 bg-muted/30 dark:bg-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-center text-gray-900 dark:text-white mb-10">
            Frequently Asked Questions
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card>
              <CardContent className="p-6">
                <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
                  How close is this to the digital SAT?
                </h3>
                <p className="text-gray-600 dark:text-gray-300 text-sm">
                  Our questions are aligned with the official digital SAT format and difficulty levels.
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
                  What is a Daily Drop?
                </h3>
                <p className="text-gray-600 dark:text-gray-300 text-sm">
                  A personalized set of 5-8 questions delivered daily, targeting your specific growth areas.
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
                  Do I need a tutor?
                </h3>
                <p className="text-gray-600 dark:text-gray-300 text-sm">
                  Nope! Our AI adapts to your learning style and provides personalized instruction.
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
                  Can I use this on my phone?
                </h3>
                <p className="text-gray-600 dark:text-gray-300 text-sm">
                  Yes! The Grind works perfectly on mobile, tablet, and desktop.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-6">
            <div>
              <LogoComponent />
              <p className="text-gray-400 text-sm mt-4">
                AI-powered SAT prep built for your success.
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Legal</h4>
              <div className="space-y-2 text-sm text-gray-400">
                <Link to="/terms-of-service">
                  <span className="hover:text-white transition-colors">Terms</span>
                </Link>
                <br />
                <Link to="/privacy-policy">
                  <span className="hover:text-white transition-colors">Privacy</span>
                </Link>
              </div>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Contact</h4>
              <p className="text-sm text-gray-400">
                <a href="mailto:info@grindtestprep.com?subject=Questions from the home page&body=Here where I can use some help" className="hover:text-white transition-colors">
                  info@grindtestprep.com
                </a>
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Follow Us</h4>
              <div className="flex space-x-4">
                <a href="https://www.instagram.com/grindtestprep/" target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-white transition-colors" data-testid="link-instagram">
                  <SiInstagram className="h-5 w-5" />
                </a>
                <a href="https://www.tiktok.com/@grindtestprep" target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-white transition-colors" data-testid="link-tiktok">
                  <SiTiktok className="h-5 w-5" />
                </a>
                <a href="https://x.com/grindtestprep" target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-white transition-colors" data-testid="link-x">
                  <SiX className="h-5 w-5" />
                </a>
              </div>
            </div>
          </div>
          <div className="border-t border-gray-800 pt-6 text-center text-sm text-gray-400">
            <div>© 2025 The Grind. All rights reserved. Not affiliated with College Board</div>
          </div>
        </div>
      </footer>
    </div>
  );
}