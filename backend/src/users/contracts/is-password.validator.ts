import { registerDecorator, type ValidationOptions } from 'class-validator';
import {
  isPassword,
  PASSWORD_POLICY_MESSAGE,
} from '../domain/password-policy.js';

export function IsPassword(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return (target, propertyName) => {
    registerDecorator({
      name: 'isPassword',
      target: target.constructor,
      propertyName: propertyName.toString(),
      options: validationOptions,
      validator: {
        validate(value: unknown) {
          return isPassword(value);
        },
        defaultMessage() {
          return PASSWORD_POLICY_MESSAGE;
        },
      },
    });
  };
}
