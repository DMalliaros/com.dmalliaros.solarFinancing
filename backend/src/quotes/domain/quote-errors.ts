export class InvalidDownPaymentError extends Error {
  constructor() {
    super('downPayment must be less than systemPrice');
    this.name = 'InvalidDownPaymentError';
  }
}
