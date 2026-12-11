'use client'

import React from 'react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { MediaRenderer } from '@/ui'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { Sparkles, Mail } from 'lucide-react'

const LinkedinIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
  </svg>
)

const TwitterIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
)

const GithubIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2z"
    />
  </svg>
)

export interface TeamMemberItem {
  id?: string
  name?: string
  role?: string
  bio?: string
  photo?: any
  linkedin?: string
  twitter?: string
  github?: string
  email?: string
}

export interface TeamBlockProps {
  id?: string
  pageId?: string
  alternateBgColor?: boolean
  badge?: string
  title?: string
  subtitle?: string
  columns?: '2' | '3' | '4'
  members?: TeamMemberItem[]
}

const resolveGridCols = (cols?: string) => {
  switch (cols) {
    case '2':
      return 'grid-cols-1 sm:grid-cols-2 max-w-4xl mx-auto'
    case '4':
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
    case '3':
    default:
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
  }
}

export const TeamBlock: React.FC<TeamBlockProps> = (props) => {
  const {
    id,
    pageId: rawPageId,
    alternateBgColor = false,
    badge,
    title,
    subtitle,
    columns = '3',
    members = [],
  } = props

  const { dir, locale } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()
  const pageId = rawPageId || (props as any).pageId || ''
  const blockId = id || (props as any).id || ''

  const safeMembers = (members || []).filter(Boolean)

  if (!safeMembers.length && !(canEdit && editModeActive)) return null

  return (
    <section
      className={`relative w-full overflow-hidden py-16 sm:py-20 lg:py-24 transition-colors duration-300 ${
        alternateBgColor ? 'bg-surface' : 'bg-background'
      }`}
      dir={dir}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header section */}
        {((canEdit && editModeActive) || title || subtitle || badge) && (
          <div className="mx-auto mb-12 max-w-3xl space-y-4 text-center sm:mb-16">
            {((canEdit && editModeActive) || badge) && (
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-3.5 py-1 text-xs font-semibold text-accent border border-accent/20">
                  <Sparkles className="h-3 w-3 shrink-0" />
                  <EditableText
                    value={badge}
                    pageId={pageId}
                    blockId={blockId}
                    field="badge"
                    locale={locale}
                    placeholder="Leadership & Team"
                  />
                </span>
              </div>
            )}

            {((canEdit && editModeActive) || title) && (
              <h2 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                <EditableText
                  value={title}
                  pageId={pageId}
                  blockId={blockId}
                  field="title"
                  locale={locale}
                  placeholder="Meet our passionate creators"
                />
              </h2>
            )}

            {((canEdit && editModeActive) || subtitle) && (
              <p className="text-base text-muted-foreground sm:text-lg leading-relaxed">
                <EditableText
                  value={subtitle}
                  pageId={pageId}
                  blockId={blockId}
                  field="subtitle"
                  locale={locale}
                  multiline
                  placeholder="We are a multidisciplinary team of engineers, designers, and strategists building high-impact platforms."
                />
              </p>
            )}
          </div>
        )}

        {/* Members Grid */}
        <div className={`grid gap-8 ${resolveGridCols(columns)}`}>
          {safeMembers.map((member, idx) => (
            <div
              key={idx}
              className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-border/70 bg-card p-6 shadow-sm transition-all duration-300 hover:shadow-xl hover:border-accent/40 hover:-translate-y-1"
            >
              <div>
                {/* Member Photo Frame */}
                <div className="relative mb-6 aspect-square w-full overflow-hidden rounded-2xl bg-muted/40">
                  {member.photo ? (
                    <MediaRenderer
                      src={member.photo}
                      fit="cover"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      editable={{
                        pageId,
                        blockId,
                        field: `members.${idx}.photo`,
                        locale,
                        collection: 'page-media',
                      }}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-accent/20 via-primary/10 to-surface font-black text-3xl text-foreground">
                      {member.name?.[0] || 'M'}
                      {(canEdit && editModeActive) && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                          <MediaRenderer
                            src={null}
                            editable={{
                              pageId,
                              blockId,
                              field: `members.${idx}.photo`,
                              locale,
                              collection: 'page-media',
                            }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Name & Role */}
                <div className="space-y-1">
                  <h3 className="text-xl font-bold tracking-tight text-foreground">
                    <EditableText
                      value={member.name}
                      pageId={pageId}
                      blockId={blockId}
                      field={`members.${idx}.name`}
                      locale={locale}
                      placeholder="Elena Rostova"
                    />
                  </h3>

                  <p className="text-sm font-semibold text-accent">
                    <EditableText
                      value={member.role}
                      pageId={pageId}
                      blockId={blockId}
                      field={`members.${idx}.role`}
                      locale={locale}
                      placeholder="Founder & Lead Architect"
                    />
                  </p>
                </div>

                {/* Bio text */}
                {((canEdit && editModeActive) || member.bio) && (
                  <p className="mt-3 text-xs sm:text-sm text-muted-foreground leading-relaxed line-clamp-3 group-hover:line-clamp-none transition-all">
                    <EditableText
                      value={member.bio}
                      pageId={pageId}
                      blockId={blockId}
                      field={`members.${idx}.bio`}
                      locale={locale}
                      multiline
                      placeholder="Short bio description highlighting experience and accomplishments."
                    />
                  </p>
                )}
              </div>

              {/* Social links row */}
              {(member.linkedin || member.twitter || member.github || member.email) && (
                <div className="mt-6 flex items-center gap-3 border-t border-border/50 pt-4 text-muted-foreground">
                  {member.linkedin && (
                    <a
                      href={member.linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg p-1.5 transition-colors hover:bg-accent/10 hover:text-accent"
                      aria-label="LinkedIn"
                    >
                      <LinkedinIcon className="h-4 w-4" />
                    </a>
                  )}
                  {member.twitter && (
                    <a
                      href={member.twitter}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg p-1.5 transition-colors hover:bg-accent/10 hover:text-accent"
                      aria-label="Twitter / X"
                    >
                      <TwitterIcon className="h-4 w-4" />
                    </a>
                  )}
                  {member.github && (
                    <a
                      href={member.github}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg p-1.5 transition-colors hover:bg-accent/10 hover:text-accent"
                      aria-label="GitHub"
                    >
                      <GithubIcon className="h-4 w-4" />
                    </a>
                  )}
                  {member.email && (
                    <a
                      href={`mailto:${member.email}`}
                      className="rounded-lg p-1.5 transition-colors hover:bg-accent/10 hover:text-accent"
                      aria-label="Email"
                    >
                      <Mail className="h-4 w-4" />
                    </a>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
