'use client'
import type { FormFieldBlock, Form as FormType } from '@payloadcms/plugin-form-builder/types'

import { useRouter } from 'next/navigation'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useForm, FormProvider } from 'react-hook-form'
import { AsaasButton } from '@/ui'
import type { DefaultTypedEditorState } from '@payloadcms/richtext-lexical'
import { formFields } from './fields'
import { getClientSideURL } from '@/core'
import RichTextRenderer from '@/content/blocks/richtext/RichTextRenderer'

export type FormBlockType = {
  blockName?: string
  blockType?: 'formBlock'
  enableIntro: boolean
  form: FormType
  introContent?: DefaultTypedEditorState
}

export const FormBlock: React.FC<
  {
    id?: string
  } & FormBlockType
> = (props) => {
  const {
    enableIntro,
    form: formFromProps,
    form: {
      id: formID,
      title: formTitle,
      confirmationMessage,
      confirmationType,
      redirect,
      submitButtonLabel,
    } = {},
    introContent,
  } = props

  const formMethods = useForm({
    defaultValues: formFromProps.fields,
  })
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
  } = formMethods

  const [isLoading, setIsLoading] = useState(false)
  const [hasSubmitted, setHasSubmitted] = useState<boolean>()
  const [error, setError] = useState<{ message: string; status?: string } | undefined>()
  const router = useRouter()
  const containerRef = useRef<HTMLDivElement>(null)

  // Scroll the form block into view when the confirmation message appears
  useEffect(() => {
    if (hasSubmitted) {
      containerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [hasSubmitted])

  const onSubmit = useCallback(
    (data: FormFieldBlock[]) => {
      let loadingTimerID: ReturnType<typeof setTimeout>
      const submitForm = async () => {
        setError(undefined)

        const dataToSend = Object.entries(data).map(([name, value]) => ({
          field: name,
          value,
        }))

        // delay loading indicator by 1s
        loadingTimerID = setTimeout(() => {
          setIsLoading(true)
        }, 1000)

        try {
          const req = await fetch(`${getClientSideURL()}/api/form-submissions`, {
            body: JSON.stringify({
              form: formID,
              submissionData: dataToSend,
            }),
            headers: {
              'Content-Type': 'application/json',
            },
            method: 'POST',
          })

          const res = await req.json()

          clearTimeout(loadingTimerID)

          if (req.status >= 400) {
            setIsLoading(false)

            setError({
              message: res.errors?.[0]?.message || 'Internal Server Error',
              status: res.status,
            })

            return
          }

          setIsLoading(false)
          setHasSubmitted(true)

          if (confirmationType === 'redirect' && redirect) {
            const { url } = redirect

            const redirectUrl = url

            if (redirectUrl) router.push(redirectUrl)
          }
        } catch (err) {
          console.warn(err)
          setIsLoading(false)
          setError({
            message: 'Something went wrong.',
          })
        }
      }

      void submitForm()
    },
    [router, formID, redirect, confirmationType],
  )

  return (
    <div ref={containerRef} className="container lg:max-w-[48rem] py-10 px-4 md:px-8">
      {/* Title + intro — both form and success share this header space via a grid overlay */}
      <div className="grid [&>*]:[grid-area:1/1]">
        {/* Form header — visible before submission */}
        <div
          aria-hidden={hasSubmitted || undefined}
          className={[
            'transition-opacity duration-300',
            hasSubmitted ? 'opacity-0 pointer-events-none select-none' : 'opacity-100',
          ].join(' ')}
        >
          {formTitle && (
            <h2 className="mb-4 text-2xl md:text-3xl font-bold text-foreground tracking-tight">
              {formTitle}
            </h2>
          )}
          {enableIntro && introContent && (
            <RichTextRenderer className="mb-6 text-muted-foreground" data={introContent} />
          )}
        </div>

        {/* Success header — visible after submission, always rendered to hold the space */}
        <div
          aria-hidden={!hasSubmitted || undefined}
          className={[
            'transition-opacity duration-300',
            hasSubmitted ? 'opacity-100' : 'opacity-0 pointer-events-none select-none',
          ].join(' ')}
        >
          {formTitle && (
            <h2 className="mb-4 text-2xl md:text-3xl font-bold text-foreground tracking-tight">
              {formTitle}
            </h2>
          )}
        </div>
      </div>

      {/* Card — uses a grid overlay so form and success occupy the same height */}
      <div className="grid [&>*]:[grid-area:1/1] border border-border rounded-xl shadow-sm overflow-hidden">
        {/* Form state — always rendered, hidden after submission */}
        <div
          aria-hidden={hasSubmitted || undefined}
          className={[
            'p-6 lg:p-8 bg-card transition-opacity duration-300',
            hasSubmitted ? 'opacity-0 pointer-events-none select-none' : 'opacity-100',
          ].join(' ')}
        >
          <FormProvider {...formMethods}>
            {isLoading && (
              <p className="text-sm text-muted-foreground animate-pulse py-4 text-center">
                Loading, please wait…
              </p>
            )}
            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive mb-4">
                <span className="font-semibold">{error.status ?? '500'}:</span>
                <span>{error.message}</span>
              </div>
            )}
            <form id={formID} onSubmit={handleSubmit(onSubmit)}>
              <div className="mb-4 last:mb-0">
                {formFromProps &&
                  formFromProps.fields &&
                  formFromProps.fields?.map((field, index) => {
                    const Field: React.FC<any> =
                      formFields?.[field.blockType as keyof typeof formFields]
                    if (Field) {
                      return (
                        <div className="mb-6 last:mb-0" key={index}>
                          <Field
                            form={formFromProps}
                            {...field}
                            {...formMethods}
                            control={control}
                            errors={errors}
                            register={register}
                          />
                        </div>
                      )
                    }
                    return null
                  })}
              </div>

              <AsaasButton
                type="submit"
                variant="primary"
                size="medium"
                label={submitButtonLabel}
              />
            </form>
          </FormProvider>
        </div>

        {/* Success state — always rendered in the same grid cell, fades in after submission */}
        <div
          aria-hidden={!hasSubmitted || undefined}
          className={[
            'p-6 lg:p-8 bg-card flex flex-col items-center justify-center text-center transition-opacity duration-300',
            hasSubmitted && confirmationType === 'message'
              ? 'opacity-100'
              : 'opacity-0 pointer-events-none select-none',
          ].join(' ')}
        >
          {/* Animated checkmark */}
          <div className="mb-6 flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary">
            <svg
              aria-hidden="true"
              className="size-8"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2.5}
              viewBox="0 0 24 24"
            >
              <path d="M5 13l4 4L19 7" />
            </svg>
          </div>
          {confirmationMessage && <RichTextRenderer data={confirmationMessage} />}
        </div>
      </div>
    </div>
  )
}
