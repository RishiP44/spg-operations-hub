export interface ValidationErrors {
  [field: string]: string
}

export function validateClientForm(input: {
  name: string
  phone: string
  email: string
  propertyAddress: string
  requestedService: string
}): ValidationErrors {
  const errors: ValidationErrors = {}
  if (!input.name.trim()) errors.name = 'Client or business name is required.'
  if (!input.phone.trim() && !input.email.trim()) {
    errors.phone = 'Provide at least a phone number or email address.'
  }
  if (input.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = 'Enter a valid email address.'
  }
  if (!input.propertyAddress.trim()) errors.propertyAddress = 'Property address is required.'
  if (!input.requestedService.trim()) errors.requestedService = 'Requested service is required.'
  return errors
}

export function validateSiteVisitForm(input: {
  clientId: string
  propertyAddress: string
  scheduledDate: string
  scheduledTime: string
  purpose: string
}): ValidationErrors {
  const errors: ValidationErrors = {}
  if (!input.clientId.trim()) errors.clientId = 'Select an associated client.'
  if (!input.propertyAddress.trim()) errors.propertyAddress = 'Property address is required.'
  if (!input.scheduledDate.trim()) errors.scheduledDate = 'Scheduled date is required.'
  if (!input.scheduledTime.trim()) errors.scheduledTime = 'Scheduled time is required.'
  if (!input.purpose.trim()) errors.purpose = 'Visit purpose is required.'
  return errors
}

export function validateQuotationForm(input: {
  clientId: string
  projectTitle: string
  projectAddress: string
  dateIssued: string
  expirationDate: string
  lineItems: { description: string; quantity: number; unitPrice: number }[]
}): ValidationErrors {
  const errors: ValidationErrors = {}
  if (!input.clientId.trim()) errors.clientId = 'Associated client is required.'
  if (!input.projectTitle.trim()) errors.projectTitle = 'Project title is required.'
  if (!input.projectAddress.trim()) errors.projectAddress = 'Project address is required.'
  if (!input.dateIssued.trim()) errors.dateIssued = 'Issue date is required.'
  if (!input.expirationDate.trim()) errors.expirationDate = 'Expiration date is required.'
  if (input.expirationDate && input.dateIssued && input.expirationDate < input.dateIssued) {
    errors.expirationDate = 'Expiration date cannot precede issue date.'
  }
  if (input.lineItems.length === 0) {
    errors.lineItems = 'Include at least one line item.'
  } else {
    const invalidItem = input.lineItems.find(
      (li) => !li.description.trim() || li.quantity < 0 || li.unitPrice < 0,
    )
    if (invalidItem) {
      errors.lineItems = 'Every line item requires a description and non-negative quantity/price.'
    }
  }
  return errors
}

export function validateTaskForm(input: {
  title: string
  dueDate: string
}): ValidationErrors {
  const errors: ValidationErrors = {}
  if (!input.title.trim()) errors.title = 'Task title is required.'
  if (!input.dueDate.trim()) errors.dueDate = 'Due date is required.'
  return errors
}

