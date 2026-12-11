'use client'
import React from 'react'
import { AsaasButton } from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { ImageTextBlockProps } from '@/payload-types'
import { resolveLink, resolveButtonFieldProps } from '@/core'
import { MediaRenderer } from '@/ui'
import { useFrontendEdit, EditableText } from '@bunyaan/payload-frontend-editor/client'

export const ImageTextBlock: React.FC<ImageTextBlockProps> = (props) => {
  const {
    title,
    description,
    image,
    imagePosition = 'left',
    primaryButton,
    secondaryButton,
    alternateBgColor,
  } = props

  const { dir, locale, t } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()

  const isImageVisuallyRight = imagePosition === 'right'
  const shouldReverse = dir === 'rtl' ? !isImageVisuallyRight : isImageVisuallyRight

  return (
    <section
      className={`w-full py-12 md:py-20 transition-colors duration-300 ${
        alternateBgColor ? 'bg-surface' : 'bg-background'
      }`}
      dir={dir}
    >
      <div
        className={`mx-auto flex max-w-6xl flex-col items-center gap-10 px-4 md:flex-row md:px-6 ${
          shouldReverse ? 'md:flex-row-reverse' : ''
        }`}
      >
        <div className="w-full md:w-1/2">
          <div className="relative overflow-hidden rounded-2xl">
            <MediaRenderer
              src={image}
              className="aspect-16/10 w-full"
              alt={
                typeof (image as any)?.image === 'string'
                  ? t('imageText.imageAlt')
                  : (image as any)?.image?.alt || t('imageText.imageAlt')
              }
              editable={{
                pageId: (props as any).pageId ?? '',
                blockId: props.id ?? '',
                field: 'image',
                locale,
              }}
            />
          </div>
        </div>

        <div className="w-full space-y-5 md:w-1/2 text-start">
          <h1 className="text-3xl font-bold tracking-tight text-primary md:text-5xl">
            <EditableText
              value={title}
              pageId={(props as any).pageId ?? ''}
              blockId={props.id ?? ''}
              field="title"
              locale={locale}
            />
          </h1>

          {(canEdit && editModeActive) || description ? (
            <p className="theme-body-text leading-relaxed opacity-80">
              <EditableText
                value={description}
                pageId={(props as any).pageId ?? ''}
                blockId={props.id ?? ''}
                field="description"
                locale={locale}
                multiline
              />
            </p>
          ) : null}

          {primaryButton?.link?.label ||
          secondaryButton?.link?.label ||
          (canEdit && editModeActive && (primaryButton || secondaryButton)) ? (
            <div className="pt-2 flex flex-wrap items-center gap-3">
              {(primaryButton?.link?.label || (canEdit && editModeActive)) &&
                primaryButton &&
                (() => {
                  const btn = primaryButton
                  const resolved = resolveLink(btn.link)
                  const pageId = (props as any).pageId ?? ''
                  const blockId = props.id ?? ''
                  return resolved?.href ? (
                    <AsaasButton
                      href={resolved.href}
                      newTab={resolved.newTab}
                      {...resolveButtonFieldProps(btn, {
                        variant: 'primary',
                        size: 'medium',
                      })}
                      label={
                        pageId && blockId ? (
                          <EditableText
                            value={btn.link?.label ?? ''}
                            pageId={pageId}
                            blockId={blockId}
                            field="primaryButton.link.label"
                            locale={locale}
                            placeholder={resolved.label}
                            as="span"
                          />
                        ) : (
                          resolved.label
                        )
                      }
                    />
                  ) : null
                })()}
              {(secondaryButton?.link?.label || (canEdit && editModeActive)) &&
                secondaryButton &&
                (() => {
                  const btn = secondaryButton
                  const resolved = resolveLink(btn.link)
                  const pageId = (props as any).pageId ?? ''
                  const blockId = props.id ?? ''
                  return resolved?.href ? (
                    <AsaasButton
                      href={resolved.href}
                      newTab={resolved.newTab}
                      {...resolveButtonFieldProps(btn, {
                        variant: 'secondary',
                        size: 'medium',
                      })}
                      label={
                        pageId && blockId ? (
                          <EditableText
                            value={btn.link?.label ?? ''}
                            pageId={pageId}
                            blockId={blockId}
                            field="secondaryButton.link.label"
                            locale={locale}
                            placeholder={resolved.label}
                            as="span"
                          />
                        ) : (
                          resolved.label
                        )
                      }
                    />
                  ) : null
                })()}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}
