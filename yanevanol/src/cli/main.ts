
import type { Robot as RobotAST } from '../language/generated/ast.js';
import type { Robot } from '../semantics/yanevanol-visitor.js';
import { YanevanolAcceptWeaver } from '../semantics/yanevanol-accept-weaver.js';

import chalk from 'chalk';
import { Command } from 'commander';
import { DiagnosticSeverity } from 'vscode-languageserver';

import { YanevanolLanguageMetaData } from '../language/generated/module.js';
import { createYanevanolServices } from '../language/yanevanol-module.js';

import { extractAstNode } from './cli-util.js';
import { generateJavaScript } from './generator.js';

import { ArduinoCompiler } from '../compiler/compiler.js';

import { NodeFileSystem } from 'langium/node';
import { URI } from 'langium';

import * as url from 'node:url';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

const __dirname = url.fileURLToPath(new URL('.', import.meta.url));

const packagePath = path.resolve(__dirname, '..', '..', 'package.json');
const packageContent = await fs.readFile(packagePath, 'utf-8');


// =====================================================
// GENERATE JAVASCRIPT
// =====================================================

export type GenerateOptions = {
    destination?: string;
};

export const generateAction = async (
    fileName: string,
    opts: GenerateOptions
): Promise<void> => {

    const services = createYanevanolServices(NodeFileSystem).Yanevanol;

    const model = await extractAstNode<RobotAST>(fileName, services);

    const generatedFilePath = generateJavaScript(
        model,
        fileName,
        opts.destination
    );

    console.log(
        chalk.green(`JavaScript code generated successfully: ${generatedFilePath}`)
    );
};


// =====================================================
// COMPILE TO ARDUINO
// =====================================================

export type CompileOptions = {
    destination?: string;
};

export const compileAction = async (
    fileName: string,
    opts: CompileOptions
): Promise<void> => {

    const absoluteInput = path.resolve(fileName);

    if (path.extname(absoluteInput) !== '.yve') {
        throw new Error('The input file must have a .yve extension.');
    }

    console.log(chalk.blue(`Compiling ${absoluteInput}...`));

    // 1. Initialize Langium
    const { shared, Yanevanol } = createYanevanolServices({
        ...NodeFileSystem
    });

    // Register the AST accept weaver
    new YanevanolAcceptWeaver(Yanevanol);

    // 2. Load document
    const document = await shared.workspace.LangiumDocuments
        .getOrCreateDocument(URI.file(absoluteInput));

    // 3. Parse, resolve references and validate
    await shared.workspace.DocumentBuilder.build(
        [document],
        { validation: true }
    );

    // 4. Check errors
    const errors = document.diagnostics?.filter(
        diagnostic => diagnostic.severity === DiagnosticSeverity.Error
    );

    if (errors != undefined && errors.length > 0) {
        console.error(chalk.red('\nYanevanol errors:'));

        for (const error of errors) {
            const line = error.range.start.line + 1;
            const column = error.range.start.character + 1;

            console.error(
                chalk.red(`[${line}:${column}] ${error.message}`)
            );
        }

        throw new Error(`${errors.length} error(s) found.`);
    }

    // 5. Get AST
    const model = document.parseResult.value as unknown as Robot;

    // 6. Compile to Arduino
    const compiler = new ArduinoCompiler();
    const generatedCode = compiler.compile(model);

    // 7. Determine output path
    const outputPath = path.resolve(
        opts.destination ??
        path.join(
            path.dirname(absoluteInput),
            `${path.basename(absoluteInput, '.yve')}.ino`
        )
    );

    if (path.extname(outputPath) !== '.ino') {
        throw new Error('The destination file must have a .ino extension.');
    }

    // 8. Create destination directory
    await fs.mkdir(path.dirname(outputPath), { recursive: true });

    // 9. Write Arduino code
    await fs.writeFile(outputPath, generatedCode, 'utf-8');

    console.log(
        chalk.green(`Arduino code generated successfully: ${outputPath}`)
    );
};


// =====================================================
// CLI CONFIGURATION
// =====================================================

export default function(): void {

    const program = new Command();

    program
        .name('yanevanol')
        .version(JSON.parse(packageContent).version)
        .description('Yanevanol language tools');

    const fileExtensions = YanevanolLanguageMetaData.fileExtensions.join(', ');

    // Generate JavaScript
    program
        .command('generate')
        .argument('<file>', `source file (possible file extensions: ${fileExtensions})`)
        .option('-d, --destination <dir>', 'destination directory of generating')
        .description('Generate JavaScript code')
        .action(generateAction);

    // Compile Arduino
    program
        .command('compile')
        .argument('<file>', 'Yanevanol source file (.yve)')
        .option('-d, --destination <file>', 'destination Arduino file (.ino)')
        .description('Compile Yanevanol code to Arduino C++')
        .action(compileAction);

    program.parse(process.argv);
}
