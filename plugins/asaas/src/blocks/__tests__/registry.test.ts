import { describe, it, expect, beforeEach } from 'vitest'
import {
  registerBlock,
  hideBlock,
  showBlock,
  getAllBlocks,
  getVisibleBlocks,
  _clearBlockRegistry,
  type BlockRegistryEntry,
} from '../registry'
import {
  extendAsaasPlugin,
  getComponentOverride,
  _clearComponentOverrides,
} from '../../core/extensibility'

// Minimal mock Block config (Payload Block type)
const mockBlock = (slug: string): BlockRegistryEntry => ({
  slug,
  config: { slug, fields: [] } as any,
  Component: () => null as any,
  category: 'content',
})

beforeEach(() => {
  _clearBlockRegistry()
  _clearComponentOverrides()
})

it('registerBlock() adds block to getAllBlocks()', () => {
  registerBlock(mockBlock('test-block'))
  expect(getAllBlocks().find((b) => b.slug === 'test-block')).toBeDefined()
})

it('hideBlock() removes block from getVisibleBlocks() but keeps it in getAllBlocks()', () => {
  registerBlock(mockBlock('hidden-block'))
  hideBlock('hidden-block')
  expect(getAllBlocks().find((b) => b.slug === 'hidden-block')).toBeDefined()
  expect(getVisibleBlocks().find((b) => b.slug === 'hidden-block')).toBeUndefined()
})

it('showBlock() restores a hidden block to getVisibleBlocks()', () => {
  registerBlock(mockBlock('restore-block'))
  hideBlock('restore-block')
  showBlock('restore-block')
  expect(getVisibleBlocks().find((b) => b.slug === 'restore-block')).toBeDefined()
})

it('extendAsaasPlugin({ hiddenBlocks }) correctly hides the specified slugs', () => {
  registerBlock(mockBlock('block-a'))
  registerBlock(mockBlock('block-b'))
  extendAsaasPlugin({ hiddenBlocks: ['block-a'] })
  expect(getVisibleBlocks().find((b) => b.slug === 'block-a')).toBeUndefined()
  expect(getVisibleBlocks().find((b) => b.slug === 'block-b')).toBeDefined()
})

it('getComponentOverride() returns the override after extendAsaasPlugin({ components })', () => {
  const MyOverride = () => null as any
  extendAsaasPlugin({ components: { singleProduct: MyOverride } })
  expect(getComponentOverride('singleProduct')).toBe(MyOverride)
  expect(getComponentOverride('cart')).toBeUndefined()
})
