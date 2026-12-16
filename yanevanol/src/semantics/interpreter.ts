import { YanevanolVisitor,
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
    type Robot,
    type Rotation,
    type UnOp,
    type VarExp,
    type VariableDeclaration
} from './yanevanol-visitor.js';

type Value = number | boolean;
type Vector = { x: number; y: number };
type Timestamp = { type: 'Timestamp'; pos: Vector; size: Vector; rad: number; speed: number; time: number };
export type Scene = {
    size: Vector;
    entities: Array<{ type: string; pos: Vector; size: Vector }>;
    robot: {
        type: 'Robot';
        pos: Vector;
        size: Vector;
        rad: number;
        speed: number;
        move: (distance: number) => void;
        side: (distance: number) => void;
        turn: (angle: number) => void;
    };
    time: number;
    timestamps: Timestamp[];
};

export class YanevanolInterpreter implements YanevanolVisitor {
    private scene: Scene = this.createScene();
    private frames: Map<string, Value>[] = [];
    private functions = new Map<string, FunctionDeclaration>();
    private returnValue: Value | undefined;
    private didReturn = false;

    private createScene(): Scene {
        // taille de la scene
        const size = { x: 10000, y: 10000 };
        const scene = {} as Scene;
        scene.size = size;
        // creation de 4 murs dans la scene
        scene.entities = [
            { type: 'Wall', pos: { x: 0, y: 0 }, size: { x: size.x, y: 0 } },
            { type: 'Wall', pos: { x: 0, y: 0 }, size: { x: 0, y: size.y } },
            { type: 'Wall', pos: { x: size.x, y: size.y }, size: { x: size.x, y: 0 } },
            { type: 'Wall', pos: { x: size.x, y: size.y }, size: { x: 0, y: size.y } }
        ];
        scene.time = 0;
        scene.timestamps = [];

        const record = () => {
            scene.timestamps.push({
                type: 'Timestamp',
                pos: { x: scene.robot.pos.x, y: scene.robot.pos.y },
                size: { x: scene.robot.size.x, y: scene.robot.size.y },
                rad: scene.robot.rad,
                speed: scene.robot.speed,
                time: scene.time
            });
        };
        // déplacements
        scene.robot = {
            type: 'Robot',
            pos: { x: size.x / 2, y: size.y / 2 },
            size: { x: 250, y: 250 },
            rad: 0,
            speed: 30,
            move: (distance: number) => {
                scene.robot.pos.x += Math.cos(scene.robot.rad) * distance;
                scene.robot.pos.y += Math.sin(scene.robot.rad) * distance;
                record();
            },
            side: (distance: number) => {
                scene.robot.pos.x += -Math.sin(scene.robot.rad) * distance;
                scene.robot.pos.y += Math.cos(scene.robot.rad) * distance;
                record();
            },
            turn: (angle: number) => {
                const degrees = scene.robot.rad * 180 / Math.PI + angle;
                const normalized = ((degrees % 360) + 360) % 360;
                scene.robot.rad = normalized * Math.PI / 180;
                record();
            }
        };
        record();
        return scene;
    }

    interpret(robot: Robot): Scene {
        this.scene = this.createScene();
        // pile des variables
        this.frames = [];
        this.functions = new Map(robot.functions.map(fn => [fn.name, fn]));
        this.returnValue = undefined;
        this.didReturn = false;
        // exécution de fonction entry
        const entry = this.functions.get('entry');
        if (entry) {
            entry.accept(this);
        } else if (robot.functions.length > 0) {
            robot.functions[0].accept(this);
        }
        return this.scene;
    }

    visitRobot(node: Robot): void {
        this.interpret(node);
    }

    visitConstInt(node: ConstInt): number {
        return node.value;
    }

    visitConstBool(node: ConstBool): boolean {
        return node.value === 'true';
    }

    visitConstMeter(node: ConstMeter): number {
        var val = node.exp.accept(this) as Value;
        switch (node.unit) {
            case 'cm': return Number(val) * 10;
            case 'm': return Number(val) * 1000;
            default: return Number(val);
        }
    }

    visitVarExp(node: VarExp): Value {
        // récupérer la variable référencée sinon erreur
        const variable = node.variable.ref;
        if (!variable) {
            throw new Error('Variable reference is unresolved.');
        }
        for (let i = this.frames.length - 1; i >= 0; i--) {
            if (this.frames[i].has(variable.name)) {
                return this.frames[i].get(variable.name)!;
            }
        }
        throw new Error(`Unknown variable '${variable.name}'.`);
    }

