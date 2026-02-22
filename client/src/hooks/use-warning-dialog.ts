import { createContext, useState, useCallback, useMemo, useContext, createElement, ReactNode } from "react"

type WarningDialogState = {
  isOpen: boolean
  title: string
  description: string
  variant?: "default" | "warning" | "error"
}

type WarningDialogContextValue = {
  state: WarningDialogState
  showWarning: (title: string, description: string, variant?: "default" | "warning" | "error") => void
  closeWarning: () => void
}

const WarningDialogContext = createContext<WarningDialogContextValue | undefined>(undefined)

export function WarningDialogProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<WarningDialogState>({
    isOpen: false,
    title: "",
    description: "",
    variant: "default"
  })

  const showWarning = useCallback((title: string, description: string, variant: "default" | "warning" | "error" = "default") => {
    setState({
      isOpen: true,
      title,
      description,
      variant
    })
  }, [])

  const closeWarning = useCallback(() => {
    setState(prev => ({ ...prev, isOpen: false }))
  }, [])

  const value = useMemo(() => ({
    state,
    showWarning,
    closeWarning
  }), [state, showWarning, closeWarning])

  return createElement(
    WarningDialogContext.Provider,
    { value },
    children
  )
}

export function useWarningDialog() {
  const context = useContext(WarningDialogContext)
  if (!context) {
    throw new Error("useWarningDialog must be used within a WarningDialogProvider")
  }
  return context
}