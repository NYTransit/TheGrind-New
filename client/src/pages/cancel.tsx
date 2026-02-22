import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { XCircle, ArrowLeft, CreditCard } from "lucide-react";

export default function Cancel() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 w-16 h-16 bg-red-100 rounded-full flex items-center justify-center">
            <XCircle className="h-10 w-10 text-red-600" />
          </div>
          <CardTitle className="text-2xl text-red-600">Payment Cancelled</CardTitle>
          <CardDescription className="text-lg">
            No charges were made to your card.
          </CardDescription>
        </CardHeader>
        
        <CardContent className="space-y-4">
          <p className="text-center text-gray-600">
            You can try again anytime or explore our free content.
          </p>

          <div className="space-y-3">
            <Button 
              onClick={() => setLocation("/auth/signup-subscription")}
              className="w-full h-12 bg-blue-600 hover:bg-blue-700"
              data-testid="button-try-again"
            >
              <CreditCard className="h-5 w-5 mr-2" />
              Try Payment Again
            </Button>

            <Button 
              onClick={() => setLocation("/")}
              variant="outline"
              className="w-full h-12"
              data-testid="button-return-home"
            >
              <ArrowLeft className="h-5 w-5 mr-2" />
              Return Home
            </Button>
          </div>

          <div className="text-center text-sm text-gray-600 pt-4">
            <p>Need help? <a href="/contact" className="text-blue-600 hover:underline">Contact support</a></p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}