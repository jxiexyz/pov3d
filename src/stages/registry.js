import { DontSmileBackStage } from './dont-smile-back-stage.js';
import { UniversalStage } from './universal-stage.js';

const STAGE_REGISTRY = {
  'dont-smile-back': DontSmileBackStage,
  universal: UniversalStage,
};

/**
 * @param {string} stageId  'universal' (data-driven, any genre) or a bespoke stage id
 * @param {object} [episode] episode module (required by the universal stage)
 */
export function createToonStage(stageId, scene, renderer, camera, episode = null) {
  const StageClass = STAGE_REGISTRY[stageId] || (episode?.cast || episode?.world ? UniversalStage : DontSmileBackStage);
  return new StageClass(scene, renderer, camera, episode || {});
}

export function registerStage(id, StageClass) {
  STAGE_REGISTRY[id] = StageClass;
}
