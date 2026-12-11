/**
 * Asaas Testimonials Subsystem
 *
 * Full lifecycle testimonial management:
 * 1. Admin sends invitation with personal message via Payload Admin panel.
 * 2. User opens link /submit-testimonial?code=... with interactive form.
 * 3. User submits review (1-5 stars, feedback, photo).
 * 4. Alert & email sent to admins for approval.
 * 5. Approved & featured testimonials appear automatically on the site.
 */

export { testimonialsPlugin } from './testimonialsPlugin'

// Actions
export {
  submitTestimonialAction,
  type SubmitTestimonialResult,
} from './actions/submitTestimonial.action'
export {
  getTestimonialsAction,
  type TestimonialData,
} from './actions/getTestimonials.action'
export { notifyAdminOnTestimonialSubmitted } from './actions/notifyAdminTestimonial'

// Components & Views
export {
  TestimonialForm,
  type TestimonialFormProps,
} from './components/TestimonialForm'
export {
  SubmitTestimonialView,
  type SubmitTestimonialViewProps,
} from './components/SubmitTestimonialView'

// Blocks & Endpoints
export { SubmitTestimonialBlock } from './blocks/submit-testimonial/Component'
export { SubmitTestimonialBlock as SubmitTestimonialBlockConfig } from './blocks/submit-testimonial/config'
export { verifyTestimonialEndpoint } from './endpoints/verifyEndpoint'

