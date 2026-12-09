import type { Robot } from "../semantics/yanevanol-visitor.js";

import { ArduinoGenerator } from "./arduino-generator.js";

export class ArduinoCompiler {

    private generator = new ArduinoGenerator();

    compile(robot: Robot): string {
        return this.generator.generate(robot);
    }
}
