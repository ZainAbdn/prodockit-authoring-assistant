import { ServeController } from "../serve/serveController";

export function createStartServeCommand(controller: ServeController) {
  return async (): Promise<void> => {
    await controller.start();
  };
}

export function createStopServeCommand(controller: ServeController) {
  return (): void => {
    controller.stop();
  };
}
