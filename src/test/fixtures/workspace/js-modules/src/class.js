class PaymentStore {
  /**
   * @param {{ id: string, amount: number }} payment
   */
  save(payment) {
    return this.persist(payment);
  }

  /**
   * @param {{ id: string, amount: number }} payment
   */
  persist(payment) {
    return payment;
  }
}

/**
 * @param {{ id: string, amount: number }} payment
 */
function savePayment(payment) {
  const store = new PaymentStore();
  return store.save(payment);
}

module.exports = { PaymentStore, savePayment };
