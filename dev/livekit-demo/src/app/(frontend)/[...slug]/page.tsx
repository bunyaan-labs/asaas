import {
  AsaasCatchAllPage,
  asaasCatchAllGenerateMetadata as generateMetadata,
  asaasCatchAllGenerateStaticParams,
  type AsaasCatchAllPageProps,
} from '@bunyaan/asaas/views'
import { livekitBlockComponents } from '@/blocks/components'

export async function generateStaticParams() {
  try {
    return await asaasCatchAllGenerateStaticParams()
  } catch (error) {
    console.error('Database not reachable during build, skipping static generation', error)
    return []
  }
}

export default function CatchAllRoutePage(props: AsaasCatchAllPageProps) {
  return <AsaasCatchAllPage {...props} components={livekitBlockComponents} />
}

export { generateMetadata }
