import {
  AsaasCatchAllPage,
  asaasCatchAllGenerateMetadata as generateMetadata,
  asaasCatchAllGenerateStaticParams,
} from '@bunyaan/asaas/views'

export async function generateStaticParams() {
  try {
    return await asaasCatchAllGenerateStaticParams()
  } catch (error) {
    console.error('Database not reachable during build, skipping static generation', error)
    return []
  }
}

export default AsaasCatchAllPage
export { generateMetadata }
