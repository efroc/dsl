import { MonacoEditorLanguageClientWrapper, UserConfig } from 'monaco-editor-wrapper';
import { configureWorker, defineUserServices } from './setupCommon.js';
import monarchSyntax from "./syntaxes/yanevanol.monarch.js";
import { setup } from "./web/setup.js"

export const setupConfigClassic = (): UserConfig => {
    return {
        wrapperConfig: {
            serviceConfig: defineUserServices(),
            editorAppConfig: {
                $type: 'classic',
                languageId: 'yanevanol',
                code:   `fn void entry() {
    var i int = 0;
    loop i < 100000 {
        Forward (300) in mm;
        Rotation (300) in mm;
        i = i+1
    }
}                          
                        
                        `,
                useDiffEditor: false,
                languageExtensionConfig: { id: 'langium' },
                languageDef: monarchSyntax,
                editorOptions: {
                    'semanticHighlighting.enabled': true,
                    theme: 'vs-dark'
                }
            }
        },
        languageClientConfig: configureWorker()
    };
};

function getDocumentUri(wrapper: MonacoEditorLanguageClientWrapper): string {
    return wrapper.getModel()!.uri.toString();
}

export const executeClassic = async (htmlElement: HTMLElement) => {
    const userConfig = setupConfigClassic();
    const wrapper = new MonacoEditorLanguageClientWrapper();
    await wrapper.initAndStart(userConfig, htmlElement);

    // At the end of `executeClassic`
    const client = wrapper.getLanguageClient();
    if (client === undefined) {
        throw new Error('Unable to obtain language client!');
    }

    setup(client, getDocumentUri(wrapper)); // setup function of the setup.ts file
};