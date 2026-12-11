import React from 'react'
import { AsaasButton } from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { Check } from 'lucide-react'

interface SuccessMessageProps {
  onReset: () => void
}

export const SuccessMessage: React.FC<SuccessMessageProps> = ({ onReset }) => {
  const { t } = useLocale()

  return (
    <div className="flex flex-col items-center justify-center p-8 md:p-12 text-center animate-in fade-in zoom-in-95 duration-500">
      <div className="flex items-center justify-center mb-6 relative">
        <div className="absolute inset-0 bg-primary/20 rounded-full blur-xl animate-pulse" />
        <div className="relative bg-primary/10 p-4 rounded-full border-2 border-primary/20">
          <Check className="w-12 h-12 text-primary" strokeWidth={3} />
        </div>
      </div>

      <h3 className="text-2xl font-bold text-foreground">{t('contactBlock.successTitle')}</h3>
      <p className="mt-2 text-foreground/70 max-w-md">{t('contactBlock.successDesc')}</p>

      <AsaasButton
        onClick={onReset}
        variant="outline"
        size="medium"
        label={t('contactBlock.sendAnother')}
        className="mt-8 font-semibold"
      />
    </div>
  )
}