    visitBinOp(node: BinOp): Value {
        const left = node.left.accept(this) as Value;
        const right = node.right.accept(this) as Value;
        switch (node.op) {
            case '+': return Number(left) + Number(right);
            case '-': return Number(left) - Number(right);
            case '*': return Number(left) * Number(right);
            case '/': return Number(right) === 0 ? 0 : Number(left) / Number(right);
            case '%': return Number(right) === 0 ? 0 : Number(left) % Number(right);
            case 'or': return Boolean(left) || Boolean(right);
            case 'and': return Boolean(left) && Boolean(right);
            case '==': return left === right;
            case '!=': return left !== right;
            case '>=': return Number(left) >= Number(right);
            case '>': return Number(left) > Number(right);
            case '<=': return Number(left) <= Number(right);
            case '<': return Number(left) < Number(right);
        }
    }

    visitUnOp(node: UnOp): Value {
        const value = node.exp.accept(this) as Value;
        return node.op === '!' ? !Boolean(value) : -Number(value);
    }

    visitFuncExp(node: FuncExp): Value {
        return node.functioncall.accept(this) as Value;
    }

    visitFunctionCall(node: FunctionCall): Value {
        const fn = node.function.ref;
        // si fonction inexistante
        if (!fn) {
            throw new Error('Function reference is unresolved.');
        }
        // nouvelle pile de variables
        const frame = new Map<string, Value>();
        fn.functionparameterdeclaration.forEach((parameter, index) => {
            // ajout des paramètres de fonctions dans la pile
            frame.set(parameter.name, node.functionParams[index]?.accept(this) as Value);
        });
        // ajout de la map contenant les variables dans la pile
        this.frames.push(frame);

        const previousReturn = this.returnValue;
        const previousDidReturn = this.didReturn;
        this.returnValue = undefined;
        this.didReturn = false;

        for (const instruction of fn.instructions) {
            instruction.accept(this);
            if (this.didReturn) break;
        }
        // dépile les variables en sortant de la fonction
        this.frames.pop();
        const result = this.returnValue;
        this.returnValue = previousReturn;
        this.didReturn = previousDidReturn;
        return result ?? false;
    }

    visitFunctionDeclaration(node: FunctionDeclaration): void {
        this.frames.push(new Map<string, Value>());
        this.didReturn = false;
        this.returnValue = undefined;
        for (const instruction of node.instructions) {
            instruction.accept(this);
            if (this.didReturn) break;
        }
        // dépile les variables en sortant de la fonction
        this.frames.pop();
    }

    visitFunctionParameterDeclaration(_node: FunctionParameterDeclaration): void {}

    visitVariableDeclaration(node: VariableDeclaration): void {
        const value = node.expression ? node.expression.accept(this) as Value : false;
        this.frames[this.frames.length - 1].set(node.name, value);
    }

    visitAssignment(node: Assignment): void {
        const variable = node.variable.ref;
        // la variable n'est pas déclarée
        if (!variable) {
            throw new Error('Variable reference is unresolved.');
        }
        const value = node.val.accept(this) as Value;
        for (let i = this.frames.length - 1; i >= 0; i--) {
            if (this.frames[i].has(variable.name)) {
                // on set la variable avec la valeur
                this.frames[i].set(variable.name, value);
                return;
            }
        }
        throw new Error(`Unknown variable '${variable.name}'.`);
    }

    visitFunctionInstruction(node: FunctionInstruction): void {
        node.functioncall.accept(this);
    }

    visitReturnExp(node: ReturnExp): void {
        this.didReturn = true;
        this.returnValue = node.value ? node.value.accept(this) as Value : undefined;
    }

    visitConditions(node: Conditions): void {
        const condition = Boolean(node.condition.accept(this));
        // choix de la branche si condition respectée
        const instructions = condition ? node.ifInstructions : node.elseInstructions;
        // exécution des instructions de la branche
        for (const instruction of instructions) {
            instruction.accept(this);
            if (this.didReturn) break;
        }
    }

    visitLoop(node: Loop): void {
        let iterations = 0;
        while (Boolean(node.condition.accept(this))) {
            if (++iterations > 100000) {
                throw new Error('Loop execution limit exceeded (100000 iterations).');
            }
            for (const instruction of node.instructions) {
                instruction.accept(this);
                if (this.didReturn) return;
            }
        }
    }

    visitClock(node: Clock): void {
        // délai
        this.scene.time += Number(node.exp.accept(this));
    }

    visitMovement(node: Movement): void {
        const distance = Number(node.exp.accept(this));
        switch (node.direction) {
            case 'Forward': this.scene.robot.move(distance); break;
            case 'Backward': this.scene.robot.move(-distance); break;
            case 'Left': this.scene.robot.side(-distance); break;
            case 'Right': this.scene.robot.side(distance); break;
        }
    }

    visitRotation(node: Rotation): void {
        const angle = Number(node.rotation.accept(this));
        this.scene.robot.turn(node.clockWise ? angle : -angle);
    }
}
