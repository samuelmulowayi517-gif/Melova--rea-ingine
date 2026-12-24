# Validation Checklist — MELOVA Separation Engine Offline V1

- [ ] Deploy over HTTPS on a test route.
- [ ] Open in Chrome Android and verify Service Worker installation.
- [ ] Download the seven required resources and confirm the dedicated MELOVA cache reaches 7/7.
- [ ] Confirm storage estimation does not report insufficient space.
- [ ] Confirm the ONNX model loads without errors.
- [ ] Separate a short WAV/MP3 file; listen to both vocal and instrumental outputs.
- [ ] Verify duration, start/end, stereo image, and absence of cutoffs.
- [ ] Verify that the original file remains unchanged.
- [ ] Disable Internet access and repeat a separation test.
- [ ] Test a device without WebGPU and document WASM fallback behavior.
- [ ] Test a long song and monitor memory and device temperature.
- [ ] Connect both output files to the MELOVA STUDIO track registry.
- [ ] Mark the feature as validated only after all blocking tests pass.
