import React from 'react'
import { AsaasButton } from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { AlertCircle, RefreshCcw } from 'lucide-react'

interface ErrorMessageProps {
  message: string
  onRetry: () => void
}

export const ErrorMessage: React.FC<ErrorMessageProps> = ({ message, onRetry }) => {
  const { t } = useLocale()

  return (
    <div className="flex flex-col items-center justify-center p-12 text-center animate-in fade-in duration-500">
      <div className="flex items-center justify-center mb-6">
        <AlertCircle className="w-12 h-12 text-accent" strokeWidth={3} />
      </div>
      <h3 className="text-2xl font-bold text-foreground">{t('contactBlock.errorTitle')}</h3>
      <p className="mt-2 text-foreground/70">{t('contactBlock.errorDesc')}</p>

      {/* Technical Error Message */}
      <p className="mt-4 text-xs text-accent/60 font-mono bg-accent/5 px-2 py-1 rounded">
        {message}
      </p>

      <AsaasButton
        onClick={onRetry}
        variant="primary"
        size="medium"
        label={t('contactBlock.retryLabel')}
        icon={<RefreshCcw className="w-4 h-4" />}
        className="mt-8 font-semibold"
      />
    </div>
  )
}
