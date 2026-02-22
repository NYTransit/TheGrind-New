import * as React from "react"
import { AlertTriangle, AlertCircle, X } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { useWarningDialog } from "@/hooks/use-warning-dialog"
import { cn } from "@/lib/utils"

export function WarningDialog() {
  const { state, closeWarning } = useWarningDialog()

  const getIcon = () => {
    switch (state.variant) {
      case "error":
        return <AlertCircle className="h-6 w-6 text-red-500" />
      case "warning":
        return <AlertTriangle className="h-6 w-6 text-amber-500" />
      default:
        return <AlertTriangle className="h-6 w-6 text-blue-500" />
    }
  }

  const getBorderColor = () => {
    switch (state.variant) {
      case "error":
        return "border-red-200"
      case "warning":
        return "border-amber-200"
      default:
        return "border-blue-200"
    }
  }

  return (
    <Dialog open={state.isOpen} onOpenChange={(open) => !open && closeWarning()}>
      <DialogContent className={cn("max-w-md mx-auto border-2", getBorderColor())}>
        <DialogHeader className="text-center space-y-4">
          <div className="flex justify-center">
            {getIcon()}
          </div>
          <DialogTitle className="text-xl font-semibold text-gray-900">
            {state.title}
          </DialogTitle>
          <DialogDescription className="text-gray-600 text-base leading-relaxed">
            {state.description}
          </DialogDescription>
        </DialogHeader>
        
        <div className="flex justify-center pt-4">
          <Button 
            onClick={closeWarning}
            className="min-w-[100px]"
            data-testid="button-close-warning"
          >
            OK
          </Button>
        </div>
        
        {/* Custom close button */}
        <button
          onClick={closeWarning}
          className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
          data-testid="button-close-warning-x"
        >
          <X className="h-4 w-4" />
          <span className="sr-only">Close</span>
        </button>
      </DialogContent>
    </Dialog>
  )
}