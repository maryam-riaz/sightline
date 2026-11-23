/**
 * First-launch spoken tutorial. Owner: Member 1 (learnability: script + flow). Member 3 provides speak().
 *
 * TODO (Member 1):
 *  [ ] play on first launch (settings.onboarded === false), then set onboarded = true
 *  [ ] let the user try each gesture once ("Now double tap to try it")
 *  [ ] reachable again from settings ("replay tutorial")
 *  [ ] update the script whenever the gesture map changes
 */
export const TUTORIAL_SCRIPT: string[] = [
  'Welcome to Sightline. This app describes what your camera sees and reads text aloud.',
  'Hold the phone in front of you, screen facing you, camera facing out.',
  'Double tap anywhere to describe the scene.',
  'Swipe left or right to switch between Describe mode and Read mode.',
  'Press and hold to hear the last description again.',
  'Tap with two fingers to switch between short and detailed descriptions.',
  'Swipe down to stop speaking. Swipe up for settings.',
];
