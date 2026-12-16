'use client'

import React from 'react'
import { SubscriptionForm } from './SubscriptionForm'
import { useLocale } from '../../utils/useLocale'
import { MultilineText } from '../../utils/MultilineText'
import type { SubscriptionBlockProps } from '../../types'

export const SubscriptionBlock: React.FC<SubscriptionBlockProps & { alternateBgColor?: boolean }> = (
  props,
) => {
  const {
    title,
    description,
    alternateBgColor,
    locale,
    enableNameField,
    enableCategorySelection,
    categories,
    namePlaceholder,
    emailPlaceholder,
    buttonText,
    successMessage,
  } = props
  const { dir = 'ltr' } = useLocale(locale)

  return (
    <section
      className={`w-full py-16 md:py-24 transition-colors duration-300 ${alternateBgColor ? 'bg-surface' : 'bg-background'}`}
      dir={dir}
    >
      <div className="mx-auto w-full max-w-6xl px-4 md:px-6">
        <div className="flex flex-col items-center justify-center space-y-8 text-center">
          <div className="space-y-4 max-w-3xl">
            {title && (
              <h2 className="text-3xl font-bold tracking-tighter text-primary sm:text-4xl md:text-5xl">
                {typeof title === 'string' ? title : title}
              </h2>
            )}
            {description &&
              (typeof description === 'string' ? (
                <MultilineText
                  element="p"
                  text={description}
                  className="mx-auto max-w-2xl text-muted-foreground md:text-xl/relaxed lg:text-base/relaxed xl:text-xl/relaxed"
                />
              ) : (
                <div className="mx-auto max-w-2xl text-muted-foreground md:text-xl/relaxed lg:text-base/relaxed xl:text-xl/relaxed">
                  {description}
                </div>
              ))}
          </div>

          <SubscriptionForm
            locale={locale}
            enableNameField={Boolean(enableNameField)}
            enableCategorySelection={Boolean(enableCategorySelection)}
            defaultCategories={categories ?? undefined}
            namePlaceholder={namePlaceholder}
            emailPlaceholder={emailPlaceholder}
            buttonText={buttonText}
            successMessage={successMessage}
          />
        </div>
      </div>
    </section>
  )
}

export default SubscriptionBlock
