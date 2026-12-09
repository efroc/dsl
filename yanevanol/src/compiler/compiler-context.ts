export class CompilerContext {
    private lines: string[] = [];
    private indentation = 0;

    emit(line = ""): void {
        this.lines.push(
            "    ".repeat(this.indentation) + line
        );
    }

    indent(): void {
        this.indentation++;
    }

    dedent(): void {
        this.indentation = Math.max(0, this.indentation - 1);
    }

    emitBlock(header: string, callback: () => void): void {
        this.emit(`${header} {`);
        this.indent();
        callback();
        this.dedent();
        this.emit("}");
    }

    toString(): string {
        return this.lines.join("\n");
    }
}
