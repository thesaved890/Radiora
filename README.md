# Radiora — Global Live Radio Streaming

**Global Web3 live radio streaming application built for the Pi Network ecosystem.**

## Features
- **360+ Verified Global Radio Stations** across Africa, Europe, Asia, the Americas, the Middle East, and Oceania, plus live worldwide search via the Radio Browser directory.
- **Bilingual Interface (`EN | FR`)** with instant switching from the header bar (English default).
- **Pi Network SDK v2 Integration**:
  - Explicit Pi Sign-In (`Pi.authenticate`)
  - Micro-Pi Access Passes & On-Air Dedications (`Pi.createPayment`), denominated strictly in Pi (`π`)
  - Dynamic server-side `/validation-key.txt` from `PI_VALIDATION_KEY`
- **Dual-Stream Audio Engine** with automatic mirror fallback, HLS support, sleep timer, data saver, and audio normalization.

## Local Development
```powershell
npm run dev
```
Then open `http://localhost:3000`.
