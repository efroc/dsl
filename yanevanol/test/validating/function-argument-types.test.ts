import { beforeAll, describe, expect, test } from 'vitest';
import { EmptyFileSystem } from 'langium';
import { parseHelper } from 'langium/test';
import type { Robot } from '../../src/language/generated/ast.js';
import { createYanevanolServices } from '../../src/language/yanevanol-module.js';

let parse: ReturnType<typeof parseHelper<Robot>>;

beforeAll(() => {
    const services = createYanevanolServices(EmptyFileSystem);
    parse = parseHelper<Robot>(services.Yanevanol);
});

describe('Function argument types', () => {
    test('checks arguments for calls used as instructions and expressions', async () => {
        const document = await parse(`
            fn void takeInt(int value) {}
            fn void takeBool(bool value) {}
            fn bool produceBool() { return true; }
            fn void entry() {
                takeInt(true);
                takeBool(1);
                var result int = takeInt(false);
                takeInt(produceBool());
            }
        `, { validation: true });

        const messages = (document.diagnostics ?? []).map(diagnostic => diagnostic.message);
        expect(messages.filter(message => message.includes("expects type 'int' but got 'bool'"))).toHaveLength(3);
        expect(messages.filter(message => message.includes("expects type 'bool' but got 'int'"))).toHaveLength(1);
    });

    test('accepts arguments whose inferred type matches the parameter', async () => {
        const document = await parse(`
            fn int produceInt() { return 1; }
            fn void takeInt(int value) {}
            fn void takeBool(bool value) {}
            fn void entry() {
                takeInt(produceInt());
                takeBool(!false);
                var count int = 2;
                takeInt(count + 1);
            }
        `, { validation: true });

        expect((document.diagnostics ?? []).filter(diagnostic =>
            diagnostic.message.includes('expects type'),
        )).toHaveLength(0);
    });
});
