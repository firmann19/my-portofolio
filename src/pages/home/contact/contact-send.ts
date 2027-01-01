import { inquiry } from '@/data/portfolio'
import { createMailDraft, sendMail, tidy } from '@/services/mail'

/** Isi formulir kontak. Pengirimannya ada di src/services/mail.ts. */
export interface Inquiry {
  name: string
  email: string
  type: string
  message: string
  deadline: string
  budget: string
}

function clean(values: Inquiry): Inquiry {
  return {
    name: tidy(values.name),
    email: tidy(values.email),
    type: tidy(values.type),
    message: tidy(values.message),
    deadline: tidy(values.deadline),
    budget: tidy(values.budget),
  }
}

/** Isian pilihan yang memang diisi, dengan nama yang mudah dibaca di email. */
const extras = ({ type, deadline, budget }: Inquiry) =>
  Object.entries({ 'Project type': type, Deadline: deadline, Budget: budget }).filter(([, value]) => value !== '')

/** Kolom `email` menjadi alamat balasan. `trapped`: jebakan bot-nya tercentang. */
export function sendInquiry(values: Inquiry, trapped: boolean) {
  const inquiryValues = clean(values)
  const { name, email, message } = inquiryValues
  const subject = `${inquiry.subject}: ${name}`
  return sendMail({ subject, name, email, message, ...Object.fromEntries(extras(inquiryValues)) }, trapped)
}

/** Tautan mailto berisi semua yang sudah diketik. */
export function createDraft(values: Inquiry) {
  const inquiryValues = clean(values)
  const { name, email, message } = inquiryValues
  const details = extras(inquiryValues).map(([label, value]) => `${label}: ${value}`)
  return createMailDraft(name ? `${inquiry.subject}: ${name}` : inquiry.subject, message, (text) => [
    text || inquiry.opening,
    details.join('\n'),
    [name, email].filter(Boolean).join('\n'),
  ])
}
