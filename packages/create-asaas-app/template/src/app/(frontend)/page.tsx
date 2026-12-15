import {
  AsaasPage as PageTemplate,
  asaasPageGenerateMetadata as generateMetadata,
  type AsaasPageProps,
} from '@bunyaan/asaas/views'
import { customBlockComponents } from '@/blocks/components'

export default function HomePage(props: AsaasPageProps) {
  return <PageTemplate {...props} components={customBlockComponents} />
}

export { generateMetadata }
