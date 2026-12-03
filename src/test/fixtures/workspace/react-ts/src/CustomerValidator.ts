import type { CustomerInput } from './customer.types.js';

export function validateCustomer(input: CustomerInput): void {
  if (!input.name.trim()) {
    throw new Error('Customer name is required.');
  }
  if (!input.email.includes('@')) {
    throw new Error('Customer email is invalid.');
  }
}
