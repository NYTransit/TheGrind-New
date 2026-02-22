import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { BookOpen, Users, Award, Zap } from "lucide-react";
// Logo removed during cleanup - using placeholder
const logoImage = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='12' fill='%236366f1'/%3E%3Ctext x='32' y='40' text-anchor='middle' fill='white' font-size='24' font-weight='bold'%3ETG%3C/text%3E%3C/svg%3E";

export default function Splash() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/10 to-secondary/10 dark:from-primary/20 dark:to-secondary/20 flex flex-col">
      {/* Header */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        <div className="text-center mb-12">
          <div className="w-24 h-24 mx-auto mb-6 rounded-2xl overflow-hidden shadow-lg">
            <img 
              src="/square-logo.png" 
              alt="The Grind Logo" 
              className="w-full h-full object-cover"
              data-testid="img-splash-logo"
            />
          </div>
          <h1 className="text-5xl font-bold text-gray-900 dark:text-white mb-4">
            The Grind
          </h1>
          <p className="text-xl text-gray-600 dark:text-gray-400 mb-2">
            Your personalized SAT prep platform
          </p>
          <p className="text-gray-500 dark:text-gray-500">
            Adaptive learning • Daily practice • Social motivation
          </p>
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-2 gap-6 mb-12 max-w-md">
          <div className="text-center">
            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center mx-auto mb-2">
              <BookOpen className="text-primary" size={24} />
            </div>
            <p className="text-sm font-medium text-gray-900 dark:text-white">Adaptive Tests</p>
          </div>
          <div className="text-center">
            <div className="w-12 h-12 bg-secondary/10 rounded-xl flex items-center justify-center mx-auto mb-2">
              <Zap className="text-secondary" size={24} />
            </div>
            <p className="text-sm font-medium text-gray-900 dark:text-white">Daily Drops</p>
          </div>
          <div className="text-center">
            <div className="w-12 h-12 bg-accent/10 rounded-xl flex items-center justify-center mx-auto mb-2">
              <Users className="text-accent" size={24} />
            </div>
            <p className="text-sm font-medium text-gray-900 dark:text-white">Friend Rankings</p>
          </div>
          <div className="text-center">
            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center mx-auto mb-2">
              <Award className="text-primary" size={24} />
            </div>
            <p className="text-sm font-medium text-gray-900 dark:text-white">Score Tracking</p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="w-full max-w-sm space-y-4">
          <Button
            onClick={() => setLocation("/auth/signup")}
            className="w-full bg-primary hover:bg-primary/90 text-white font-semibold py-4 text-lg rounded-xl"
            data-testid="button-sign-up"
          >
            Sign Up
          </Button>
          
          <Button
            onClick={() => setLocation("/auth/signin")}
            variant="outline"
            className="w-full border-2 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 font-semibold py-4 text-lg rounded-xl text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800"
            data-testid="button-sign-back-in"
          >
            Sign Back In
          </Button>
        </div>

        <div className="mt-8 text-center">
          <p className="text-xs text-gray-500 dark:text-gray-500">
            Join thousands of students improving their SAT scores
          </p>
        </div>
      </div>

      {/* Footer */}
      <div className="text-center py-6 border-t border-gray-200 dark:border-gray-700">
        <p className="text-xs text-gray-400">
          Made for students who want to level up
        </p>
      </div>
    </div>
  );
}