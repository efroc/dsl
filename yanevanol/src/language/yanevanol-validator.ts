import type { ValidationAcceptor, ValidationChecks } from 'langium';
import { YanevanolAstType, Robot } from './generated/ast.js';
import type { YanevanolServices } from './yanevanol-module.js';

/**
 * Register custom validation checks.
 */
export function registerValidationChecks(services: YanevanolServices) {
    const registry = services.validation.ValidationRegistry;
    const validator = services.validation.YanevanolValidator;
    const checks: ValidationChecks<YanevanolAstType> = {
        Robot: validator.check
    };
    registry.register(checks, validator);
}

/**
 * Implementation of custom validations.
 */
export class YanevanolValidator {

    check(robot: Robot, accept: ValidationAcceptor): void {
        return;
    }

}
