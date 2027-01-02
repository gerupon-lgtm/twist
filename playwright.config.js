import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  // Button feedback is verified with native browser audio, alongside countdown.
  testMatch: ['**/approved-hud.spec.js','**/instrument-hud.spec.js','**/hud-numeric-fit.spec.js','**/speedfeel-v3.spec.js','**/button-sound.spec.js','**/sonic-native-mix.spec.js','**/sonic-pressure-gpu.spec.js','**/sonic-impact.spec.js','**/vector-brand.spec.js','**/sierra50-speed-ui.spec.js','**/highspeed-sensor-start.spec.js','**/sierra10-*.spec.js','**/sierra4-*.spec.js','**/stages.spec.js','**/stages-menu.spec.js','**/stage-route.spec.js','**/simple-settings.spec.js','**/songs.spec.js','**/briefing-scene.spec.js','**/music-start-latency.spec.js','**/sierra-flow.spec.js','**/sierra-stage.spec.js','**/sierra-ui.spec.js','**/wrist-flow.spec.js','**/menu-visual.spec.js','**/briefing-audio*.spec.js','**/music-fm-native.spec.js','**/guidance-alignment-feedback.spec.js','**/guidance-chase-recovery.spec.js','**/countdown-audio.spec.js','**/supersonic-*.spec.js','**/start-frame.spec.js','**/start-flow-sensor.spec.js','**/start-flow.spec.js','**/start-flow-ui.spec.js','**/pwa-flow.spec.js','**/briefing.spec.js','**/mode-hud.spec.js','**/guidance-motion.spec.js','**/music-preview.spec.js','**/mml-music.spec.js','**/speedfeel-records.spec.js','**/speedfeel-audio.spec.js','**/rock-trilogy.spec.js','**/speed-effects.spec.js','**/afterburner.spec.js','**/afterburner-feedback.spec.js','**/courses-ui.spec.js', '**/boundary.spec.js', '**/courses-flight.spec.js','**/guidance-edge.spec.js','**/navigation-audio.spec.js','**/guidance.spec.js', '**/hud-language.spec.js','**/course.spec.js', '**/smoke.spec.js', '**/flight.spec.js', '**/visibility.spec.js', '**/device-flight.spec.js', '**/ground-proximity.spec.js', '**/flight-input.spec.js', '**/flight-display.spec.js', '**/radar.spec.js', '**/camera.spec.js', '**/steering.spec.js', '**/feedback.spec.js', '**/music.spec.js', '**/pwa.spec.js', '**/hard-music.spec.js', '**/cockpit-aids.spec.js', '**/exit-help.spec.js', '**/rock-music.spec.js', '**/cockpit-objective.spec.js', '**/settings-help.spec.js', '**/range-editor.spec.js', '**/target-height.spec.js', '**/feedback-variants.spec.js'],
  workers: 1,
  timeout: 30000,
  use: {
    viewport: { width: 390, height: 844 },
    headless: true,
    launchOptions: {
      ...(process.env.CI ? {} : { channel: 'msedge' }),
      args: ['--enable-unsafe-swiftshader'],
    },
    baseURL: 'http://localhost:4173',
    screenshot: 'only-on-failure',
  },
  webServer: { command: 'npm run dev -- --port 4173', url: 'http://localhost:4173', reuseExistingServer: !process.env.CI },
});
