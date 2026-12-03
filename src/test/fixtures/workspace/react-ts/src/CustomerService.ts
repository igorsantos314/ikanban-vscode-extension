import { HttpClient } from './HttpClient.js';
import { validateCustomer } from './CustomerValidator.js';
import type { Customer, CustomerInput } from './customer.types.js';

export class CustomerService {
  constructor(private readonly http = new HttpClient()) {}

  async create(input: CustomerInput): Promise<Customer> {
    validateCustomer(input);
    return this.http.post<Customer>('/customers', input);
  }
}
