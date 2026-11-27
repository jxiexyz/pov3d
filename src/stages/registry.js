import { DontSmileBackStage } from './dont-smile-back-stage.js';

const STAGE_REGISTRY = {
  'dont-smile-back': DontSmileBackStage,
};

export function createToonStage(stageId, scene, renderer, camera) {
  const StageClass = STAGE_REGISTRY[stageId] || DontSmileBackStage;
  return new StageClass(scene, renderer, camera);
}
