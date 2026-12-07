import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import {
  PASSWORD_POLICY,
  isPasswordStrong,
  isPasswordWithinBcryptLimit,
} from '../constants/password-policy';

@ValidatorConstraint({ name: 'isStrongPassword', async: false })
export class IsStrongPasswordConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return typeof value === 'string' && isPasswordStrong(value);
  }

  defaultMessage(args?: ValidationArguments): string {
    const value: unknown = args?.value;
    if (typeof value === 'string' && !isPasswordWithinBcryptLimit(value)) {
      return PASSWORD_POLICY.tooLongDescription;
    }
    return PASSWORD_POLICY.description;
  }
}

/**
 * Applies the shared password policy to a DTO property.
 * Kept as a custom validator (rather than a chain of regexes on the DTO) so the
 * rule set lives in exactly one file.
 */
export function IsStrongPassword(validationOptions?: ValidationOptions) {
  return (object: object, propertyName: string): void => {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options: validationOptions,
      constraints: [],
      validator: IsStrongPasswordConstraint,
    });
  };
}
