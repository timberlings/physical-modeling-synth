# Vitreous

A polyphonic physical modelling synthesizer for the browser. Blend glass and metal modal resonators with a plucked-string waveguide and organic contact noise.

## Play

The instrument runs entirely in the browser using AudioWorklet. Use a modern browser, click **Play demo**, play the on-screen keys, or use Z–M and Q–U. Web MIDI support depends on the browser. The Labs-style controls let you tune each resonator, adjust its decay, and shape the stereo effects.

- 16 voices, 16 factory presets, user patches with JSON import/export
- Glass, metal and pluck layers with independent volume, pitch and decay
- Filter, distortion, compression, OTT, ping-pong delay, algorithmic and convolution reverb
- Custom impulse response loading, arpeggiator and 24-bit stereo WAV recording

## Development

The DSP source lives in `src/`. The static application lives in `docs/`. Run `node build.mjs` to regenerate the AudioWorklet and the downloadable offline HTML. Serve `docs/` with a local static server (for example, `python3 -m http.server 8000 --directory docs`) and visit localhost.

GitHub Pages uses the `main` branch, `/docs` folder.

The material models and room responses are procedural approximations, rather than measured recordings. Font license notices accompany the bundled fonts.
