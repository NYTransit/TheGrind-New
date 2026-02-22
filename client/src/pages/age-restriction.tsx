import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";
// Logo removed during cleanup - using placeholder
const logoImage = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='12' fill='%236366f1'/%3E%3Ctext x='32' y='40' text-anchor='middle' fill='white' font-size='24' font-weight='bold'%3ETG%3C/text%3E%3C/svg%3E";

export default function AgeRestriction() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-600 via-blue-600 to-purple-800 flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 text-center">
        <div className="w-16 h-16 rounded-2xl overflow-hidden shadow-lg mx-auto mb-6">
          <img 
            src={logoImage} 
            alt="The Grind Logo" 
            className="w-full h-full object-cover"
            data-testid="img-logo"
          />
        </div>
        
        <div className="mb-6">
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-10 h-10 text-red-600" />
          </div>
          
          <h1 className="text-2xl font-bold text-gray-900 mb-3">
            Age Restriction
          </h1>
          
          <p className="text-gray-600 leading-relaxed">
            The Grind is designed for students aged 14 and older. You must be at least 14 years old to create an account and use our SAT preparation platform.
          </p>
        </div>

        <div className="space-y-4">
          <Button
            onClick={() => window.history.back()}
            className="w-full bg-gradient-to-r from-purple-500 to-blue-600 hover:from-purple-600 hover:to-blue-700 text-white font-semibold py-3 rounded-xl"
            data-testid="button-go-back"
          >
            Go Back
          </Button>
          
          <p className="text-xs text-gray-500">
            If you believe this is an error, please contact our support team.
          </p>
        </div>
      </div>
    </div>
  );
}