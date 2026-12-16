import {
    YanevanolVisitor,
    type Robot,
    type Assignment,
    type BinOp,
    type Clock,
    type Conditions,
    type ConstBool,
    type ConstInt,
    type ConstMeter,
    type FuncExp,
    type FunctionCall,
    type FunctionDeclaration,
    type FunctionInstruction,
    type FunctionParameterDeclaration,
    type Loop,
    type Movement,
    type ReturnExp,
    type Rotation,
    type UnOp,
    type VarExp,
    type VariableDeclaration,
    Variable
} from "../semantics/yanevanol-visitor.js";

import { CompilerContext } from "./compiler-context.js";
import { ARDUINO_RUNTIME } from "./arduino-runtime.js";

export class ArduinoGenerator implements YanevanolVisitor {

    private context = new CompilerContext();

    generate(robot: Robot): string {
        this.context = new CompilerContext();

        this.context.emit("#include <Arduino.h>");
        this.context.emit(ARDUINO_RUNTIME);   // runtime robot (indentation 0 à cet endroit)
        this.context.emit();

        for (const fn of robot.functions) {
            fn.accept(this);
            this.context.emit();
        }

        this.context.emit();
        this.context.emitBlock("void loop()", () => {
            this.context.emit("//empty");
        });

        return this.context.toString();
    }

    // =====================================================
    // Expressions
    // Les visiteurs d'expressions retournent du code C++.
    // =====================================================

    visitConstInt(node: ConstInt): string {
        return String(node.value);
    }

    visitConstBool(node: ConstBool): string {
        return node.value;
    }

    visitConstMeter(node: ConstMeter): string {
        const value = Number(node.exp.accept(this));

        switch (node.unit) {
            case "mm":
                return `${value}`;
            case "cm":
                return `${value * 10}`;
            case "m":
                return `${value * 1000}`;
        }
    }

    visitVarExp(node: VarExp): string {
        var varr = node.variable.ref;
        if(varr === undefined)
            return "";
        else
            return varr.name;
    }

    visitBinOp(node: BinOp): string {
        const left = node.left.accept(this);
        const right = node.right.accept(this);

        const operators: Record<string, string> = {
            "and": "&&",
            "or": "||"
        };

        const operator = operators[node.op] ?? node.op;

        return `(${left} ${operator} ${right})`;
    }

    visitUnOp(node: UnOp): string {
        const expression = node.exp.accept(this);
        return `(${node.op}${expression})`;
    }

    visitFuncExp(node: FuncExp): string {
        return node.functioncall.accept(this);
    }

    visitFunctionCall(node: FunctionCall): string {
        const fn = node.function.ref;

        if (!fn) {
            throw new Error("La fonction n'existe pas");
        }

        const name = this.sanitize(fn.name);

        const args = node.functionParams
            .map(param => param.accept(this))
            .join(", ");

        return `${name}(${args})`;
    }

    // =====================================================
    // Déclarations de fonctions
    // =====================================================

    visitFunctionDeclaration(node: FunctionDeclaration): void {
        const returnType = this.cppType(node.returnType);

        const name = node.name === "entry" ? "setup" : this.sanitize(node.name); //fonction entry s'appelle setup en Arduino

        const parameters = node.functionparameterdeclaration
            .map(param => `${this.cppType(param.type)} ${this.sanitize(param.name)}`)
            .join(", ");

        this.context.emitBlock(
            `${returnType} ${name}(${parameters})`,
            () => {
                if (node.name === "entry") {
                    this.context.emit("robotInit();");
                }
                for (const instruction of node.instructions) {
                    instruction.accept(this);
                }
            }
        );
    }

    visitFunctionParameterDeclaration(
        node: FunctionParameterDeclaration
    ): void {
        this.context.emit(`${this.cppType(node.type)} ${this.sanitize(node.name)}`) //TODO : enlever ça ?
    }

    // =====================================================
    // Instructions
    // =====================================================

    visitVariableDeclaration(node: VariableDeclaration): void {
        const type = this.cppType(node.varType);
        const name = this.sanitize(node.name);

        const value = node.expression
            ? ` = ${node.expression.accept(this)}`
            : "";

        this.context.emit(`${type} ${name}${value};`);
    }

    visitAssignment(node: Assignment): void {
        var varr = verifVariableExist(node.variable.ref);
        const variable = this.variableName(varr);
        const value = node.val.accept(this);

        this.context.emit(`${variable} = ${value};`);
    }

    visitFunctionInstruction(node: FunctionInstruction): void {
        this.context.emit(
            `${node.functioncall.accept(this)};`
        );
    }

    visitReturnExp(node: ReturnExp): void {
        const value = node.value
            ? ` ${node.value.accept(this)}`
            : "";

        this.context.emit(`return${value};`);
    }

    visitConditions(node: Conditions): void {
        const condition = node.condition.accept(this);

        this.context.emitBlock(`if (${condition})`, () => {
            for (const instruction of node.ifInstructions) {
                instruction.accept(this);
            }
        });

        if (node.elseInstructions.length > 0) {
            this.context.emit("else {");
            this.context.indent();

            for (const instruction of node.elseInstructions) {
                instruction.accept(this);
            }

            this.context.dedent();
            this.context.emit("}");
        }
    }

    visitLoop(node: Loop): void {
        const condition = node.condition.accept(this);

        this.context.emitBlock(`while (${condition})`, () => {
            for (const instruction of node.instructions) {
                instruction.accept(this);
            }
        });
    }

    // =====================================================
    // Instructions spécifiques au robot
    // =====================================================

    visitClock(node: Clock): void {
        const duration = node.exp.accept(this);
        this.context.emit(`Omni.delayMS(${duration});`);
    }

    visitMovement(node: Movement): void {
        const distance = node.exp.accept(this);

        const direction = node.direction.toUpperCase();

        this.context.emit(
            `// Déplacement ${direction} de ${distance} mm`
        );

        this.context.emit(
            `robotMove("${direction}", ${distance});`
        );
    }

    visitRotation(node: Rotation): void {
        const angle = node.rotation.accept(this);

        const direction = node.clockWise
            ? "CLOCKWISE"
            : "COUNTER_CLOCKWISE";

        this.context.emit(`rotate(${direction}, ${angle});`);
    }

    // =====================================================
    // Helpers
    // =====================================================

    private cppType(type: string): string {
        switch (type) {
            case "int":
                return "long";
            case "bool":
                return "bool";
            case "void":
                return "void";
            default:
                throw new Error(`Type non supporté : ${type}`);
        }
    }

    private sanitize(name: string): string {
        // À compléter avec une table de correspondance
        // pour éviter les mots réservés du C++.
        return name.replace(/^\^/, "");
    }

    private variableName(
        variable: VariableDeclaration | FunctionParameterDeclaration
    ): string {
        return this.sanitize(variable.name);
    }

    // =====================================================
    // Méthodes non utilisées directement
    // =====================================================

    visitRobot(node: Robot): void {
        for (const fn of node.functions) {
            fn.accept(this);
        }
    }
}

function verifVariableExist(ref: Variable | undefined) : Variable {
    if(ref === undefined)
        throw new Error("La variable n'existe pas");
    return ref;
}
