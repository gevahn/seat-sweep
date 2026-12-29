# Seat Sweep

[Open Seat Sweep](https://darkcorners.dev/seat-sweep/) · [Try simulated runs](https://darkcorners.dev/seat-sweep/?demo=1)

Compare how a tactile transducer vibrates a mounting plate, frame and seat cushion. The static app runs entirely in a browser. It saves per-tone summaries in local storage. Export them as CSV before clearing browser data.

## Using the player

Route stereo audio to the receiver and confirm that stereo bass reaches the shaker amp. Start with low gain. Stop if anything rattles or strains. Inaudible tones can still drive the equipment. Secure the phone away from moving parts and keep the chair still during each sweep.

- One device — route phone audio to the receiver. Select the measurement location and start the sweep.
- Two devices — on a laptop connected to the receiver choose Play through receiver. Scan the QR code with a phone and arm the sensor. The code shares a start time and level. Both clocks should be synchronized and both pages must remain visible. Audio starts after 45 seconds regardless of pairing. Stop it on the player. A cancelled run on one device does not cancel the other.
- External log — record from at least two seconds before playback through the end. Import four columns of seconds, X, Y and Z acceleration in m/s², comma, semicolon or tab separated. Set the first tone offset relative to the first record. Use 150 samples/s or higher for full coverage.

## Automatic timing

Single-phone playback adds a six-second prelude. Three pulses at 20 Hz (15 or 10 Hz for slower sensors) are matched to a rolling acceleration envelope. The estimated 0–1000 ms delay includes the full playback and sensing path. Weak or inconsistent matches leave timing unchanged. The selected run and CSV show the result. Paired playback and CSV import retain their original timelines.

## Interpretation

15 sine tones from 10 to 60 Hz start 2.5 seconds apart. Each lasts 2.2 seconds including ramps. Each axis is fit to an offset and sine/cosine pair over 0.5–1.9 seconds after tone onset. The result combines the fitted amplitudes as vector RMS. Weak readings below 0.003 m/s² or three times the quiet reference are flagged. Frequencies above 44% of measured sample rate are excluded. Sensor filtering, resampling, timing errors, vibration from other sources and mounting can bias results. Use the same device, seat load, signal path and volume. The dB comparison is 20 log10(selected RMS / reference RMS).

## Development

Use Node 22 and npm ci, then npm test, npm run build and npm run preview. Open http://127.0.0.1:4192/seat-sweep/. Run npx playwright test with Chrome installed. The GitHub Pages workflow publishes dist on pushes to main. QR generation uses qrcode-generator by Kazuhiko Arase (MIT).
