import { AstUtils, type ValidationAcceptor, type ValidationChecks } from 'langium';
import {
    type YanevanolAstType,
    type Robot,
    type FunctionDeclaration,
    isReturnExp,
    FunctionCall,
} from './generated/ast.js';
import type { YanevanolServices } from './yanevanol-module.js';

export function registerValidationChecks(services: YanevanolServices) {
    const registry = services.validation.ValidationRegistry;
    const validator = services.validation.YanevanolValidator;
    const checks: ValidationChecks<YanevanolAstType> = {
        Robot: validator.checkRobot,
        FunctionDeclaration: [
            validator.checkFunctionNaming,
            validator.checkReturnConsistency,
        ],
        FunctionCall: validator.checkCallArity,
    };
    registry.register(checks, validator);
}

const CAMEL_CASE = /^[a-z][a-zA-Z0-9]*$/;

export class YanevanolValidator {

    /**
     * Règle 1 (erreur) : deux fonctions ne peuvent pas porter le même nom.
     * Règle 1bis (warning) : le programme devrait définir une fonction `entry`.
     */
    checkRobot(robot: Robot, accept: ValidationAcceptor): void {
        const seen = new Set<string>();
        for (const fn of robot.functions) {
            if (seen.has(fn.name)) {
                accept('error', `Duplicate function name '${fn.name}'.`, { node: fn, property: 'name' });
            }
            seen.add(fn.name);
        }
        if (robot.functions.length > 0 && !seen.has('entry')) {
            accept('warning', "No 'entry' function found: the program has no starting point.", { node: robot });
        }
    }

    /**
     * Règle 2 (warning) : un nom de fonction doit être en camelCase.
     */
    checkFunctionNaming(fn: FunctionDeclaration, accept: ValidationAcceptor): void {
        if (fn.name && !CAMEL_CASE.test(fn.name)) {
            accept('warning', `Function name '${fn.name}' should be in camelCase (e.g. 'drawSquare').`, {
                node: fn,
                property: 'name',
            });
        }
    }

    /**
     * Règle 3 (erreur) : cohérence du type de retour.
     *  - une fonction `Void` ne doit pas retourner de valeur ;
     *  - une fonction `Int`/`Bool` doit contenir au moins un `ReturnExp` avec une valeur.
     * On parcourt tout le corps (y compris boucles et conditions imbriquées).
     */
    checkReturnConsistency(fn: FunctionDeclaration, accept: ValidationAcceptor): void {
        const returns = AstUtils.streamAllContents(fn).filter(isReturnExp).toArray();
        const isVoid = !fn.returnType || fn.returnType.toString() === 'void';

        if (isVoid) {
            for (const ret of returns) {
                if (ret.value) {
                    accept('error', `Function '${fn.name}' is Void and cannot return a value.`, { node: ret });
                }
            }
        } else if (!returns.some(r => r.value)) {
            accept('error', `Function '${fn.name}' must return a value of type ${fn.returnType}.`, {
                node: fn,
                property: 'returnType',
            });
        }
    }

    /**
     * Règle 4 (erreur) : un appel de fonction doit passer autant d'arguments
     * que la fonction appelée en déclare.
     */
    checkCallArity(call: FunctionCall, accept: ValidationAcceptor): void {
        const target = call.function.ref;
        if (!target) {
            accept('error', 'function introuvable', { node: call, property: 'function'});
            return; // référence non résolue : déjà signalée par le linker
        }
        const expected = target.functionparameterdeclaration.length;
        const actual = call.functionParams.length;
        if (expected !== actual) {
            accept('error', `Function '${target.name}' expects ${expected} argument(s) but got ${actual}.`, {
                node: call,
                property: 'functionParams',
            });
        }
    }
}