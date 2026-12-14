import { Scene } from './simulator/scene.js';
import { Wall } from './lib/wall.js';
import { Robot } from './lib/robot.js';
import p5 from "./lib/sketch.js";

type LanguageClient = {
    onNotification<T>(method: string, handler: (params: T) => void): unknown;
    sendNotification(method: string, params: string): unknown;
};

/**
 * Function to setup the simulator and the different notifications exchanged between the client and the server.
 * @param client the Monaco client, used to send and listen notifications.
 * @param uri the URI of the document, useful for the server to know which document is currently being edited.
 */
export function setup(client: LanguageClient, uri: string) {
    const win = window as any;

    // Modals for TypeChecking
    var errorModal = document.getElementById("errorModal")! as HTMLElement;
    var validModal = document.getElementById("validModal")! as HTMLElement;
    var closeError = document.querySelector("#errorModal .close")! as HTMLElement;
    var closeValid = document.querySelector("#validModal .close")! as HTMLElement;
    closeError.onclick = function() {
        errorModal.style.display = "none";
    }
    closeValid.onclick = function() {
        validModal.style.display = "none";
    }
    window.onclick = function(event) {
        if (event.target == validModal) {
            validModal.style.display = "none";
        }
        if (event.target == errorModal) {
            errorModal.style.display = "none";
        }
    } 


    const hello = (async (person: string) => {
        console.log(`Hello ${person}!`)
    });

    const typecheck = (async (valid: boolean) => {
        console.info('typechecking current code...');
        if (!valid) {
            const modal = document.getElementById("errorModal")! as HTMLElement;
            modal.style.display = "block";
        } else {
            const modal = document.getElementById("validModal")! as HTMLElement;
            modal.style.display = "block";
        }
    });

    const execute = (async (scene: Scene) => {
        setupSimulator(scene);
    });

    function setupSimulator(scene: Scene) {
        const wideSide = Math.max(scene.size.x, scene.size.y);
        let factor = 1000 / wideSide;

        win.scene = scene;

        var tt = 300;
        scene.timestamps.forEach(t => { t.time = tt; tt+= 300});

        scene.entities.forEach((entity) => {
            if (entity.type === "Wall") {
                win.entities.push(new Wall(
                    (entity.pos.x) * factor,
                    (entity.pos.y) * factor,
                    (entity.size.x) * factor,
                    (entity.size.y) * factor,
                    p5
                ));
            }
            if (entity.type === "Block") {
                win.entities.push(new Wall(
                    (entity.pos.x) * factor,
                    (entity.pos.y) * factor,
                    (entity.size.x) * factor,
                    (entity.size.y) * factor,
                    p5
                ));
            }
        });

        win.p5robot = new Robot(
            factor,
            scene.robot.pos.x,
            scene.robot.pos.y,
            scene.robot.size.x * factor,
            scene.robot.size.y * factor,
            scene.robot.rad,
            p5
        );
    }



    // Listen to custom notifications coming from the server, here to call the "test" function
    client.onNotification('custom/hello', hello);
    client.onNotification('custom/execute', execute);
    client.onNotification('custom/typecheck', typecheck);
    client.onNotification('custom/error', (message: string) => {
        const modal = document.getElementById("errorModal")! as HTMLElement;
        const body = modal.querySelector(".modal-body");
        if (body) body.textContent = message;
        modal.style.display = "block";
    });

    // Listen to the button click to notify the server to hello the code
    // win.hello is called in the index.html file, line 13
    win.hello = () => client.sendNotification('custom/typecheck', uri);
    win.execute = () => client.sendNotification('custom/execute', uri);
    win.typecheck = () => client.sendNotification('custom/typecheck', uri);
}