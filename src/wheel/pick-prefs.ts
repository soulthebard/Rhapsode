/**
 * The two Pick 3 presentation preferences, kept in this browser beside the tick and mute choices: how fast the three darts
 * are thrown, and how much they move. They are not session data and not part of a backup, so the public wheel has them
 * too, and a new turn or Reset wheel leaves them alone. They affect only how Pick 3 is shown. Standard Spin and the rest
 * of the application's motion do not read them.
 */
import { DEFAULT_PICK_MOTION, DEFAULT_PICK_SPEED, parsePickMotion, parsePickSpeed } from "../domain/wheel-darts";
import type { PickMotionChoice, PickSpeed } from "../domain/wheel-darts";
import { createDeviceChoice } from "./device-choice";

export const PICK_SPEED_KEY = "rhapsode.wheel-pick-speed";
export const PICK_MOTION_KEY = "rhapsode.wheel-pick-motion";

export const pickSpeedChoice = createDeviceChoice<PickSpeed>({ key: PICK_SPEED_KEY, parse: parsePickSpeed, fallback: DEFAULT_PICK_SPEED });
export const pickMotionChoice = createDeviceChoice<PickMotionChoice>({ key: PICK_MOTION_KEY, parse: parsePickMotion, fallback: DEFAULT_PICK_MOTION });
