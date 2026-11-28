import { DontSmileBackStage } from './dont-smile-back-stage.js';
import { UniversalStage } from './universal-stage.js';
import { SpeedingFailStage } from './speeding-fail-stage.js';
import { MotoSpeedStage } from './moto-speed-stage.js';

const STAGE_REGISTRY = {
  'dont-smile-back': DontSmileBackStage,
  universal: UniversalStage,
  'speeding-fail': SpeedingFailStage,
  'moto-speed': MotoSpeedStage,
};

export function createToonStage(stageId, scene, renderer, camera, episode = null) {
  const StageClass = STAGE_REGISTRY[stageId] || (episode?.cast || episode?.world ? UniversalStage : DontSmileBackStage);
  return new StageClass(scene, renderer, camera, episode || {});
}

export function registerStage(id, StageClass) {
  STAGE_REGISTRY[id] = StageClass;
}
