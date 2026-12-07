import type { ValidationAcceptor, ValidationChecks } from 'langium';
import type { YanevanolAstType, Person } from './generated/ast.js';
import type { YanevanolServices } from './yanevanol-module.js';

/**
 * Register custom validation checks.
 */
export function registerValidationChecks(services: YanevanolServices) {
    const registry = services.validation.ValidationRegistry;
    const validator = services.validation.YanevanolValidator;
    const checks: ValidationChecks<YanevanolAstType> = {
        Person: validator.checkPersonStartsWithCapital
    };
    registry.register(checks, validator);
}

/**
 * Implementation of custom validations.
 */
export class YanevanolValidator {

    checkPersonStartsWithCapital(person: Person, accept: ValidationAcceptor): void {
        if (person.name) {
            const firstChar = person.name.substring(0, 1);
            if (firstChar.toUpperCase() !== firstChar) {
                accept('warning', 'Person name should start with a capital.', { node: person, property: 'name' });
            }
        }
    }

}
