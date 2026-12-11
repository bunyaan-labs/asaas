import type { Block } from 'payload'

export const SubmitTestimonialBlock: Block = {
  slug: 'submitTestimonial',
  imageURL: 'https://cloud.bunyaan.co.uk/submit-testimonial-form.png',
  labels: {
    singular: {
      en: 'Submit Testimonial Form',
      ar: 'نموذج إرسال التقييم',
    },
    plural: {
      en: 'Submit Testimonial Forms',
      ar: 'نماذج إرسال التقييمات',
    },
  },
  admin: {
    group: 'Marketing',
  },
  fields: [],
}

export default SubmitTestimonialBlock
