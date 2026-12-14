import { EmptyFileSystem } from 'langium';
import { startLanguageServer } from 'langium/lsp';
import { BrowserMessageReader, BrowserMessageWriter, createConnection } from 'vscode-languageserver/browser.js';
import { createYanevanolServices } from './yanevanol-module.js';
import { URI } from 'langium';
import { YanevanolAcceptWeaver } from '../semantics/yanevanol-accept-weaver.js';
import type { Robot } from '../semantics/yanevanol-visitor.js';
import { YanevanolInterpreter } from '../semantics/interpreter.js';

declare const self: DedicatedWorkerGlobalScope;

const messageReader = new BrowserMessageReader(self);
const messageWriter = new BrowserMessageWriter(self);

const connection = createConnection(messageReader, messageWriter);

const { shared, Yanevanol } = createYanevanolServices({ connection, ...EmptyFileSystem });
new YanevanolAcceptWeaver(Yanevanol);

startLanguageServer(shared);

function getModelFromUri(uri: string): Robot | undefined {
    const document = shared.workspace.LangiumDocuments.getDocument(URI.parse(uri));
    if (document && (!document.diagnostics || document.diagnostics.filter(d => d.severity === 1).length === 0)) {
        return document.parseResult.value as unknown as Robot;
    }
    return undefined;
}

function getValidationErrors(uri: string): string[] {
    const document = shared.workspace.LangiumDocuments.getDocument(URI.parse(uri));
    if (!document) {
        return ['No document is open for this URI.'];
    }
    return (document.diagnostics ?? [])
        .filter(diagnostic => diagnostic.severity === 1)
        .map(diagnostic => {
            const line = diagnostic.range.start.line + 1;
            const column = diagnostic.range.start.character + 1;
            return `[${line}:${column}] ${diagnostic.message}`;
        });
}

connection.onNotification('custom/execute', (uri: string) => {
    const model = getModelFromUri(uri);
    if (!model) {
        connection.sendNotification(
            'custom/error',
            getValidationErrors(uri).join('\n') || 'The program could not be interpreted.'
        );
        return;
    }
    try {
        const scene = new YanevanolInterpreter().interpret(model);
        connection.sendNotification('custom/execute', {
            ...scene,
            robot: {
                type: scene.robot.type,
                pos: scene.robot.pos,
                size: scene.robot.size,
                rad: scene.robot.rad,
                speed: scene.robot.speed
            }
        });
    } catch (error) {
        connection.sendNotification(
            'custom/error',
            error instanceof Error ? error.message : String(error)
        );
    }
});

connection.onNotification('custom/typecheck', (uri: string) => {
    const model = getModelFromUri(uri);
    connection.sendNotification('custom/typecheck', model !== undefined);
});

connection.onNotification('custom/hello', (uri: string) => {
    connection.sendNotification('custom/hello', 'World');
});
