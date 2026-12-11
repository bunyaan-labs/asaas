'use client'

import React from 'react'
import { cn } from '@/core'

interface QuoteAttributionNode {
  fields: {
    quote: string
    authorName: string
    authorTitle?: string
    authorAvatar?: {
      url?: string
      alt?: string
    }
    source?: string
    sourceUrl?: string
    style?: 'default' | 'large' | 'card' | 'bordered' | 'minimal'
    alignment?: 'left' | 'center'
    showQuoteMarks?: boolean
  }
}

// Large decorative quote mark component
const QuoteMark = ({
  className,
  position = 'open',
}: {
  className?: string
  position?: 'open' | 'close'
}) => (
  <span
    className={cn(
      'select-none font-serif text-primary/25',
      position === 'open' ? 'leading-none' : 'leading-none',
      className,
    )}
    aria-hidden="true"
  >
    {position === 'open' ? '"' : '"'}
  </span>
)

export const QuoteAttributionConverter = ({ node }: { node: QuoteAttributionNode }) => {
  const {
    quote,
    authorName,
    authorTitle,
    authorAvatar,
    source,
    sourceUrl,
    style = 'default',
    alignment = 'left',
    showQuoteMarks = true,
  } = node.fields

  const isCenter = alignment === 'center'

  // Minimal style - clean and simple
  if (style === 'minimal') {
    return (
      <figure className={cn('not-prose my-8', isCenter && 'text-center')}>
        <blockquote className="relative">
          <p className="text-xl italic text-foreground/80 leading-relaxed">
            {showQuoteMarks && (
              <QuoteMark position="open" className="text-4xl mr-1 -ml-2 align-top" />
            )}
            {quote}
            {showQuoteMarks && (
              <QuoteMark position="close" className="text-4xl ml-1 align-bottom" />
            )}
          </p>
        </blockquote>
        <figcaption
          className={cn('mt-4 text-sm text-muted-foreground', isCenter ? 'justify-center' : '')}
        >
          <span className="font-semibold text-foreground">— {authorName}</span>
          {authorTitle && <span className="text-muted-foreground">, {authorTitle}</span>}
        </figcaption>
      </figure>
    )
  }

  // Large quote style - hero/testimonial style
  if (style === 'large') {
    return (
      <figure className={cn('not-prose my-12', isCenter && 'text-center')}>
        <blockquote className="relative">
          {showQuoteMarks && (
            <QuoteMark
              position="open"
              className={cn(
                'absolute -top-4 text-8xl md:text-9xl opacity-50',
                isCenter ? 'left-1/2 -translate-x-1/2 -top-8' : '-left-4 md:-left-8',
              )}
            />
          )}
          <p
            className={cn(
              'relative text-2xl md:text-4xl font-serif italic text-foreground leading-snug',
              showQuoteMarks && (isCenter ? 'pt-8' : 'pl-8 md:pl-12'),
            )}
          >
            {quote}
          </p>
        </blockquote>
        <figcaption className={cn('mt-8 flex items-center gap-4', isCenter && 'justify-center')}>
          {authorAvatar?.url && (
            <img
              src={authorAvatar.url}
              alt={authorAvatar.alt || authorName}
              className="h-16 w-16 rounded-full object-cover ring-2 ring-primary/20"
            />
          )}
          <div className={isCenter ? 'text-center' : ''}>
            <cite className="not-italic font-semibold text-lg text-foreground">{authorName}</cite>
            {authorTitle && (
              <div className="text-sm text-muted-foreground mt-0.5">{authorTitle}</div>
            )}
            {source && (
              <div className="text-sm text-muted-foreground/70 mt-1">
                {sourceUrl ? (
                  <a
                    href={sourceUrl}
                    className="hover:text-primary transition-colors"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {source}
                  </a>
                ) : (
                  source
                )}
              </div>
            )}
          </div>
        </figcaption>
      </figure>
    )
  }

  // Card style - contained with background
  if (style === 'card') {
    return (
      <figure
        className={cn(
          'not-prose my-8 p-8 rounded-2xl bg-gradient-to-br from-muted/50 to-muted/30 border border-border/50',
          isCenter && 'text-center',
        )}
      >
        <blockquote className="relative">
          {showQuoteMarks && (
            <QuoteMark
              position="open"
              className={cn(
                'absolute -top-2 text-7xl',
                isCenter ? 'left-1/2 -translate-x-1/2' : '-left-2',
              )}
            />
          )}
          <p
            className={cn(
              'relative text-xl font-serif italic text-foreground/90 leading-relaxed',
              showQuoteMarks && (isCenter ? 'pt-10' : 'pl-10'),
            )}
          >
            {quote}
          </p>
        </blockquote>
        <figcaption className={cn('mt-6 flex items-center gap-4', isCenter && 'justify-center')}>
          {authorAvatar?.url && (
            <img
              src={authorAvatar.url}
              alt={authorAvatar.alt || authorName}
              className="h-12 w-12 rounded-full object-cover"
            />
          )}
          <div className={isCenter && !authorAvatar?.url ? 'text-center' : ''}>
            <cite className="not-italic font-semibold text-foreground">{authorName}</cite>
            {authorTitle && <div className="text-sm text-muted-foreground">{authorTitle}</div>}
          </div>
        </figcaption>
        {source && (
          <div className="mt-4 pt-4 border-t border-border/50 text-xs text-muted-foreground">
            Source:{' '}
            {sourceUrl ? (
              <a
                href={sourceUrl}
                className="hover:text-primary transition-colors"
                target="_blank"
                rel="noopener noreferrer"
              >
                {source}
              </a>
            ) : (
              source
            )}
          </div>
        )}
      </figure>
    )
  }

  // Bordered style - classic left border
  if (style === 'bordered') {
    return (
      <figure
        className={cn(
          'not-prose my-8',
          isCenter
            ? 'text-center border-y-4 border-primary/30 py-8'
            : 'pl-8 border-l-4 border-primary/40',
        )}
      >
        <blockquote>
          <p className="text-xl md:text-2xl font-serif italic text-foreground/85 leading-relaxed">
            {showQuoteMarks && (
              <QuoteMark position="open" className="text-5xl mr-1 -ml-1 align-top" />
            )}
            {quote}
            {showQuoteMarks && (
              <QuoteMark position="close" className="text-5xl ml-1 align-bottom" />
            )}
          </p>
        </blockquote>
        <figcaption className={cn('mt-6 flex items-center gap-4', isCenter && 'justify-center')}>
          {authorAvatar?.url && (
            <img
              src={authorAvatar.url}
              alt={authorAvatar.alt || authorName}
              className="h-12 w-12 rounded-full object-cover"
            />
          )}
          <div>
            <cite className="not-italic font-semibold text-foreground">— {authorName}</cite>
            {authorTitle && <div className="text-sm text-muted-foreground">{authorTitle}</div>}
          </div>
        </figcaption>
      </figure>
    )
  }

  // Default style - elegant with floating quote mark
  return (
    <figure className={cn('not-prose my-8 relative', isCenter && 'text-center')}>
      <blockquote className="relative">
        {showQuoteMarks && (
          <QuoteMark
            position="open"
            className={cn(
              'absolute -top-4 text-8xl',
              isCenter ? 'left-1/2 -translate-x-1/2' : '-left-4',
            )}
          />
        )}
        <p
          className={cn(
            'relative text-xl md:text-2xl font-serif italic text-foreground/85 leading-relaxed',
            showQuoteMarks && (isCenter ? 'pt-12' : 'pl-12'),
          )}
        >
          {quote}
        </p>
      </blockquote>
      <figcaption className={cn('mt-6 flex items-center gap-4', isCenter && 'justify-center')}>
        {authorAvatar?.url && (
          <img
            src={authorAvatar.url}
            alt={authorAvatar.alt || authorName}
            className="h-14 w-14 rounded-full object-cover ring-2 ring-border"
          />
        )}
        <div className={isCenter && !authorAvatar?.url ? 'text-center' : ''}>
          <cite className="not-italic font-semibold text-foreground">{authorName}</cite>
          {authorTitle && <div className="text-sm text-muted-foreground">{authorTitle}</div>}
          {source && (
            <div className="text-xs text-muted-foreground/70 mt-1">
              {sourceUrl ? (
                <a
                  href={sourceUrl}
                  className="hover:text-primary transition-colors"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {source}
                </a>
              ) : (
                source
              )}
            </div>
          )}
        </div>
      </figcaption>
    </figure>
  )
}
