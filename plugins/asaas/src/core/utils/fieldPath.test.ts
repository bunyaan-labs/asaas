import { describe, it, expect } from 'vitest'
import { getNestedField, setNestedField } from '@bunyaan/payload-frontend-editor'

describe('fieldPath utils in frontend-editor', () => {
  it('reads nested values correctly', () => {
    const obj = {
      hero: {
        title: 'Hello World',
      },
      slides: [{ title: 'Slide 1' }, { title: 'Slide 2' }],
    }

    expect(getNestedField(obj, 'hero.title')).toBe('Hello World')
    expect(getNestedField(obj, 'slides.0.title')).toBe('Slide 1')
    expect(getNestedField(obj, 'slides.1.title')).toBe('Slide 2')
    expect(getNestedField(obj, 'nonexistent.field')).toBeUndefined()
  })

  it('sets simple nested fields', () => {
    const original = { hero: { title: 'Old' } }
    setNestedField(original, 'hero.title', 'New')

    expect(original).toEqual({ hero: { title: 'New' } })
  })

  it('preserves array structures when updating array element fields', () => {
    const original: any = {
      slides: [
        { id: '1', title: 'First Slide', image: 'img1.jpg' },
        { id: '2', title: 'Second Slide', image: 'img2.jpg' },
      ],
    }

    setNestedField(original, 'slides.0.title', 'Updated Slide')

    expect(Array.isArray(original.slides)).toBe(true)
    expect(original.slides.length).toBe(2)
    expect(original.slides[0].title).toBe('Updated Slide')
    expect(original.slides[0].image).toBe('img1.jpg')
    expect(original.slides[1].title).toBe('Second Slide')
  })

  it('preserves nested arrays within objects', () => {
    const original: any = {
      cards: [
        { card: { title: 'Card 1', image: 123 } },
        { card: { title: 'Card 2', image: 456 } },
      ],
    }

    setNestedField(original, 'cards.1.card.title', 'New Card 2 Title')

    expect(Array.isArray(original.cards)).toBe(true)
    expect(original.cards[1].card.title).toBe('New Card 2 Title')
    expect(original.cards[1].card.image).toBe(456)
    expect(original.cards[0].card.title).toBe('Card 1')
  })
})
