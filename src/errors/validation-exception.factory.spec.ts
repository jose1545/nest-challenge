import { validationExceptionFactory } from './validation-exception.factory.js';

describe('validationExceptionFactory', () => {
  it('returns a 400 exception with a stable error code and field paths', () => {
    const exception = validationExceptionFactory([
      { message: 'Invalid email', path: [{ key: 'email' }] },
    ]);

    expect(exception.getStatus()).toBe(400);
    expect(exception.getResponse()).toMatchObject({
      statusCode: 400,
      errorCode: 'validation_failed',
      message: ['email: Invalid email'],
    });
  });
});
