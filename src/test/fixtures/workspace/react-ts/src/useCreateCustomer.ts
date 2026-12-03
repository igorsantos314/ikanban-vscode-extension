import { CustomerService } from './CustomerService.js';
import type { Customer, CustomerInput } from './customer.types.js';

export function useCreateCustomer() {
  const service = new CustomerService();
  return async (input: CustomerInput): Promise<Customer> => service.create(input);
}
