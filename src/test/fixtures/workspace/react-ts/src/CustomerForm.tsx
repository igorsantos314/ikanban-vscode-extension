import { useCreateCustomer } from './useCreateCustomer.js';

export function CustomerForm() {
  const createCustomer = useCreateCustomer();

  async function handleSubmit(event: { preventDefault(): void }): Promise<void> {
    event.preventDefault();
    await createCustomer({ name: 'Ada', email: 'ada@example.com' });
  }

  return (
    <form onSubmit={handleSubmit}>
      <button type="submit">Create customer</button>
    </form>
  );
}
