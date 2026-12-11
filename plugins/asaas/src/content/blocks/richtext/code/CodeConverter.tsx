import { CodeConverterClient } from './CodeConverter.client'

export const CodeConverter = ({ node }: { node: any }) => {
  const code = node.fields.code
  const language = node.fields.language
  return (
    <div className={['not-prose'].filter(Boolean).join(' ')}>
      <CodeConverterClient code={code} language={language ?? undefined} />
    </div>
  )
}
